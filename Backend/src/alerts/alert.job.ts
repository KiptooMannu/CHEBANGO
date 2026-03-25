import cron from 'node-cron';
import { alertService } from './alert.service';
import { recalculateFarmerDerivedFields } from './../farmers/farmer.service';
import { db } from './../db/db';
import { farmers } from './../db/schema';

/**
 * Alert Generation Job: Runs periodically to check farmer conditions and generate alerts
 */

/**
 * Run alert generation job
 * Checks all farmers and creates appropriate alerts based on their status
 */
export async function runAlertGenerationJob() {
  try {
    console.log('[ALERTS] Starting alert generation job...');

    // Get all farmers
    const allFarmers = await db.query.farmers.findMany();

    console.log(`[ALERTS] Processing ${allFarmers.length} farmers for alerts...`);

    // Generate alerts for each farmer
    const allAlerts = await alertService.generateAllAlerts();

    console.log(`[ALERTS] ✓ Job complete. Generated ${allAlerts.length} new alerts.`);
    return allAlerts;
  } catch (error) {
    console.error('[ALERTS] ✗ Job failed:', error);
    throw error;
  }
}

/**
 * Schedule alert generation: Daily at midnight (00:00 UTC)
 * Can be adjusted to different frequencies as needed
 */
export function scheduleAlertGenerationJob() {
  // Daily: 00:00 UTC (midnight)
  const dailyJob = cron.schedule('0 0 * * *', async () => {
    console.log('[ALERTS] Running daily alert generation at', new Date().toISOString());
    try {
      await runAlertGenerationJob();
    } catch (error) {
      console.error('[ALERTS] Daily job failed:', error);
    }
  });

  console.log('[ALERTS] Alert generation job scheduled for daily at 00:00 UTC');
  return dailyJob;
}

/**
 * Run alert generation on startup to catch any pending conditions
 * Does NOT wait for completion (fires and forgets)
 */
export function runAlertGenerationOnStartupAsync() {
  console.log('[ALERTS] Alert generation will run in background...');
  // Fire and forget - don't await
  runAlertGenerationJob().then(() => {
    console.log(`[ALERTS] ✓ Startup alert generation complete.`);
  }).catch((error) => {
    console.error('[ALERTS] Startup alert generation failed:', error);
  });
}
