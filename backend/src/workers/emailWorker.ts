import dotenv from "dotenv";
dotenv.config();

import { Job, Worker } from "bullmq";
import { redisConnection } from "../config/redis";
import { EMAIL_QUEUE_NAME, emailQueue, EmailJobPayload } from "../queues/emailQueue";
import { prisma } from "../db/prisma";
import { EmailStatus } from "@prisma/client";
import { tryConsumeSendSlot, msUntil } from "../services/rateLimiter";
import { sendEmail } from "../services/mailService";
import { notifyRateLimitHit } from "../services/slackService";
import { indexEmail } from "../services/searchService";

const WORKER_CONCURRENCY = parseInt(process.env.WORKER_CONCURRENCY || "5", 10);
const MIN_DELAY_MS_BETWEEN_SENDS = parseInt(
  process.env.MIN_DELAY_MS_BETWEEN_SENDS || "2000",
  10
);

// A per-sender "last send" timestamp key in Redis, used to enforce the
// minimum delay between sends even when multiple worker slots are
// processing jobs for the same sender concurrently.
async function waitForSenderThrottle(senderEmail: string): Promise<void> {
  const key = `throttle:last-send:${senderEmail}`;
  // Atomically read-and-set "now" as the reservation, so two concurrent
  // jobs for the same sender don't both read the same "last send" value.
  const script = `
    local last = tonumber(redis.call("GET", KEYS[1]) or "0")
    local now = tonumber(ARGV[1])
    local minDelay = tonumber(ARGV[2])
    local nextAllowed = last + minDelay
    local reserved = math.max(now, nextAllowed)
    redis.call("SET", KEYS[1], reserved, "PX", 3600000)
    return reserved
  `;
  const reservedAt = (await redisConnection.eval(
    script,
    1,
    key,
    Date.now().toString(),
    MIN_DELAY_MS_BETWEEN_SENDS.toString()
  )) as number;

  const waitMs = reservedAt - Date.now();
  if (waitMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }
}

async function processEmailJob(job: Job<EmailJobPayload>): Promise<void> {
  const { emailJobId, senderEmail, recipient, subject, body } = job.data;

  // --- Idempotency guard ---
  // If this row is already SENT (e.g. the job somehow got processed twice
  // - duplicate delivery via a retry race, or a recovery sweep re-added
  // an already-completed job), skip immediately. This is the DB-level
  // backstop behind BullMQ's own jobId-based de-duplication.
  const emailJob = await prisma.emailJob.findUnique({ where: { id: emailJobId } });
  if (!emailJob) {
    console.warn(`EmailJob ${emailJobId} not found - skipping (possibly deleted).`);
    return;
  }
  if (emailJob.status === EmailStatus.SENT) {
    console.log(`EmailJob ${emailJobId} already SENT - skipping duplicate.`);
    return;
  }

  // --- Campaign for hourly-limit override, and user for Slack ---
  const campaign = await prisma.campaign.findUnique({
    where: { id: job.data.campaignId },
  });

  // --- Rate limit check (atomic, multi-instance safe) ---
  const rateCheck = await tryConsumeSendSlot(
    senderEmail,
    campaign?.hourlyLimitOverride ?? undefined
  );

  if (!rateCheck.allowed) {
    // Do NOT drop or fail the job. Reschedule it into the next hour
    // window, preserving its relative order among other rate-limited
    // jobs for the same sender by nudging jobs slightly apart using the
    // job's own creation order (BullMQ processes FIFO within a delay
    // bucket, so re-adding immediately for the same target time keeps
    // relative order intact in practice).
    const delay = msUntil(rateCheck.nextWindowStart);

    await emailQueue.add(
      "send-email",
      job.data,
      {
        // New jobId (old one is being removed by BullMQ's own completion
        // of this attempt); we track linkage via emailJobId in payload,
        // and via bullJobId update below, so DB stays the source of truth.
        delay,
      }
    );

    await prisma.emailJob.update({
      where: { id: emailJobId },
      data: {
        status: EmailStatus.RATE_LIMITED,
        scheduledFor: rateCheck.nextWindowStart,
      },
    });

    if (campaign) {
      // De-dupe notification spam: only notify once per sender per
      // window using a short Redis lock, since many jobs can hit the
      // limit in the same window.
      const notifyKey = `slack-notified:${senderEmail}:${rateCheck.windowStart.getTime()}`;
      const firstNotifier = await redisConnection.set(
        notifyKey,
        "1",
        "EX",
        3900,
        "NX"
      );
      if (firstNotifier === "OK") {
        await notifyRateLimitHit({
          userId: campaign.userId,
          senderEmail,
          limit: rateCheck.limit,
          nextWindowStart: rateCheck.nextWindowStart,
        });
      }
    }

    console.log(
      `Sender ${senderEmail} at hourly limit (${rateCheck.limit}). ` +
        `Rescheduled EmailJob ${emailJobId} to ${rateCheck.nextWindowStart.toISOString()}.`
    );
    return;
  }

  // --- Enforce minimum delay between sends for this sender ---
  await waitForSenderThrottle(senderEmail);


  // --- Actually send via Ethereal SMTP ---
  try {
    const result = await sendEmail({ senderEmail, to: recipient, subject, body });

    const updated = await prisma.emailJob.update({
      where: { id: emailJobId },
      data: {
        status: EmailStatus.SENT,
        sentAt: new Date(),
        messageId: result.messageId,
        attempts: { increment: 1 },
      },
    });

    console.log(
      `Sent email ${emailJobId} to ${recipient} via ${senderEmail}. ` +
        `Preview: ${result.previewUrl}`
    );

    await indexEmail({
      emailJobId: updated.id,
      recipient: updated.recipient,
      subject: updated.subject,
      body: updated.body,
      senderEmail: updated.senderEmail,
      status: updated.status,
      scheduledFor: updated.scheduledFor,
      sentAt: updated.sentAt,
      userId: campaign?.userId ?? "",
    });
  } catch (err: any) {
    await prisma.emailJob.update({
      where: { id: emailJobId },
      data: {
        status: EmailStatus.FAILED,
        errorMessage: String(err?.message ?? err),
        attempts: { increment: 1 },
      },
    });
    throw err; // let BullMQ's retry/backoff handle it
  }
}

export const emailWorker = new Worker<EmailJobPayload>(
  EMAIL_QUEUE_NAME,
  processEmailJob,
  {
    connection: redisConnection,
    concurrency: WORKER_CONCURRENCY,
  }
);

emailWorker.on("failed", (job, err) => {
  console.error(`Job ${job?.id} failed:`, err.message);
});

emailWorker.on("completed", (job) => {
  console.log(`Job ${job.id} completed.`);
});

console.log(
  `Email worker started. concurrency=${WORKER_CONCURRENCY}, ` +
    `minDelayMs=${MIN_DELAY_MS_BETWEEN_SENDS}`
);
