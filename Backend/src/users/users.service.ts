import { eq, and } from 'drizzle-orm';
import { db } from '../db/db.js';
import { users, userBuyingCenters } from '../db/schema.js';
import { InferSelectModel } from 'drizzle-orm';

type User = InferSelectModel<typeof users>;

export const getAllUsersService = async (
  filters?: { role?: string; accountStatus?: string }
): Promise<User[]> => {
  const allUsers = await db.query.users.findMany({
    orderBy: (u, { desc }: any) => [desc(u.createdAt)],
    with: { buyingCenterAssignments: { with: { center: true } } },
  });

  if (!filters) return allUsers;

  return allUsers.filter((u: User) => {
    if (filters.role && u.role !== filters.role) return false;
    if (filters.accountStatus && u.accountStatus !== filters.accountStatus) return false;
    return true;
  });
};

export const getUserByIdService = async (
  userId: number
): Promise<User | undefined> => {
  return db.query.users.findFirst({
    where: eq(users.userId, userId),
    with: { buyingCenterAssignments: { with: { center: true } } },
  });
};

export const updateUserService = async (
  userId: number,
  data: Partial<{
    fullName: string;
    contactPhone: string;
    role: 'clerk' | 'extension_officer' | 'admin';
    region: string;
    accountStatus: 'active' | 'inactive' | 'locked' | 'pending_first_login';
    profileImage: string;
  }>
): Promise<User[]> => {
  return db
    .update(users)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(users.userId, userId))
    .returning();
};

export const deactivateUserService = async (
  userId: number
): Promise<User[]> => {
  return db
    .update(users)
    .set({ accountStatus: 'inactive', updatedAt: new Date() })
    .where(eq(users.userId, userId))
    .returning();
};

export const activateUserService = async (
  userId: number
): Promise<User[]> => {
  return db
    .update(users)
    .set({ accountStatus: 'active', updatedAt: new Date() })
    .where(eq(users.userId, userId))
    .returning();
};

export const assignBuyingCenterService = async (
  userId: number,
  centerId: number
) => {
  const existing = await db.query.userBuyingCenters.findFirst({
    where: and(
      eq(userBuyingCenters.userId, userId),
      eq(userBuyingCenters.centerId, centerId)
    ),
  });

  if (existing) {
    throw new Error('User is already assigned to this buying center');
  }

  return db.insert(userBuyingCenters).values({ userId, centerId }).returning();
};

export const removeBuyingCenterService = async (
  userId: number,
  centerId: number
) => {
  return db
    .delete(userBuyingCenters)
    .where(
      and(
        eq(userBuyingCenters.userId, userId),
        eq(userBuyingCenters.centerId, centerId)
      )
    )
    .returning();
};