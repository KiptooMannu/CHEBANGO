import { Context } from 'hono';
import { alertService } from './alert.service';

/**
 * Alert Controller: Handles HTTP requests related to alerts
 */
export const alertController = {
  /**
   * GET /api/alerts - Get all pending alerts
   */
  async getPendingAlerts(c: Context) {
    try {
      console.log('[ALERTS-CONTROLLER] GET /api/alerts - Fetching pending alerts');

      const { farmerId, severity } = c.req.query();
      console.log(`[ALERTS-CONTROLLER] Filters: farmerId=${farmerId}, severity=${severity}`);

      const filters = {
        ...(farmerId && { farmerId: parseInt(farmerId) }),
        ...(severity && { severity }),
      };

      const pendingAlerts = await alertService.getPendingAlerts(
        Object.keys(filters).length > 0 ? filters : undefined
      );

      console.log(`[ALERTS-CONTROLLER] ✓ Returned ${pendingAlerts.length} pending alerts`);

      return c.json({
        success: true,
        count: pendingAlerts.length,
        data: pendingAlerts,
      });
    } catch (error) {
      console.error('[ALERTS-CONTROLLER] ✗ Error in getPendingAlerts:', error);
      return c.json({ success: false, error: 'Failed to fetch pending alerts', details: String(error) }, 500);
    }
  },

  /**
   * GET /api/alerts/critical - Get critical and high severity alerts
   */
  async getCriticalAlerts(c: Context) {
    try {
      console.log('[ALERTS-CONTROLLER] GET /api/alerts/critical - Fetching critical alerts');

      const criticalAlerts = await alertService.getCriticalAlerts();

      console.log(`[ALERTS-CONTROLLER] ✓ Returned ${criticalAlerts.length} critical/high alerts`);

      return c.json({
        success: true,
        count: criticalAlerts.length,
        data: criticalAlerts,
      });
    } catch (error) {
      console.error('[ALERTS-CONTROLLER] ✗ Error in getCriticalAlerts:', error);
      return c.json({ success: false, error: 'Failed to fetch critical alerts', details: String(error) }, 500);
    }
  },

  /**
   * GET /api/alerts/summary - Get alert statistics dashboard
   */
  async getAlertSummary(c: Context) {
    try {
      console.log('[ALERTS-CONTROLLER] GET /api/alerts/summary - Generating summary');

      const summary = await alertService.getAlertSummary();

      console.log(`[ALERTS-CONTROLLER] ✓ Summary: total=${summary.total}, pending=${summary.pending}, resolved=${summary.resolved}`);

      return c.json({
        success: true,
        data: summary,
      });
    } catch (error) {
      console.error('[ALERTS-CONTROLLER] ✗ Error in getAlertSummary:', error);
      return c.json({ success: false, error: 'Failed to fetch alert summary', details: String(error) }, 500);
    }
  },

  /**
   * GET /api/alerts/all - Get all alerts with farmer details
   */
  async getAllAlerts(c: Context) {
    try {
      console.log('[ALERTS-CONTROLLER] GET /api/alerts/all - Fetching all alerts with farmer details');

      const allAlerts = await alertService.getAllAlertsWithFarmerDetails();

      console.log(`[ALERTS-CONTROLLER] ✓ Returned ${allAlerts.length} alerts with farmer info`);

      return c.json({
        success: true,
        count: allAlerts.length,
        data: allAlerts,
      });
    } catch (error) {
      console.error('[ALERTS-CONTROLLER] ✗ Error in getAllAlerts:', error);
      return c.json({ success: false, error: 'Failed to fetch all alerts', details: String(error) }, 500);
    }
  },

  /**
   * GET /api/alerts/farmer/:farmerId - Get all alerts for a specific farmer
   */
  async getAlertsForFarmer(c: Context) {
    try {
      const farmerIdParam = c.req.param('farmerId');
      if (!farmerIdParam) {
        return c.json({ success: false, error: 'Farmer ID is required' }, 400);
      }
      const farmerId = parseInt(farmerIdParam);

      if (isNaN(farmerId)) {
        return c.json({ success: false, error: 'Invalid farmer ID' }, 400);
      }

      const farmerAlerts = await alertService.getAlertsForFarmer(farmerId);

      console.log(`[ALERTS-CONTROLLER] ✓ Returned ${farmerAlerts.length} alerts for farmer ${farmerId}`);

      return c.json({
        success: true,
        farmerId,
        count: farmerAlerts.length,
        data: farmerAlerts,
      });
    } catch (error) {
      console.error(`[ALERTS-CONTROLLER] ✗ Error in getAlertsForFarmer for farmer ${c.req.param('farmerId')}:`, error);
      return c.json({ success: false, error: 'Failed to fetch farmer alerts', details: String(error) }, 500);
    }
  },

  /**
   * POST /api/alerts/generate - Manually trigger alert generation for all farmers
   */
  async generateAllAlerts(c: Context) {
    try {
      console.log('[ALERTS-CONTROLLER] POST /api/alerts/generate - Triggering alert generation for all farmers');

      const generatedAlerts = await alertService.generateAllAlerts();

      console.log(`[ALERTS-CONTROLLER] ✓ Generated ${generatedAlerts.length} new alerts for all farmers`);

      return c.json({
        success: true,
        message: `Generated ${generatedAlerts.length} alerts`,
        count: generatedAlerts.length,
        data: generatedAlerts,
      });
    } catch (error) {
      console.error('[ALERTS-CONTROLLER] ✗ Error in generateAllAlerts:', error);
      return c.json({ success: false, error: 'Failed to generate alerts', details: String(error) }, 500);
    }
  },

  /**
   * POST /api/alerts/generate/:farmerId - Generate alerts for a specific farmer
   */
  async generateAlertsForFarmer(c: Context) {
    try {
      const farmerIdParam = c.req.param('farmerId');
      if (!farmerIdParam) {
        console.warn('[ALERTS-CONTROLLER] Missing farmerId parameter');
        return c.json({ success: false, error: 'Farmer ID is required' }, 400);
      }
      const farmerId = parseInt(farmerIdParam);

      if (isNaN(farmerId)) {
        console.warn(`[ALERTS-CONTROLLER] Invalid farmerId: ${farmerIdParam}`);
        return c.json({ success: false, error: 'Invalid farmer ID' }, 400);
      }

      console.log(`[ALERTS-CONTROLLER] POST /api/alerts/generate/${farmerId} - Generating alerts`);

      const generatedAlerts = await alertService.generateAlertsForFarmer(farmerId);

      console.log(`[ALERTS-CONTROLLER] ✓ Generated ${generatedAlerts.length} alerts for farmer ${farmerId}`);

      return c.json({
        success: true,
        farmerId,
        message: `Generated ${generatedAlerts.length} alerts for farmer`,
        count: generatedAlerts.length,
        data: generatedAlerts,
      });
    } catch (error) {
      console.error('[ALERTS-CONTROLLER] ✗ Error in generateAlertsForFarmer:', error);
      return c.json({ success: false, error: 'Failed to generate farmer alerts', details: String(error) }, 500);
    }
  },

  /**
   * PATCH /api/alerts/:alertId/acknowledge - Mark alert as acknowledged
   */
  async acknowledgeAlert(c: Context) {
    try {
      const alertIdParam = c.req.param('alertId');
      if (!alertIdParam) {
        console.warn('[ALERTS-CONTROLLER] Missing alertId parameter');
        return c.json({ success: false, error: 'Alert ID is required' }, 400);
      }
      const alertId = parseInt(alertIdParam);

      if (isNaN(alertId)) {
        console.warn(`[ALERTS-CONTROLLER] Invalid alertId: ${alertIdParam}`);
        return c.json({ success: false, error: 'Invalid alert ID' }, 400);
      }

      console.log(`[ALERTS-CONTROLLER] PATCH /api/alerts/${alertId}/acknowledge - Acknowledging alert`);

      const updated = await alertService.acknowledgeAlert(alertId);

      if (updated.length === 0) {
        console.warn(`[ALERTS-CONTROLLER] Alert ${alertId} not found`);
        return c.json({ success: false, error: 'Alert not found' }, 404);
      }

      console.log(`[ALERTS-CONTROLLER] ✓ Alert ${alertId} acknowledged`);

      return c.json({
        success: true,
        message: 'Alert acknowledged',
        data: updated[0],
      });
    } catch (error) {
      console.error('[ALERTS-CONTROLLER] ✗ Error in acknowledgeAlert:', error);
      return c.json({ success: false, error: 'Failed to acknowledge alert', details: String(error) }, 500);
    }
  },

  /**
   * PATCH /api/alerts/:alertId/resolve - Mark alert as resolved
   */
  async resolveAlert(c: Context) {
    try {
      const alertIdParam = c.req.param('alertId');
      if (!alertIdParam) {
        console.warn('[ALERTS-CONTROLLER] Missing alertId parameter');
        return c.json({ success: false, error: 'Alert ID is required' }, 400);
      }
      const alertId = parseInt(alertIdParam);

      if (isNaN(alertId)) {
        console.warn(`[ALERTS-CONTROLLER] Invalid alertId: ${alertIdParam}`);
        return c.json({ success: false, error: 'Invalid alert ID' }, 400);
      }

      const body = await c.req.json();
      const { resolvedById, description } = body;

      if (!resolvedById) {
        console.warn(`[ALERTS-CONTROLLER] Missing resolvedById for alert ${alertId}`);
        return c.json({ success: false, error: 'resolvedById is required' }, 400);
      }

      console.log(`[ALERTS-CONTROLLER] PATCH /api/alerts/${alertId}/resolve - Resolving alert by user ${resolvedById}`);

      const updated = await alertService.resolveAlert(alertId, resolvedById, description);

      if (updated.length === 0) {
        console.warn(`[ALERTS-CONTROLLER] Alert ${alertId} not found for resolution`);
        return c.json({ success: false, error: 'Alert not found' }, 404);
      }

      console.log(`[ALERTS-CONTROLLER] ✓ Alert ${alertId} resolved by user ${resolvedById}`);

      return c.json({
        success: true,
        message: 'Alert resolved',
        data: updated[0],
      });
    } catch (error) {
      console.error('[ALERTS-CONTROLLER] ✗ Error in resolveAlert:', error);
      return c.json({ success: false, error: 'Failed to resolve alert', details: String(error) }, 500);
    }
  },

  /**
   * DELETE /api/alerts/:alertId - Delete an alert
   */
  async deleteAlert(c: Context) {
    try {
      const alertIdParam = c.req.param('alertId');
      if (!alertIdParam) {
        console.warn('[ALERTS-CONTROLLER] Missing alertId parameter');
        return c.json({ success: false, error: 'Alert ID is required' }, 400);
      }
      const alertId = parseInt(alertIdParam);

      if (isNaN(alertId)) {
        console.warn(`[ALERTS-CONTROLLER] Invalid alertId: ${alertIdParam}`);
        return c.json({ success: false, error: 'Invalid alert ID' }, 400);
      }

      console.log(`[ALERTS-CONTROLLER] DELETE /api/alerts/${alertId} - Deleting alert`);

      const deleted = await alertService.deleteAlert(alertId);

      if (deleted.length === 0) {
        console.warn(`[ALERTS-CONTROLLER] Alert ${alertId} not found for deletion`);
        return c.json({ success: false, error: 'Alert not found' }, 404);
      }

      console.log(`[ALERTS-CONTROLLER] ✓ Alert ${alertId} deleted`);

      return c.json({
        success: true,
        message: 'Alert deleted',
        data: deleted[0],
      });
    } catch (error) {
      console.error('[ALERTS-CONTROLLER] ✗ Error in deleteAlert:', error);
      return c.json({ success: false, error: 'Failed to delete alert', details: String(error) }, 500);
    }
  },
};
