// scripts/import-csv.ts
import { db } from '../src/db/db';
import { parse } from 'csv-parse/sync';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import { 
  users, auth,
  buyingCenters, farmers, deliveries, complaints, extensionVisits
} from '../src/db/schema';
import { eq } from 'drizzle-orm';
import bcrypt from 'bcryptjs';

// Fix __dirname in ES module
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const DATA_DIR = path.join(__dirname, '../data');

type CsvRecord = Record<string, string>;

// Helper: generate a temporary password
function generateTempPassword(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789@#$%!';
  let pwd = '';
  for (let i = 0; i < 12; i++) {
    pwd += chars[Math.floor(Math.random() * chars.length)];
  }
  return pwd;
}

// Generic import function for any table
async function importTable(
  table: any,
  csvFile: string,
  columnMap: Record<string, string>,
  requiredColumns: string[],
  uniqueKey?: string
) {
  const filePath = path.join(DATA_DIR, csvFile);
  if (!fs.existsSync(filePath)) {
    console.log(`Skipping ${csvFile} – file not found`);
    return;
  }
  const csv = fs.readFileSync(filePath, 'utf8');
  const records = parse(csv, { columns: true, skip_empty_lines: true }) as CsvRecord[];

  let inserted = 0;
  let skipped = 0;

  for (const record of records) {
    // Check required columns
    const missing = requiredColumns.filter(col => !record[col]);
    if (missing.length) {
      console.warn(`Skipping row: missing columns ${missing.join(',')}`, record);
      skipped++;
      continue;
    }

    // Build insert data
    const insertData: any = {};
    for (const [csvCol, tableCol] of Object.entries(columnMap)) {
      const val = record[csvCol];
      if (val !== undefined) {
        insertData[tableCol] = val === '' ? null : val;
      }
    }

    // Check for duplicates using standard Drizzle select
    if (uniqueKey && insertData[uniqueKey]) {
      const existing = await db.select().from(table).where(eq(table[uniqueKey], insertData[uniqueKey])).limit(1);
      if (existing.length > 0) {
        console.log(`Skipping duplicate ${uniqueKey}: ${insertData[uniqueKey]}`);
        skipped++;
        continue;
      }
    }

    try {
      await db.insert(table).values(insertData);
      inserted++;
    } catch (err) {
      console.error(`Error inserting row:`, insertData, err);
    }
  }

  const tableName = typeof table.getName === 'function' ? table.getName() : (table._?.name || 'unknown');
  console.log(`Imported ${inserted} rows into ${tableName}, skipped ${skipped}`);
}

// Special handling for users + auth (creates auth record with temp password)
async function importUsersAndAuth() {
  const userCsvPath = path.join(DATA_DIR, 'users.csv');
  if (!fs.existsSync(userCsvPath)) {
    console.log('Skipping users import – users.csv not found');
    return;
  }

  const csv = fs.readFileSync(userCsvPath, 'utf8');
  const records = parse(csv, { columns: true, skip_empty_lines: true }) as CsvRecord[];

  let inserted = 0;
  let skipped = 0;

  for (const record of records) {
    if (!record.fullName || !record.email || !record.role) {
      console.warn('Skipping user row – missing required fields', record);
      skipped++;
      continue;
    }

    // Check for duplicate email
    const existing = await db.select().from(users).where(eq(users.email, record.email)).limit(1);
    if (existing.length > 0) {
      console.log(`Skipping duplicate user ${record.email}`);
      skipped++;
      continue;
    }

    const tempPassword = generateTempPassword();
    const passwordHash = await bcrypt.hash(tempPassword, 12);
    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000); // 48 hours

    // Insert user
    const [newUser] = await db.insert(users).values({
      fullName: record.fullName,
      email: record.email,
      role: record.role as any,
      contactPhone: record.contactPhone || null,
      region: record.region || null,
      accountStatus: 'pending_first_login',
    }).returning();

    // Insert auth record
    await db.insert(auth).values({
      userId: newUser.userId,
      passwordHash,
      isTemporaryPassword: true,
      temporaryPasswordExpiresAt: expiresAt,
    });

    console.log(`Imported user ${record.email} with temp password: ${tempPassword}`);
    inserted++;
  }

  console.log(`Imported ${inserted} users, skipped ${skipped}`);
}

async function main() {
  console.log('Starting CSV import...');

  // 0. Users (must come first because other tables reference users)
  await importUsersAndAuth();

  // 1. Buying Centers
  await importTable(buyingCenters, 'buying_centers.csv', {
    name: 'name',
    region: 'region',
    location: 'location',
    contactPhone: 'contact_phone',
    managerId: 'manager_id',
    isActive: 'is_active',
  }, ['name', 'region']);

  // 2. Farmers
  await importTable(farmers, 'farmers.csv', {
    farmerCode: 'farmerCode',
    fullName: 'fullName',
    nationalId: 'nationalId',
    phone: 'phone',
    alternatePhone: 'alternatePhone',
    dateOfBirth: 'dateOfBirth',
    gender: 'gender',
    village: 'village',
    route: 'route',
    region: 'region',
    gpsLatitude: 'gpsLatitude',
    gpsLongitude: 'gpsLongitude',
    totalFarmArea: 'totalFarmArea',
    teaHectarage: 'teaHectarage',
    teaVariety: 'teaVariety',
    yearOfPlanting: 'yearOfPlanting',
    numberOfTeaBushes: 'numberOfTeaBushes',
    bankName: 'bankName',
    bankAccountNumber: 'bankAccountNumber',
    mobileMoney: 'mobileMoney',
    buyingCenterId: 'buyingCenterId',
    registeredById: 'registeredById',
    isActive: 'is_active',
  }, ['farmerCode', 'fullName', 'nationalId', 'phone', 'route'], 'farmerCode');

  // 3. Deliveries
  await importTable(deliveries, 'deliveries.csv', {
    farmerId: 'farmerId',
    buyingCenterId: 'buyingCenterId',
    deliveryDate: 'deliveryDate',
    kg: 'kg',
    qualityGrade: 'qualityGrade',
    paymentStatus: 'paymentStatus',
    paymentAmount: 'paymentAmount',
    paymentDate: 'paymentDate',
    recordedById: 'recordedById',
    notes: 'notes',
    season: 'season',
  }, ['farmerId', 'deliveryDate', 'kg', 'qualityGrade']);

  // 4. Complaints
  await importTable(complaints, 'complaints.csv', {
    farmerId: 'farmerId',
    loggedById: 'loggedById',
    assignedToId: 'assignedToId',
    issueType: 'issueType',
    priority: 'priority',
    status: 'status',
    description: 'description',
    resolution: 'resolution',
    photoUrl: 'photoUrl',
    escalatedAt: 'escalatedAt',
    resolvedAt: 'resolvedAt',
  }, ['farmerId', 'issueType', 'description']);

  // 5. Extension Visits
  await importTable(extensionVisits, 'extension_visits.csv', {
    farmerId: 'farmerId',
    officerId: 'officerId',
    visitDate: 'visitDate',
    purpose: 'purpose',
    observations: 'observations',
    adviceGiven: 'adviceGiven',
    recommendedAction: 'recommendedAction',
    gapScoreBefore: 'gapScoreBefore',
    gapScoreAfter: 'gapScoreAfter',
    followUpRequired: 'followUpRequired',
    followUpDate: 'followUpDate',
  }, ['farmerId', 'officerId', 'visitDate', 'purpose']);

  console.log('Import completed.');
}

main().catch(console.error);