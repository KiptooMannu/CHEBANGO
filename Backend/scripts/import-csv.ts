// scripts/import-csv.ts
import { db } from '../src/db/db';
import { parse } from 'csv-parse/sync';
import fs from 'fs';
import path from 'path';
import { 
  farmers, deliveries, buyingCenters, complaints, extensionVisits 
} from '../src/db/schema';
import { eq } from 'drizzle-orm';

const DATA_DIR = path.join(__dirname, '../data');

// Define a type for a CSV record (string keys, string values)
type CsvRecord = Record<string, string>;

async function importTable(
  table: any,           // Drizzle table object
  csvFile: string,
  columnMap: Record<string, string>,  // map CSV column -> table column
  requiredColumns: string[],
  uniqueKey?: string    // column to check duplicates (e.g., 'farmerCode')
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

    // Build insert object
    const insertData: any = {};
    for (const [csvCol, tableCol] of Object.entries(columnMap)) {
      const val = record[csvCol];
      if (val !== undefined) {
        // Convert empty strings to null
        insertData[tableCol] = val === '' ? null : val;
      }
    }

    // Handle unique constraints – skip if exists
    if (uniqueKey && insertData[uniqueKey]) {
      // Type assertion: we know db.query has a property with the table's name
      const queryBuilder = (db.query as any)[table._.name];
      if (!queryBuilder) {
        console.error(`No query builder found for table ${table._.name}`);
        continue;
      }
      const existing = await queryBuilder.findFirst({
        where: (t: any, { eq }: any) => eq(t[uniqueKey], insertData[uniqueKey])
      });
      if (existing) {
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
      // Optionally throw to stop, or continue
    }
  }

  console.log(`Imported ${inserted} rows into ${table._.name}, skipped ${skipped}`);
}

async function main() {
  console.log('Starting CSV import...');

  // 1. Buying Centers
  await importTable(buyingCenters, 'buying_centers.csv', {
    name: 'name',
    region: 'region',
    location: 'location',
    contactPhone: 'contact_phone',
    managerId: 'manager_id',
    isActive: 'is_active',
  }, ['name', 'region']);

  // 2. Farmers (depends on buyingCenters)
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

  // 3. Deliveries (depends on farmers)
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

  // 4. Complaints (depends on farmers)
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

  // 5. Extension Visits (depends on farmers & users)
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