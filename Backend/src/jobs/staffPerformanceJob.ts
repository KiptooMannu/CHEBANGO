import { computeMetricsService } from '../staffPerformanceMetrics/staffPerformanceMetrics.service';
import { logger } from '../utils/logger';
import cron from 'node-cron';

// Schedule to run every Sunday at midnight
cron.schedule('0 0 * * 0', async () => {
  logger.info('Running staff performance metrics job');
  try {
    const result = await computeMetricsService();
    logger.info(result);
  } catch (error) {
    logger.error({ error }, 'Failed to update staff performance metrics');
  }
});

// Also run once on startup to fill current week
(async () => {
  await computeMetricsService();
})();