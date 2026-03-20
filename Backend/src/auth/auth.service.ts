import { eq, and, gt } from 'drizzle-orm';
import { db } from '../db/db.js';
import { users, auth } from '../db/schema.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'change_me_in_production';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'refresh_change_me';
const ACCESS_TOKEN_EXPIRES = '15m';
const REFRESH_TOKEN_EXPIRES = '7d';
const MAX_LOGIN_ATTEMPTS = 5;
const LOCK_DURATION_MINUTES = 15;
const TEMP_PASSWORD_EXPIRY_HOURS = 48;

// ── Helpers ──────────────────────────────────────────────────────────────────

function generateTempPassword(): string {
  const upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const lower = 'abcdefghijklmnopqrstuvwxyz';
  const nums = '0123456789';
  const special = '@#$%!';
  const all = upper + lower + nums + special;
  let pwd =
    upper[Math.floor(Math.random() * upper.length)] +
    lower[Math.floor(Math.random() * lower.length)] +
    nums[Math.floor(Math.random() * nums.length)] +
    special[Math.floor(Math.random() * special.length)];
  for (let i = 0; i < 8; i++) {
    pwd += all[Math.floor(Math.random() * all.length)];
  }
  return pwd.split('').sort(() => Math.random() - 0.5).join('');
}

function signAccessToken(payload: { userId: number; role: string }) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: ACCESS_TOKEN_EXPIRES });
}

function signRefreshToken(payload: { userId: number }) {
  return jwt.sign(payload, JWT_REFRESH_SECRET, { expiresIn: REFRESH_TOKEN_EXPIRES });
}

export function verifyAccessToken(token: string) {
  return jwt.verify(token, JWT_SECRET) as { userId: number; role: string };
}

export function verifyRefreshToken(token: string) {
  return jwt.verify(token, JWT_REFRESH_SECRET) as { userId: number };
}

// ── Login ─────────────────────────────────────────────────────────────────────

export const loginService = async (email: string, password: string) => {
  const user = await db.query.users.findFirst({
    where: eq(users.email, email),
    with: { auth: true },
  });

  if (!user || !user.auth) throw new Error('Invalid email or password');

  if (user.accountStatus === 'inactive') {
    throw new Error('Account is deactivated. Contact your administrator.');
  }

  // Check if account is locked
  if (user.auth.lockedUntil && user.auth.lockedUntil > new Date()) {
    throw new Error(`Account is locked until ${user.auth.lockedUntil.toISOString()}`);
  }

  const isMatch = await bcrypt.compare(password, user.auth.passwordHash);

  if (!isMatch) {
    const newAttempts = (user.auth.loginAttempts ?? 0) + 1;
    const shouldLock = newAttempts >= MAX_LOGIN_ATTEMPTS;
    await db
      .update(auth)
      .set({
        loginAttempts: newAttempts,
        lockedUntil: shouldLock
          ? new Date(Date.now() + LOCK_DURATION_MINUTES * 60 * 1000)
          : null,
        updatedAt: new Date(),
      })
      .where(eq(auth.userId, user.userId));

    if (shouldLock) {
      throw new Error(`Account locked for ${LOCK_DURATION_MINUTES} minutes after too many failed attempts`);
    }
    throw new Error('Invalid email or password');
  }

  // Successful login - reset attempts
  const refreshToken = signRefreshToken({ userId: user.userId });
  const refreshExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  await db
    .update(auth)
    .set({
      loginAttempts: 0,
      lockedUntil: null,
      refreshToken,
      refreshTokenExpiresAt: refreshExpiresAt,
      updatedAt: new Date(),
    })
    .where(eq(auth.userId, user.userId));

  await db
    .update(users)
    .set({ lastLoginAt: new Date() })
    .where(eq(users.userId, user.userId));

  const accessToken = signAccessToken({ userId: user.userId, role: user.role });

  const { auth: _auth, ...userProfile } = user;
  return {
    accessToken,
    refreshToken,
    requiresPasswordChange: user.auth.isTemporaryPassword,
    user: userProfile,
  };
};

// ── Admin: Create User ────────────────────────────────────────────────────────

