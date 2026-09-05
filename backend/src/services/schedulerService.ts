import { prisma } from "../db/prisma";
import { emailQueue, EmailJobPayload } from "../queues/emailQueue";
import { indexEmail } from "./searchService";
import { pickNextSender } from "../config/senders";
import { EmailStatus } from "@prisma/client";

export interface ScheduleCampaignInput {
  userId: string;
  subject: string;
  body: string;
  recipients: string[];
  startTime: Date;
  delayMs: number;
  hourlyLimitOverride?: number;
}

/**
 * Creates a Campaign + one EmailJob row per recipient, then enqueues each
 * as a BullMQ delayed job.
 *
 * Idempotency: we use the EmailJob's own primary key (a DB-generated UUID)
 * as the BullMQ job id. BullMQ guarantees that adding a job with a jobId
 * that already exists in the queue is a no-op (it won't create a
 * duplicate). Combined with storing bullJobId on the row, this means:
 *   - If the enqueue step is re-run (e.g. a recovery sweep after restart)
 *     for a job that's already in the queue, BullMQ simply ignores it.
 *   - The worker also checks EmailJob.status before sending, so even a
 *     hypothetical duplicate delivery attempt is rejected at the DB layer.
 */
export async function scheduleCampaign(
  input: ScheduleCampaignInput
): Promise<{ campaignId: string; scheduledCount: number }> {
  const campaign = await prisma.campaign.create({
    data: {
      userId: input.userId,
      subject: input.subject,
      body: input.body,
      startTime: input.startTime,
      delayMs: input.delayMs,
      hourlyLimitOverride: input.hourlyLimitOverride,
    },
  });

  let scheduledCount = 0;

  // Sequentially offset each recipient's send time by delayMs, spreading
  // load and giving us a stable, order-preserving schedule.
  for (let i = 0; i < input.recipients.length; i++) {
    const recipient = input.recipients[i];
    const sender = pickNextSender();
    const scheduledFor = new Date(
      input.startTime.getTime() + i * input.delayMs
    );

    const emailJob = await prisma.emailJob.create({
      data: {
        campaignId: campaign.id,
        recipient,
        subject: input.subject,
        body: input.body,
        senderEmail: sender.email,
        scheduledFor,
        status: EmailStatus.PENDING,
      },
    });
    
    
    await indexEmail({
  emailJobId: emailJob.id,
  recipient,
  subject: input.subject,
  body: input.body,
  senderEmail: sender.email,
  status: EmailStatus.PENDING,
  scheduledFor,
  sentAt: null,
  userId: input.userId,
});

    const delay = Math.max(0, scheduledFor.getTime() - Date.now());

    const payload: EmailJobPayload = {
      emailJobId: emailJob.id,
      campaignId: campaign.id,
      recipient,
      subject: input.subject,
      body: input.body,
      senderEmail: sender.email,
    };

    const bullJob = await emailQueue.add("send-email", payload, {
      jobId: emailJob.id, // idempotency key
      delay,
    });

    await prisma.emailJob.update({
      where: { id: emailJob.id },
      data: { status: EmailStatus.SCHEDULED, bullJobId: bullJob.id },
    });

    scheduledCount++;
  }

  return { campaignId: campaign.id, scheduledCount };
}

/**
 * Recovery sweep: run on server boot. BullMQ jobs already in Redis will
 * fire on their own once Redis/worker are back up - this function exists
 * as a safety net to catch any EmailJob rows that were written to
 * Postgres but never made it into the queue (e.g. process crashed between
 * the DB insert and the queue.add call).
 */
export async function recoverUnqueuedJobs(): Promise<number> {
  const stragglers = await prisma.emailJob.findMany({
    where: { status: EmailStatus.PENDING },
  });

  let recovered = 0;
  for (const job of stragglers) {
    const delay = Math.max(0, job.scheduledFor.getTime() - Date.now());
    const bullJob = await emailQueue.add(
      "send-email",
      {
        emailJobId: job.id,
        campaignId: job.campaignId,
        recipient: job.recipient,
        subject: job.subject,
        body: job.body,
        senderEmail: job.senderEmail,
      } satisfies EmailJobPayload,
      { jobId: job.id, delay }
    );

    await prisma.emailJob.update({
      where: { id: job.id },
      data: { status: EmailStatus.SCHEDULED, bullJobId: bullJob.id },
    });
    recovered++;
  }

  return recovered;
}
