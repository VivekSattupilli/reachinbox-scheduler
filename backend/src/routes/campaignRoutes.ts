import { Router } from "express";
import multer from "multer";
import { parse } from "csv-parse/sync";
import { z } from "zod";
import { requireAuth, AuthedRequest } from "../middleware/auth";
import { scheduleCampaign } from "../services/schedulerService";

const router = Router();
const upload = multer({ storage: multer.memoryStorage() });

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * POST /campaigns/parse-leads
 * Accepts a CSV/text file upload, extracts and validates email addresses,
 * and returns the count + list so the frontend can show
 * "N email addresses detected" before scheduling.
 */
router.post(
  "/parse-leads",
  requireAuth,
  upload.single("file"),
  (req, res) => {
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });

    const text = req.file.buffer.toString("utf-8");
    let candidates: string[] = [];

    try {
      // Try CSV parsing first (handles multi-column files - we scan every cell).
      const records: string[][] = parse(text, { skip_empty_lines: true });
      candidates = records.flat();
    } catch {
      // Fall back to plain text - one address per line / comma separated.
      candidates = text.split(/[\s,;]+/);
    }

    const emails = Array.from(
      new Set(
        candidates
          .map((c) => c.trim())
          .filter((c) => EMAIL_REGEX.test(c))
      )
    );

    res.json({ count: emails.length, emails });
  }
);

const scheduleSchema = z.object({
  subject: z.string().min(1),
  body: z.string().min(1),
  recipients: z.array(z.string().email()).min(1),
  startTime: z.string(), // ISO date string
  delayMs: z.number().int().positive(),
  hourlyLimitOverride: z.number().int().positive().optional(),
});

/**
 * POST /campaigns
 * Creates a campaign and schedules one BullMQ delayed job per recipient.
 */
router.post("/", requireAuth, async (req: AuthedRequest, res) => {
  const parsed = scheduleSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  const { subject, body, recipients, startTime, delayMs, hourlyLimitOverride } =
    parsed.data;

  try {
    const result = await scheduleCampaign({
      userId: req.userId!,
      subject,
      body,
      recipients,
      startTime: new Date(startTime),
      delayMs,
      hourlyLimitOverride,
    });

    res.status(201).json(result);
  } catch (err: any) {
    console.error("Failed to schedule campaign:", err);
    res.status(500).json({ error: "Failed to schedule campaign" });
  }
});

export default router;
