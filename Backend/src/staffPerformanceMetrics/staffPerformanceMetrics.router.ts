import { Hono } from "hono";
import { computeMetrics, getMetrics, getDashboard } from "./staffPerformanceMetrics.controller";
import { authMiddleware, adminMiddleware } from "../middleware/authMiddleware";

export const staffPerformanceRouter = new Hono();

// Admin only – trigger recalculation
staffPerformanceRouter.post("/recalculate", authMiddleware, adminMiddleware, computeMetrics);

// Authenticated – get current user's metrics (or admin gets any)
staffPerformanceRouter.get("/metrics/:userId?", authMiddleware, getMetrics);

// Admin only – dashboard aggregated data
staffPerformanceRouter.get("/dashboard", authMiddleware, adminMiddleware, getDashboard);