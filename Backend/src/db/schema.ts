// src/db/schema.ts
import {
  pgTable,
  serial,
  varchar,
  text,
  integer,
  boolean,
  timestamp,
  decimal,
  date,
  real,
  pgEnum,
  index,
   unique,uniqueIndex
} from 'drizzle-orm/pg-core';
import { relations, sql } from 'drizzle-orm';

export const userRoleEnum = pgEnum('user_role', ['clerk', 'extension_officer', 'admin']);
export const accountStatusEnum = pgEnum('account_status', ['active', 'inactive', 'locked', 'pending_first_login']);
export const supplyStatusEnum = pgEnum('supply_status', ['active', 'seasonal', 'declining', 'inactive']);
export const qualityTrendEnum = pgEnum('quality_trend', ['improving', 'stable', 'declining']);
export const loyaltyTierEnum = pgEnum('loyalty_tier', ['bronze', 'silver', 'gold', 'platinum']);
export const qualityGradeEnum = pgEnum('quality_grade', ['A', 'B', 'C', 'D']);
export const complaintStatusEnum = pgEnum('complaint_status', ['open', 'in_progress', 'resolved', 'closed']);
export const complaintPriorityEnum = pgEnum('complaint_priority', ['low', 'medium', 'high', 'critical']);
export const issueTypeEnum = pgEnum('issue_type', [
  'payment_delay', 'fertilizer', 'pest', 'weather', 'service', 'competitor',
]);
export const paymentStatusEnum = pgEnum('payment_status', ['pending', 'completed', 'cancelled']);
export const visitPurposeEnum = pgEnum('visit_purpose', [
  'routine_check', 'complaint_follow_up', 'training', 'assessment',
]);
export const auditActionEnum = pgEnum('audit_action', [
  'login', 'logout', 'create', 'update', 'delete', 'password_reset',
  'account_lock', 'account_activate', 'account_deactivate',
]);
export const alertTypeEnum = pgEnum('alert_type', ['supply_decline', 'inactive', 'quality_drop', 'gap_non_compliance']);
export const alertStatusEnum = pgEnum('alert_status', ['pending', 'acknowledged', 'resolved']);
export const interactionTypeEnum = pgEnum('interaction_type', [
  'farm_visit',
  'buying_center_discussion',
  'complaint',
  'follow_up_visit',
  'campaign_activity',
]);
export const performanceMetricTypeEnum = pgEnum('performance_metric_type', [
  'volume_handled_kg',
  'complaint_resolution_time_hrs',
  'farmer_retention_rate',
  'visit_frequency_days',
  'follow_up_completion_rate',
  'farmer_improvement_rate',
]);


