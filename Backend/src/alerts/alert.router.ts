import { Hono } from 'hono';
import { alertController } from './alert.controller';

const alertRouter = new Hono();

/**
 * GET /api/alerts - Fetch pending alerts
 * Query params:
 *   - farmerId (optional): Filter by farmer ID
 *   - severity (optional): Filter by severity level
 */
alertRouter.get('/', alertController.getPendingAlerts);

/**
 * GET /api/alerts/critical - Fetch critical and high severity alerts
 */
alertRouter.get('/critical', alertController.getCriticalAlerts);

/**
 * GET /api/alerts/summary - Get alert statistics for dashboard
 */
alertRouter.get('/summary', alertController.getAlertSummary);

/**
 * GET /api/alerts/all - Fetch all alerts with farmer details
 */
alertRouter.get('/all', alertController.getAllAlerts);

/**
 * GET /api/alerts/farmer/:farmerId - Get all alerts for a specific farmer
 */
alertRouter.get('/farmer/:farmerId', alertController.getAlertsForFarmer);

/**
 * POST /api/alerts/generate - Trigger alert generation for all farmers
 */
alertRouter.post('/generate', alertController.generateAllAlerts);

/**
 * POST /api/alerts/generate/:farmerId - Trigger alert generation for a specific farmer
 */
alertRouter.post('/generate/:farmerId', alertController.generateAlertsForFarmer);

/**
 * PATCH /api/alerts/:alertId/acknowledge - Mark alert as acknowledged
 */
alertRouter.patch('/:alertId/acknowledge', alertController.acknowledgeAlert);

/**
 * PATCH /api/alerts/:alertId/resolve - Mark alert as resolved
 * Body:
 *   - resolvedById: number (required) - User ID who resolved the alert
 *   - description: string (optional) - Resolution details
 */
alertRouter.patch('/:alertId/resolve', alertController.resolveAlert);

/**
 * DELETE /api/alerts/:alertId - Delete an alert
 */
alertRouter.delete('/:alertId', alertController.deleteAlert);

export default alertRouter;
