import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { cors } from "hono/cors";
import "dotenv/config";

import { authRouter } from "./auth/auth.router";
import { usersRouter } from "./users/users.router";
import { farmerRouter } from "./farmers/farmer.router";
import { deliveryRouter } from "./deliveries/delivery.router";
import { complaintRouter } from "./complaints/complaint.router";
import { extensionRouter } from "./extension/extension.router";
import { buyingCenterRouter } from "./buyingCenters/buyingCenter.router";
import { auditLogRouter } from "./auditLogs/auditLog.router";

const app = new Hono();

// ── Global middleware ─────────────────────────────────────────────────────────
app.use(
  cors({
    origin: "*",
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowHeaders: ["Content-Type", "Authorization"],
  })
);

// ── Route registration ────────────────────────────────────────────────────────
app.route("/api/auth", authRouter);
app.route("/api/users", usersRouter);
app.route("/api/farmers", farmerRouter);
app.route("/api/deliveries", deliveryRouter);
app.route("/api/complaints", complaintRouter);
app.route("/api/extension", extensionRouter);
app.route("/api/buying-centers", buyingCenterRouter);
app.route("/api/audit-logs", auditLogRouter);

// ── Health check ──────────────────────────────────────────────────────────────
app.get("/health", (c) =>
  c.json({ status: "ok", timestamp: new Date().toISOString() })
);

// ── API route listing ─────────────────────────────────────────────────────────
app.get("/api", (c) =>
  c.json({
    message: "🌿 Farmer CRM API",
    version: "1.0.0",
    endpoints: {
      auth: "/api/auth",
      users: "/api/users",
      farmers: "/api/farmers",
      deliveries: "/api/deliveries",
      complaints: "/api/complaints",
      extension: "/api/extension",
      buyingCenters: "/api/buying-centers",
      auditLogs: "/api/audit-logs",
    },
  })
);

// ── Start server ──────────────────────────────────────────────────────────────
const PORT = process.env.PORT ? Number(process.env.PORT) : 3001;

serve({ fetch: app.fetch, port: PORT });

// ── Clean Professional Logs ───────────────────────────────────────────────────
console.log("\n🚀 Server started successfully!");
console.log(`📍 Base URL      : http://localhost:${PORT}`);
console.log(`💚 Health Check  : http://localhost:${PORT}/health`);
console.log(`📚 API Docs      : http://localhost:${PORT}/api`);
console.log("────────────────────────────────────────────\n");