export const users = pgTable('users', {
  userId: serial('user_id').primaryKey(),
  fullName: varchar('full_name', { length: 255 }).notNull(),
  email: varchar('email', { length: 255 }).unique().notNull(),
  contactPhone: varchar('contact_phone', { length: 20 }),
  role: userRoleEnum('role').notNull().default('clerk'),
  accountStatus: accountStatusEnum('account_status').notNull().default('pending_first_login'),
  region: varchar('region', { length: 255 }),
  profileImage: varchar('profile_image', { length: 255 }),
  totalFarmerVisits: integer('total_farmer_visits').default(0),
  totalComplaintsResolved: integer('total_complaints_resolved').default(0),
  lastLoginAt: timestamp('last_login_at'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const auth = pgTable('auth', {
  authId: serial('auth_id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.userId, { onDelete: 'cascade' }),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  isTemporaryPassword: boolean('is_temporary_password').default(true),
  temporaryPasswordExpiresAt: timestamp('temporary_password_expires_at'),
  loginAttempts: integer('login_attempts').default(0),
  lockedUntil: timestamp('locked_until'),
  refreshToken: text('refresh_token'),
  refreshTokenExpiresAt: timestamp('refresh_token_expires_at'),
  passwordResetToken: varchar('password_reset_token', { length: 255 }),
  passwordResetExpiresAt: timestamp('password_reset_expires_at'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const buyingCenters = pgTable('buying_centers', {
  centerId: serial('center_id').primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  region: varchar('region', { length: 255 }).notNull(),
  location: text('location'),
  contactPhone: varchar('contact_phone', { length: 20 }),
  managerId: integer('manager_id').references(() => users.userId, { onDelete: 'set null' }),
  isActive: boolean('is_active').default(true),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const farmers = pgTable('farmers', {
  farmerId: serial('farmer_id').primaryKey(),
  farmerCode: varchar('farmer_code', { length: 30 }).notNull().unique(),
  fullName: varchar('full_name', { length: 255 }).notNull(),
  nationalId: varchar('national_id', { length: 50 }).notNull().unique(),
  phone: varchar('phone', { length: 20 }).notNull().unique(),
  alternatePhone: varchar('alternate_phone', { length: 20 }),
  dateOfBirth: date('date_of_birth'),
  gender: varchar('gender', { length: 10 }),
  village: varchar('village', { length: 255 }),
  route: varchar('route', { length: 255 }).notNull(),
  region: varchar('region', { length: 255 }),
  gpsLatitude: decimal('gps_latitude', { precision: 10, scale: 7 }),
  gpsLongitude: decimal('gps_longitude', { precision: 10, scale: 7 }),
  totalFarmArea: real('total_farm_area'),
  teaHectarage: real('tea_hectarage'),
  teaVariety: varchar('tea_variety', { length: 100 }),
  yearOfPlanting: integer('year_of_planting'),
  numberOfTeaBushes: integer('number_of_tea_bushes'),
  bankName: varchar('bank_name', { length: 100 }),
  bankAccountNumber: varchar('bank_account_number', { length: 50 }),
  mobileMoney: varchar('mobile_money', { length: 50 }),
  gapScore: integer('gap_score').default(0),
  avgMonthlySupply: real('avg_monthly_supply').default(0),
  supplyConsistencyScore: real('supply_consistency_score').default(0),
  qualityGradeTrend: qualityTrendEnum('quality_grade_trend').default('stable'),
  supplyStatus: supplyStatusEnum('supply_status').default('active'),
  loyaltyTier: loyaltyTierEnum('loyalty_tier').default('bronze'),
  lastDeliveryDate: date('last_delivery_date'),
  totalDeliveriesThisYear: integer('total_deliveries_this_year').default(0),
  seasonalPattern: varchar('seasonal_pattern', { length: 50 }),
  buyingCenterId: integer('buying_center_id').references(() => buyingCenters.centerId, { onDelete: 'set null' }),
  registeredById: integer('registered_by_id').references(() => users.userId, { onDelete: 'set null' }),
  isActive: boolean('is_active').default(true),
  riskFlag: boolean('risk_flag').default(false),
  riskReason: text('risk_reason'),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const deliveries = pgTable('deliveries', {
  deliveryId: serial('delivery_id').primaryKey(),
  farmerId: integer('farmer_id')
    .notNull()
    .references(() => farmers.farmerId, { onDelete: 'cascade' }),
  buyingCenterId: integer('buying_center_id').references(() => buyingCenters.centerId),
  deliveryDate: date('delivery_date').notNull(),
  kg: decimal('kg', { precision: 10, scale: 2 }).notNull(),
  qualityGrade: qualityGradeEnum('quality_grade').notNull(),
  paymentStatus: paymentStatusEnum('payment_status').default('pending'),
  paymentAmount: decimal('payment_amount', { precision: 12, scale: 2 }),
  paymentDate: date('payment_date'),
  recordedById: integer('recorded_by_id').references(() => users.userId, { onDelete: 'set null' }),
  notes: text('notes'),
  season: varchar('season', { length: 20 }),
  idempotencyKey: varchar('idempotency_key', { length: 255 }).unique(),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
}, (table) => ({
  idx_deliveries_idempotency: index('idx_deliveries_idempotency').on(table.idempotencyKey),
}));

export const complaints = pgTable('complaints', {
  complaintId: serial('complaint_id').primaryKey(),
  farmerId: integer('farmer_id').notNull().references(() => farmers.farmerId, { onDelete: 'cascade' }),
  loggedById: integer('logged_by_id').references(() => users.userId, { onDelete: 'set null' }),
  assignedToId: integer('assigned_to_id').references(() => users.userId, { onDelete: 'set null' }),
  issueType: issueTypeEnum('issue_type').notNull(),
  priority: complaintPriorityEnum('priority').notNull().default('medium'),
  status: complaintStatusEnum('status').notNull().default('open'),
  description: text('description').notNull(),
  resolution: text('resolution'),
  photoUrl: varchar('photo_url', { length: 500 }),
  escalatedAt: timestamp('escalated_at'),
  resolvedAt: timestamp('resolved_at'),
  resolutionTimeHours: real('resolution_time_hours'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const complaintComments = pgTable('complaint_comments', {
  commentId: serial('comment_id').primaryKey(),
  complaintId: integer('complaint_id').notNull().references(() => complaints.complaintId, { onDelete: 'cascade' }),
  authorId: integer('author_id').references(() => users.userId, { onDelete: 'set null' }),
  comment: text('comment').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const extensionVisits = pgTable('extension_visits', {
  visitId: serial('visit_id').primaryKey(),
  farmerId: integer('farmer_id').notNull().references(() => farmers.farmerId, { onDelete: 'cascade' }),
  officerId: integer('officer_id').notNull().references(() => users.userId, { onDelete: 'set null' }),
  visitDate: date('visit_date').notNull(),
  purpose: visitPurposeEnum('purpose').notNull(),
  observations: text('observations'),
  adviceGiven: text('advice_given'),
  recommendedAction: text('recommended_action'),
  gapScoreBefore: integer('gap_score_before'),
  gapScoreAfter: integer('gap_score_after'),
  followUpRequired: boolean('follow_up_required').default(false),
  followUpDate: date('follow_up_date'),
  followUpOutcome: text('follow_up_outcome'),
  followUpCompleted: boolean('follow_up_completed').default(false),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const farmerChallenges = pgTable('farmer_challenges', {
  challengeId: serial('challenge_id').primaryKey(),
  farmerId: integer('farmer_id').notNull().references(() => farmers.farmerId, { onDelete: 'cascade' }),
  reportedById: integer('reported_by_id').references(() => users.userId, { onDelete: 'set null' }),
  challengeType: varchar('challenge_type', { length: 100 }).notNull(),
  severity: varchar('severity', { length: 20 }).notNull().default('medium'),
  description: text('description'),
  status: varchar('status', { length: 50 }).default('open'),
  resolution: text('resolution'),
  reportedDate: date('reported_date').notNull(),
  resolvedDate: date('resolved_date'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const incentives = pgTable('incentives', {
  incentiveId: serial('incentive_id').primaryKey(),
  farmerId: integer('farmer_id').notNull().references(() => farmers.farmerId, { onDelete: 'cascade' }),
  grantedById: integer('granted_by_id').references(() => users.userId, { onDelete: 'set null' }),
  incentiveType: varchar('incentive_type', { length: 100 }).notNull(),
  description: text('description'),
  value: decimal('value', { precision: 12, scale: 2 }),
  grantedDate: date('granted_date').notNull(),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const userBuyingCenters = pgTable('user_buying_centers', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').notNull().references(() => users.userId, { onDelete: 'cascade' }),
  centerId: integer('center_id').notNull().references(() => buyingCenters.centerId, { onDelete: 'cascade' }),
  assignedAt: timestamp('assigned_at').defaultNow(),
});

export const auditLogs = pgTable('audit_logs', {
  logId: serial('log_id').primaryKey(),
  performedById: integer('performed_by_id').references(() => users.userId, { onDelete: 'set null' }),
  action: auditActionEnum('action').notNull(),
  tableName: varchar('table_name', { length: 100 }),
  recordId: varchar('record_id', { length: 100 }),
  previousValues: text('previous_values'),
  newValues: text('new_values'),
  ipAddress: varchar('ip_address', { length: 50 }),
  userAgent: text('user_agent'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const attachments = pgTable('attachments', {
  attachmentId: serial('attachment_id').primaryKey(),
  entityType: varchar('entity_type', { length: 50 }).notNull(),
  entityId: integer('entity_id').notNull(),
  fileUrl: text('file_url').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const alerts = pgTable(
  'alerts',
  {
    alertId: serial('alert_id').primaryKey(),
    farmerId: integer('farmer_id')
      .notNull()
      .references(() => farmers.farmerId, { onDelete: 'cascade' }),
    alertType: alertTypeEnum('alert_type').notNull(),
    severity: varchar('severity', { length: 20 }).notNull(),
    description: text('description').notNull(),
    status: alertStatusEnum('alert_status').default('pending'),
    resolvedById: integer('resolved_by_id').references(() => users.userId),
    createdAt: timestamp('created_at').defaultNow(),
  },
  (table) => ({
    // Unique partial index: only one pending alert per farmer and alert type
    uniquePendingAlert: uniqueIndex('unique_pending_alert')
      .on(table.farmerId, table.alertType)
      .where(sql`${table.status} = 'pending'`),
  })
);

export const trainingSessions = pgTable('training_sessions', {
  sessionId: serial('session_id').primaryKey(),
  topic: varchar('topic', { length: 255 }).notNull(),
  location: varchar('location', { length: 255 }),
  facilitatorId: integer('facilitator_id').references(() => users.userId),
  sessionDate: date('session_date').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const trainingAttendance = pgTable('training_attendance', {
  id: serial('id').primaryKey(),
  sessionId: integer('session_id').notNull().references(() => trainingSessions.sessionId, { onDelete: 'cascade' }),
  farmerId: integer('farmer_id').notNull().references(() => farmers.farmerId, { onDelete: 'cascade' }),
  attended: boolean('attended').default(true),
});



export const interactionLogs = pgTable('interaction_logs', {
  logId: serial('log_id').primaryKey(),
  farmerId: integer('farmer_id')
    .notNull()
    .references(() => farmers.farmerId, { onDelete: 'cascade' }),
  userId: integer('user_id').references(() => users.userId, { onDelete: 'set null' }),
  interactionType: interactionTypeEnum('interaction_type').notNull(),
  description: text('description'),
  notes: text('notes'),
  relatedEntityType: varchar('related_entity_type', { length: 50 }),
  relatedEntityId: integer('related_entity_id'),
  interactionDate: timestamp('interaction_date').defaultNow(),
  createdAt: timestamp('created_at').defaultNow(),
});


export const staffPerformanceMetrics = pgTable('staff_performance_metrics', {
  metricId: serial('metric_id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.userId, { onDelete: 'cascade' }),
  metricType: performanceMetricTypeEnum('metric_type').notNull(),
  metricValue: decimal('metric_value', { precision: 10, scale: 2 }),
  periodStart: date('period_start'),
  periodEnd: date('period_end'),
  periodType: varchar('period_type', { length: 20 }).notNull().default('weekly'),
  calculatedAt: timestamp('calculated_at').defaultNow(),
  createdAt: timestamp('created_at').defaultNow(),
}, (table) => ({
  uniqueConstraint: unique('unique_user_metric_period_type').on(
    table.userId,
    table.metricType,
    table.periodStart,
    table.periodType
  ),
}));

// Relations

export const usersRelations = relations(users, ({ one, many }) => ({
  auth: one(auth, { fields: [users.userId], references: [auth.userId] }),
  deliveries: many(deliveries),
  loggedComplaints: many(complaints, { relationName: "logged_complaints" }),   
  assignedComplaints: many(complaints, { relationName: "assigned_complaints" }), 
  extensionVisits: many(extensionVisits),
  buyingCenterAssignments: many(userBuyingCenters),
  auditLogs: many(auditLogs),
  managedCenters: many(buyingCenters),
  registeredFarmers: many(farmers),
  interactionLogs: many(interactionLogs),
  performanceMetrics: many(staffPerformanceMetrics),
}));

export const authRelations = relations(auth, ({ one }) => ({
  user: one(users, { fields: [auth.userId], references: [users.userId] }),
}));

export const buyingCentersRelations = relations(buyingCenters, ({ one, many }) => ({
  manager: one(users, { fields: [buyingCenters.managerId], references: [users.userId] }),
  farmers: many(farmers),
  deliveries: many(deliveries),
  userAssignments: many(userBuyingCenters),
}));

export const farmersRelations = relations(farmers, ({ one, many }) => ({
  buyingCenter: one(buyingCenters, { fields: [farmers.buyingCenterId], references: [buyingCenters.centerId] }),
  registeredBy: one(users, { fields: [farmers.registeredById], references: [users.userId] }),
  deliveries: many(deliveries),
  complaints: many(complaints),
  extensionVisits: many(extensionVisits),
  challenges: many(farmerChallenges),
  incentives: many(incentives),
  alerts: many(alerts),
  attendance: many(trainingAttendance),
  interactionLogs: many(interactionLogs),
}));

export const farmerPerformanceSummary = pgTable('farmer_performance_summary', {
  id: serial('id').primaryKey(),
  farmerId: integer('farmer_id')
    .notNull()
    .references(() => farmers.farmerId, { onDelete: 'cascade' }),
  year: integer('year').notNull(),
  month: integer('month'), // NULL for yearly totals
  totalKg: decimal('total_kg', { precision: 12, scale: 2 }).default('0'),
  deliveriesCount: integer('deliveries_count').default(0),
  avgQuality: real('avg_quality'), // numeric average of quality grades (1-4)
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
}, (table) => ({
  uniqueConstraint: unique('unique_farmer_year_month').on(table.farmerId, table.year, table.month),
}));


export const deliveriesRelations = relations(deliveries, ({ one }) => ({
  farmer: one(farmers, { fields: [deliveries.farmerId], references: [farmers.farmerId] }),
  buyingCenter: one(buyingCenters, { fields: [deliveries.buyingCenterId], references: [buyingCenters.centerId] }),
  recordedBy: one(users, { fields: [deliveries.recordedById], references: [users.userId] }),
}));

export const complaintsRelations = relations(complaints, ({ one, many }) => ({
  farmer: one(farmers, { fields: [complaints.farmerId], references: [farmers.farmerId] }),
  loggedBy: one(users, {
    fields: [complaints.loggedById],
    references: [users.userId],
    relationName: "logged_complaints", 
  }),
  assignedTo: one(users, {
    fields: [complaints.assignedToId],
    references: [users.userId],
    relationName: "assigned_complaints", 
  }),
  comments: many(complaintComments),
}));

export const complaintCommentsRelations = relations(complaintComments, ({ one }) => ({
  complaint: one(complaints, { fields: [complaintComments.complaintId], references: [complaints.complaintId] }),
  author: one(users, { fields: [complaintComments.authorId], references: [users.userId] }),
}));

export const extensionVisitsRelations = relations(extensionVisits, ({ one }) => ({
  farmer: one(farmers, { fields: [extensionVisits.farmerId], references: [farmers.farmerId] }),
  officer: one(users, { fields: [extensionVisits.officerId], references: [users.userId] }),
}));

export const farmerChallengesRelations = relations(farmerChallenges, ({ one }) => ({
  farmer: one(farmers, { fields: [farmerChallenges.farmerId], references: [farmers.farmerId] }),
  reportedBy: one(users, { fields: [farmerChallenges.reportedById], references: [users.userId] }),
}));

export const incentivesRelations = relations(incentives, ({ one }) => ({
  farmer: one(farmers, { fields: [incentives.farmerId], references: [farmers.farmerId] }),
  grantedBy: one(users, { fields: [incentives.grantedById], references: [users.userId] }),
}));

export const userBuyingCentersRelations = relations(userBuyingCenters, ({ one }) => ({
  user: one(users, { fields: [userBuyingCenters.userId], references: [users.userId] }),
  center: one(buyingCenters, { fields: [userBuyingCenters.centerId], references: [buyingCenters.centerId] }),
}));

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  performedBy: one(users, { fields: [auditLogs.performedById], references: [users.userId] }),
}));

export const trainingSessionsRelations = relations(trainingSessions, ({ many }) => ({
  attendees: many(trainingAttendance),
}));

export const trainingAttendanceRelations = relations(trainingAttendance, ({ one }) => ({
  session: one(trainingSessions, { fields: [trainingAttendance.sessionId], references: [trainingSessions.sessionId] }),
  farmer: one(farmers, { fields: [trainingAttendance.farmerId], references: [farmers.farmerId] }),
}));

export const alertsRelations = relations(alerts, ({ one }) => ({
  farmer: one(farmers, { fields: [alerts.farmerId], references: [farmers.farmerId] }),
  resolver: one(users, { fields: [alerts.resolvedById], references: [users.userId] }),
}));

export const interactionLogsRelations = relations(interactionLogs, ({ one }) => ({
  farmer: one(farmers, { fields: [interactionLogs.farmerId], references: [farmers.farmerId] }),
  user: one(users, { fields: [interactionLogs.userId], references: [users.userId] }),
}));

export const staffPerformanceMetricsRelations = relations(staffPerformanceMetrics, ({ one }) => ({
  user: one(users, { fields: [staffPerformanceMetrics.userId], references: [users.userId] }),
}));


// Add relation for farmerPerformanceSummary back to farmer
export const farmerPerformanceSummaryRelations = relations(farmerPerformanceSummary, ({ one }) => ({
  farmer: one(farmers, { fields: [farmerPerformanceSummary.farmerId], references: [farmers.farmerId] }),
}));

// Types

export type TIUsers = typeof users.$inferInsert;
export type TSUsers = typeof users.$inferSelect;
export type TIAuth = typeof auth.$inferInsert;
export type TSAuth = typeof auth.$inferSelect;
export type TIBuyingCenters = typeof buyingCenters.$inferInsert;
export type TSBuyingCenters = typeof buyingCenters.$inferSelect;
export type TIFarmers = typeof farmers.$inferInsert;
export type TSFarmers = typeof farmers.$inferSelect;
export type TIDeliveries = typeof deliveries.$inferInsert;
export type TSDeliveries = typeof deliveries.$inferSelect;
export type TIComplaints = typeof complaints.$inferInsert;
export type TSComplaints = typeof complaints.$inferSelect;
export type TIComplaintComments = typeof complaintComments.$inferInsert;
export type TSComplaintComments = typeof complaintComments.$inferSelect;
export type TIExtensionVisits = typeof extensionVisits.$inferInsert;
export type TSExtensionVisits = typeof extensionVisits.$inferSelect;
export type TIFarmerChallenges = typeof farmerChallenges.$inferInsert;
export type TSFarmerChallenges = typeof farmerChallenges.$inferSelect;
export type TIIncentives = typeof incentives.$inferInsert;
export type TSIncentives = typeof incentives.$inferSelect;
export type TIUserBuyingCenters = typeof userBuyingCenters.$inferInsert;
export type TSUserBuyingCenters = typeof userBuyingCenters.$inferSelect;
export type TIAuditLogs = typeof auditLogs.$inferInsert;
export type TSAuditLogs = typeof auditLogs.$inferSelect;
export type TIInteractionLogs = typeof interactionLogs.$inferInsert;
export type TSInteractionLogs = typeof interactionLogs.$inferSelect;
export type TIStaffPerformanceMetrics = typeof staffPerformanceMetrics.$inferInsert;
export type TSStaffPerformanceMetrics = typeof staffPerformanceMetrics.$inferSelect;
export type TIFarmerPerformanceSummary = typeof farmerPerformanceSummary.$inferInsert;
export type TSFarmerPerformanceSummary = typeof farmerPerformanceSummary.$inferSelect;