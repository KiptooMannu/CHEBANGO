import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { cors } from "hono/cors";
import "dotenv/config";
import assert from "assert";

import { authRouter } from "./auth/auth.router.js";
import { usersRouter } from "./users/users.router.js";
import { farmerRouter } from "./farmers/farmer.router.js";
import { deliveryRouter } from "./deliveries/delivery.router.js";
import { complaintRouter } from "./complaints/complaint.router.js";
import { extensionRouter } from "./extensionVisits/extension.router.js";
import { buyingCenterRouter } from "./buyingCenters/buyingCenter.router.js";
import { auditLogRouter } from "./auditLogs/auditLog.router.js";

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
assert(PORT, "PORT is required and must be a number"); // Added assert

serve({ fetch: app.fetch, port: PORT });

// ── Clean Professional Logs ───────────────────────────────────────────────────
console.log('Routes registered:', app.routes); // Added as requested
console.log("\n🚀 Server started successfully!");
console.log(`📍 Base URL      : http://localhost:${PORT}`);
console.log(`✅ Server is running on http://localhost:${PORT}`); // Added as requested
console.log(`💚 Health Check  : http://localhost:${PORT}/health`);
console.log(`📚 API Docs      : http://localhost:${PORT}/api`);
console.log("────────────────────────────────────────────\n");
assert(process.env.PORT, "PORT is required"); // Added assert