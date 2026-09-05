import dotenv from "dotenv";
dotenv.config();

import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { createBullBoard } from "@bull-board/api";
import { BullMQAdapter } from "@bull-board/api/bullMQAdapter";
import { ExpressAdapter } from "@bull-board/express";

import passport from "./config/passport";
import authRoutes from "./routes/authRoutes";
import campaignRoutes from "./routes/campaignRoutes";
import emailRoutes from "./routes/emailRoutes";
import { emailQueue } from "./queues/emailQueue";
import { recoverUnqueuedJobs } from "./services/schedulerService";

const app = express();
const PORT = process.env.PORT || 4000;
const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:3000";

app.use(cors({ origin: FRONTEND_URL, credentials: true }));
app.use(express.json());
app.use(cookieParser());
app.use(passport.initialize());

// --- Live BullMQ dashboard (spec requirement: real-time queue visibility) ---
const serverAdapter = new ExpressAdapter();
serverAdapter.setBasePath("/admin/queues");
createBullBoard({
  queues: [
  new BullMQAdapter(emailQueue) as Parameters<typeof createBullBoard>[0]["queues"][number],
],
  serverAdapter,
});
app.use("/admin/queues", serverAdapter.getRouter());

// --- Routes ---
app.use("/auth", authRoutes);
app.use("/campaigns", campaignRoutes);
app.use("/emails", emailRoutes);

app.get("/health", (_req, res) => res.json({ ok: true }));

app.listen(PORT, async () => {
  console.log(`Server listening on port ${PORT}`);
  console.log(`Bull-Board dashboard: http://localhost:${PORT}/admin/queues`);

  // Restart-safety net: re-enqueue any DB rows that never made it into
  // BullMQ (e.g. process died between DB write and queue.add()).
  // Jobs that were already in Redis before the restart are untouched -
  // BullMQ persists them and they'll fire at their original time.
  const recovered = await recoverUnqueuedJobs();
  if (recovered > 0) {
    console.log(`Recovery sweep: re-enqueued ${recovered} straggler job(s).`);
  }
});
