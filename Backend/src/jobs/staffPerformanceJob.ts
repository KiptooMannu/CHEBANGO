import { computeMetricsService } from '../staffPerformanceMetrics/staffPerformanceMetrics.service';
import { logger } from '../utils/logger';
import cron from 'node-cron';

// Daily job – runs at 1 AM
cron.schedule('0 1 * * *', async () => {
  logger.info('Running daily staff performance metrics job');
  try {
    const result = await computeMetricsService(undefined, 'daily');
    logger.info(result);
  } catch (error) {
    logger.error({ error }, 'Failed to update daily staff performance metrics');
  }
});

// Weekly job – runs at 1 AM on Sunday (changed from midnight to 1 AM)
cron.schedule('0 1 * * 0', async () => {
  logger.info('Running weekly staff performance metrics job');
  try {
    const result = await computeMetricsService(undefined, 'weekly');
    logger.info(result);
  } catch (error) {
    logger.error({ error }, 'Failed to update weekly staff performance metrics');
  }
});

// Monthly job – runs at 1 AM on the 1st of each month
cron.schedule('0 1 1 * *', async () => {
  logger.info('Running monthly staff performance metrics job');
  try {
    const result = await computeMetricsService(undefined, 'monthly');
    logger.info(result);
  } catch (error) {
    logger.error({ error }, 'Failed to update monthly staff performance metrics');
  }
});

// Yearly job – runs at 1 AM on January 1st
cron.schedule('0 1 1 1 *', async () => {
  logger.info('Running yearly staff performance metrics job');
  try {
    const result = await computeMetricsService(undefined, 'yearly');
    logger.info(result);
  } catch (error) {
    logger.error({ error }, 'Failed to update yearly staff performance metrics');
  }
});

// Run weekly and monthly on startup to fill current week/month if missing
(async () => {
  await computeMetricsService(undefined, 'weekly');
  await computeMetricsService(undefined, 'monthly');
})();