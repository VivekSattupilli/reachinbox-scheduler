import { Queue } from "bullmq";
import { redisConnection } from "../config/redis";

export const EMAIL_QUEUE_NAME = "email-send-queue";

export const emailQueue = new Queue(EMAIL_QUEUE_NAME, {
  connection: redisConnection,
  defaultJobOptions: {
    // Jobs that fail transiently (SMTP hiccup) get retried with backoff
    // instead of being dropped.
    attempts: 3,
    backoff: { type: "exponential", delay: 5000 },
    // Keep a bounded history so Redis doesn't grow unbounded; the DB is
    // the durable source of truth for sent/failed history anyway.
    removeOnComplete: { age: 3600, count: 1000 },
    removeOnFail: { age: 24 * 3600 },
  },
});

export interface EmailJobPayload {
  emailJobId: string; // our EmailJob.id (Postgres row) - NOT the BullMQ job id
  campaignId: string;
  recipient: string;
  subject: string;
  body: string;
  senderEmail: string;
}