export const adminCreateUserService = async (data: {
  fullName: string;
  email: string;
  role: 'clerk' | 'extension_officer' | 'admin';
  region?: string;
  contactPhone?: string;
}) => {
  const existing = await db.query.users.findFirst({ where: eq(users.email, data.email) });
  if (existing) throw new Error('A user with that email already exists');

  const tempPassword = generateTempPassword();
  const passwordHash = await bcrypt.hash(tempPassword, 12);
  const expiresAt = new Date(Date.now() + TEMP_PASSWORD_EXPIRY_HOURS * 60 * 60 * 1000);

  const [newUser] = await db
    .insert(users)
    .values({
      fullName: data.fullName,
      email: data.email,
      role: data.role,
      region: data.region,
      contactPhone: data.contactPhone,
      accountStatus: 'pending_first_login',
    })
    .returning();

  await db.insert(auth).values({
    userId: newUser.userId,
    passwordHash,
    isTemporaryPassword: true,
    temporaryPasswordExpiresAt: expiresAt,
  });

  // In production: send email with tempPassword here
  return { user: newUser, temporaryPassword: tempPassword };
};

// ── Change Password (First Login / Voluntary) ──────────────────────────────────

export const changePasswordService = async (
  userId: number,
  currentPassword: string,
  newPassword: string
) => {
  const userAuth = await db.query.auth.findFirst({ where: eq(auth.userId, userId) });
  if (!userAuth) throw new Error('Auth record not found');

  // If it's still a temp password, check expiry
  if (userAuth.isTemporaryPassword && userAuth.temporaryPasswordExpiresAt) {
    if (new Date() > userAuth.temporaryPasswordExpiresAt) {
      throw new Error('Temporary password has expired. Please contact your administrator.');
    }
  }

  const isMatch = await bcrypt.compare(currentPassword, userAuth.passwordHash);
  if (!isMatch) throw new Error('Current password is incorrect');

  const hash = await bcrypt.hash(newPassword, 12);

  await db
    .update(auth)
    .set({
      passwordHash: hash,
      isTemporaryPassword: false,
      temporaryPasswordExpiresAt: null,
      updatedAt: new Date(),
    })
    .where(eq(auth.userId, userId));

  await db
    .update(users)
    .set({ accountStatus: 'active', updatedAt: new Date() })
    .where(eq(users.userId, userId));

  return { message: 'Password changed successfully' };
};

// ── Admin: Reset User Password ────────────────────────────────────────────────

export const adminResetPasswordService = async (targetUserId: number) => {
  const user = await db.query.users.findFirst({ where: eq(users.userId, targetUserId) });
  if (!user) throw new Error('User not found');

  const tempPassword = generateTempPassword();
  const passwordHash = await bcrypt.hash(tempPassword, 12);
  const expiresAt = new Date(Date.now() + TEMP_PASSWORD_EXPIRY_HOURS * 60 * 60 * 1000);

  await db
    .update(auth)
    .set({
      passwordHash,
      isTemporaryPassword: true,
      temporaryPasswordExpiresAt: expiresAt,
      loginAttempts: 0,
      lockedUntil: null,
      updatedAt: new Date(),
    })
    .where(eq(auth.userId, targetUserId));

  await db
    .update(users)
    .set({ accountStatus: 'pending_first_login', updatedAt: new Date() })
    .where(eq(users.userId, targetUserId));

  // In production: send email with tempPassword here
  return { temporaryPassword: tempPassword };
};

// ── Refresh Access Token ──────────────────────────────────────────────────────

export const refreshTokenService = async (refreshToken: string) => {
  const payload = verifyRefreshToken(refreshToken);

  const userAuth = await db.query.auth.findFirst({
    where: and(
      eq(auth.userId, payload.userId),
      eq(auth.refreshToken, refreshToken),
      gt(auth.refreshTokenExpiresAt, new Date())
    ),
  });

  if (!userAuth) throw new Error('Invalid or expired refresh token');

  const user = await db.query.users.findFirst({ where: eq(users.userId, payload.userId) });
  if (!user) throw new Error('User not found');

  const newAccessToken = signAccessToken({ userId: user.userId, role: user.role });
  return { accessToken: newAccessToken };
};
