import { db } from './../db/db';
import { alerts, farmers } from './../db/schema';
import { eq, and, or, desc } from 'drizzle-orm';
import { InferSelectModel, InferInsertModel } from 'drizzle-orm';

type Alert = InferSelectModel<typeof alerts>;
type NewAlert = InferInsertModel<typeof alerts>;

export const alertService = {
  /**
   * Generate alerts for a single farmer based on their current metrics.
   * Checks for existing pending alerts of the same type to avoid duplicates.
   */
  async generateAlertsForFarmer(farmerId: number): Promise<NewAlert[]> {
    try {
      console.log(`[ALERTS] Starting alert generation for farmer ${farmerId}`);

      const farmerResult = await db.select()
        .from(farmers)
        .where(eq(farmers.farmerId, farmerId))
        .limit(1);
      const farmer = farmerResult[0];
      if (!farmer) {
        console.log(`[ALERTS] Farmer ${farmerId} not found`);
        return [];
      }

      console.log(`[ALERTS] Processing farmer ${farmer.fullName} (supply: ${farmer.supplyStatus}, risk: ${farmer.riskFlag})`);
      const generatedAlerts: NewAlert[] = [];

      // Helper to check if an alert of a given type already exists
      const existingAlert = async (type: string) => {
        const res = await db.select()
          .from(alerts)
          .where(
            and(
              eq(alerts.farmerId, farmerId),
              eq(alerts.alertType, type as any),
              eq(alerts.status, 'pending')
            )
          )
          .limit(1);
        return res.length > 0;
      };

      // 1. SUPPLY DECLINE ALERT
      if (farmer.supplyStatus === 'declining' && !(await existingAlert('supply_decline'))) {
        generatedAlerts.push({
          farmerId,
          alertType: 'supply_decline',
          severity: 'high',
          description: `Supply is in declining trend. ${farmer.riskReason || 'Recent deliveries show downward trajectory.'}`,
          status: 'pending',
        });
      }

      // 2. INACTIVE ALERT
      if (farmer.supplyStatus === 'inactive' && !(await existingAlert('inactive'))) {
        generatedAlerts.push({
          farmerId,
          alertType: 'inactive',
          severity: 'critical',
          description: `Farmer is inactive. No deliveries recorded recently. Last delivery: ${farmer.lastDeliveryDate || 'Never'}`,
          status: 'pending',
        });
      }

      // 3. QUALITY DROP ALERT
      if (farmer.qualityGradeTrend === 'declining' && !(await existingAlert('quality_drop'))) {
        generatedAlerts.push({
          farmerId,
          alertType: 'quality_drop',
          severity: 'medium',
          description: `Quality grades are declining. Recent deliveries show lower quality trends. Recommend farmer training on quality standards.`,
          status: 'pending',
        });
      }

      // 4. HIGH RISK FLAG ALERT
      const consistencyScore = farmer.supplyConsistencyScore ?? 1;
      if (farmer.riskFlag && consistencyScore < 0.4 && !(await existingAlert('supply_decline'))) {
        generatedAlerts.push({
          farmerId,
          alertType: 'supply_decline',
          severity: 'high',
          description: `High-risk farmer detected. ${farmer.riskReason} Consistency score is critically low (${consistencyScore.toFixed(2)}).`,
          status: 'pending',
        });
      }

      if (generatedAlerts.length > 0) {
        await db.insert(alerts).values(generatedAlerts);
      }

      return generatedAlerts;
    } catch (error) {
      console.error(`[ALERTS] ✗ Error generating alerts for farmer ${farmerId}:`, error);
      throw error;
    }
  },

  /**
   * Generate alerts for all farmers in the system.
   * Typically called as a scheduled job (e.g., daily or weekly).
   */
  async generateAllAlerts(): Promise<NewAlert[]> {
    try {
      console.log('[ALERTS-SERVICE] Starting comprehensive alert generation for all farmers');

      const allFarmers = await db.select({ farmerId: farmers.farmerId }).from(farmers);
      console.log(`[ALERTS-SERVICE] Processing ${allFarmers.length} farmers...`);

      const allGeneratedAlerts: NewAlert[] = [];

      for (const farmer of allFarmers) {
        const farmerAlerts = await this.generateAlertsForFarmer(farmer.farmerId);
        allGeneratedAlerts.push(...farmerAlerts);
      }

      console.log(`[ALERTS-SERVICE] ✓ Comprehensive alert generation complete. Total: ${allGeneratedAlerts.length} new alerts`);
      return allGeneratedAlerts;
    } catch (error) {
      console.error('[ALERTS-SERVICE] ✗ Error in generateAllAlerts:', error);
      throw error;
    }
  },

  /**
   * Get all pending (unresolved) alerts, optionally filtered by farmer ID or severity.
   */
  async getPendingAlerts(filters?: { farmerId?: number; severity?: string }): Promise<Alert[]> {
    try {
      console.log('[ALERTS-SERVICE] Fetching pending alerts', filters ? `with filters: ${JSON.stringify(filters)}` : '');

      const conditions = [eq(alerts.status, 'pending')];
      if (filters?.farmerId) conditions.push(eq(alerts.farmerId, filters.farmerId));
      if (filters?.severity) conditions.push(eq(alerts.severity, filters.severity as any)); // severity is a string, but Drizzle expects the enum type; cast if needed.

      const results = await db.select()
        .from(alerts)
        .where(and(...conditions))
        .orderBy(desc(alerts.createdAt));

      console.log(`[ALERTS-SERVICE] ✓ Returned ${results.length} pending alerts`);
      return results;
    } catch (error) {
      console.error('[ALERTS-SERVICE] ✗ Error in getPendingAlerts:', error);
      throw error;
    }
  },

  /**
   * Get all alerts (regardless of status) for a specific farmer.
   */
  async getAlertsForFarmer(farmerId: number): Promise<Alert[]> {
    try {
      console.log(`[ALERTS-SERVICE] Fetching alerts for farmer ${farmerId}`);

      const farmerAlerts = await db.select()
        .from(alerts)
        .where(eq(alerts.farmerId, farmerId))
        .orderBy(desc(alerts.createdAt));

      console.log(`[ALERTS-SERVICE] ✓ Returned ${farmerAlerts.length} alerts for farmer ${farmerId}`);
      return farmerAlerts;
    } catch (error) {
      console.error(`[ALERTS-SERVICE] ✗ Error getting alerts for farmer ${farmerId}:`, error);
      throw error;
    }
  },

  /**
   * Get a summary of alerts for dashboard displays.
   */
  async getAlertSummary() {
    try {
      console.log('[ALERTS-SERVICE] Generating alert summary');

      const allAlerts = await db.select().from(alerts);

      const summary = {
        total: allAlerts.length,
        pending: allAlerts.filter(a => a.status === 'pending').length,
        acknowledged: allAlerts.filter(a => a.status === 'acknowledged').length,
        resolved: allAlerts.filter(a => a.status === 'resolved').length,
        bySeverity: {
          critical: allAlerts.filter(a => a.severity === 'critical').length,
          high: allAlerts.filter(a => a.severity === 'high').length,
          medium: allAlerts.filter(a => a.severity === 'medium').length,
          low: allAlerts.filter(a => a.severity === 'low').length,
        },
        byType: {
          supply_decline: allAlerts.filter(a => a.alertType === 'supply_decline').length,
          inactive: allAlerts.filter(a => a.alertType === 'inactive').length,
          quality_drop: allAlerts.filter(a => a.alertType === 'quality_drop').length,
          gap_non_compliance: allAlerts.filter(a => a.alertType === 'gap_non_compliance').length,
        },
      };

      console.log(`[ALERTS-SERVICE] ✓ Summary: total=${summary.total}, pending=${summary.pending}, resolved=${summary.resolved}`);
      return summary;
    } catch (error) {
      console.error('[ALERTS-SERVICE] ✗ Error in getAlertSummary:', error);
      throw error;
    }
  },

  /**
   * Mark an alert as acknowledged (staff has seen it).
   */
  async acknowledgeAlert(alertId: number): Promise<Alert[]> {
    try {
      console.log(`[ALERTS-SERVICE] Acknowledging alert ${alertId}`);

      const updated = await db.update(alerts)
        .set({ status: 'acknowledged' })
        .where(eq(alerts.alertId, alertId))
        .returning();

      if (updated.length > 0) {
        console.log(`[ALERTS-SERVICE] ✓ Alert ${alertId} acknowledged`);
      } else {
        console.warn(`[ALERTS-SERVICE] Alert ${alertId} not found`);
      }
      return updated;
    } catch (error) {
      console.error(`[ALERTS-SERVICE] ✗ Error acknowledging alert ${alertId}:`, error);
      throw error;
    }
  },

  /**
   * Mark an alert as resolved, optionally adding a resolution note.
   */
  async resolveAlert(alertId: number, resolvedById: number, resolutionNote?: string): Promise<Alert[]> {
    try {
      console.log(`[ALERTS-SERVICE] Resolving alert ${alertId} by user ${resolvedById}`);

      // Fetch current alert to preserve existing description
      const currentAlert = await db.select()
        .from(alerts)
        .where(eq(alerts.alertId, alertId))
        .limit(1);

      let newDescription = currentAlert[0]?.description;
      if (resolutionNote && newDescription) {
        newDescription = `${newDescription}\nResolution: ${resolutionNote}`;
      } else if (resolutionNote) {
        newDescription = resolutionNote;
      }

      const updated = await db.update(alerts)
        .set({
          status: 'resolved',
          resolvedById,
          description: newDescription,
        })
        .where(eq(alerts.alertId, alertId))
        .returning();

      if (updated.length > 0) {
        console.log(`[ALERTS-SERVICE] ✓ Alert ${alertId} resolved`);
      } else {
        console.warn(`[ALERTS-SERVICE] Alert ${alertId} not found`);
      }
      return updated;
    } catch (error) {
      console.error(`[ALERTS-SERVICE] ✗ Error resolving alert ${alertId}:`, error);
      throw error;
    }
  },

  /**
   * Delete an alert permanently.
   */
  async deleteAlert(alertId: number): Promise<Alert[]> {
    try {
      console.log(`[ALERTS-SERVICE] Deleting alert ${alertId}`);

      const deleted = await db.delete(alerts)
        .where(eq(alerts.alertId, alertId))
        .returning();

      if (deleted.length > 0) {
        console.log(`[ALERTS-SERVICE] ✓ Alert ${alertId} deleted`);
      } else {
        console.warn(`[ALERTS-SERVICE] Alert ${alertId} not found`);
      }
      return deleted;
    } catch (error) {
      console.error(`[ALERTS-SERVICE] ✗ Error deleting alert ${alertId}:`, error);
      throw error;
    }
  },

  /**
   * Get all alerts with farmer details (joined query).
   * Uses the relations defined in the schema if available; falls back to basic query.
   */
  async getAllAlertsWithFarmerDetails(): Promise<any[]> {
    try {
      console.log('[ALERTS-SERVICE] Fetching all alerts with farmer details');

      // Try using relations (requires that relations are defined in the schema)
      const allAlerts = await db.query.alerts.findMany({
        with: {
          farmer: true,
          resolver: true,
        },
        orderBy: desc(alerts.createdAt),
      });

      console.log(`[ALERTS-SERVICE] ✓ Fetched ${allAlerts.length} alerts with farmer details`);
      return allAlerts;
    } catch (error) {
      console.error('[ALERTS-SERVICE] ✗ Error using relations, falling back to basic query:', error);
      const basicAlerts = await db.select().from(alerts).orderBy(desc(alerts.createdAt));
      return basicAlerts;
    }
  },

  /**
   * Get pending critical and high‑severity alerts for dashboards.
   */
  async getCriticalAlerts(): Promise<Alert[]> {
    return db.select()
      .from(alerts)
      .where(
        and(
          eq(alerts.status, 'pending'),
          or(
            eq(alerts.severity, 'critical'),
            eq(alerts.severity, 'high')
          )
        )
      )
      .orderBy(desc(alerts.createdAt));
  },
};