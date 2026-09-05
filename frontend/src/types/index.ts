export type EmailStatus = "PENDING" | "SCHEDULED" | "RATE_LIMITED" | "SENT" | "FAILED";

export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string | null;
  slackConnected: boolean;
}

export interface EmailJob {
  id: string;
  campaignId: string;
  recipient: string;
  subject: string;
  body: string;
  senderEmail: string;
  scheduledFor: string;
  status: EmailStatus;
  attempts: number;
  sentAt?: string | null;
  errorMessage?: string | null;
  messageId?: string | null;
  createdAt: string;
}

export interface PaginatedEmails {
  items: EmailJob[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ScheduleCampaignPayload {
  subject: string;
  body: string;
  recipients: string[];
  startTime: string;
  delayMs: number;
  hourlyLimitOverride?: number;
}
