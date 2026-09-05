import { Router } from "express";
import { EmailStatus } from "@prisma/client";
import { prisma } from "../db/prisma";
import { requireAuth, AuthedRequest } from "../middleware/auth";
import { searchEmails } from "../services/searchService";

const router = Router();

/**
 * GET /emails/scheduled
 * Emails not yet sent (PENDING / SCHEDULED / RATE_LIMITED), for this user.
 */
router.get("/scheduled", requireAuth, async (req: AuthedRequest, res) => {
  const page = parseInt((req.query.page as string) || "1", 10);
  const pageSize = parseInt((req.query.pageSize as string) || "20", 10);

  const [items, total] = await Promise.all([
    prisma.emailJob.findMany({
      where: {
        campaign: { userId: req.userId },
        status: {
          in: [EmailStatus.PENDING, EmailStatus.SCHEDULED, EmailStatus.RATE_LIMITED],
        },
      },
      orderBy: { scheduledFor: "asc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.emailJob.count({
      where: {
        campaign: { userId: req.userId },
        status: {
          in: [EmailStatus.PENDING, EmailStatus.SCHEDULED, EmailStatus.RATE_LIMITED],
        },
      },
    }),
  ]);

  res.json({ items, total, page, pageSize });
});

/**
 * GET /emails/sent
 * Emails with a terminal status (SENT / FAILED), for this user.
 */
router.get("/sent", requireAuth, async (req: AuthedRequest, res) => {
  const page = parseInt((req.query.page as string) || "1", 10);
  const pageSize = parseInt((req.query.pageSize as string) || "20", 10);

  const [items, total] = await Promise.all([
    prisma.emailJob.findMany({
      where: {
        campaign: { userId: req.userId },
        status: { in: [EmailStatus.SENT, EmailStatus.FAILED] },
      },
      orderBy: { sentAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.emailJob.count({
      where: {
        campaign: { userId: req.userId },
        status: { in: [EmailStatus.SENT, EmailStatus.FAILED] },
      },
    }),
  ]);

  res.json({ items, total, page, pageSize });
});

/**
 * GET /emails/search?q=...&status=SENT
 * Full-text search across subject/body/recipient via Elasticsearch.
 */
router.get("/search", requireAuth, async (req: AuthedRequest, res) => {
  const q = (req.query.q as string) || "";
  const status = req.query.status as string | undefined;

  try {
    const results = await searchEmails({ userId: req.userId!, query: q, status });
    res.json({ items: results });
  } catch (err) {
    console.error("Search failed:", err);
    res.status(500).json({ error: "Search temporarily unavailable" });
  }
});

export default router;
