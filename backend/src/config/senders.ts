import dotenv from "dotenv";
dotenv.config();

export interface SenderAccount {
  email: string;
  user: string;
  pass: string;
  host: string;
  port: number;
}

// Add as many Ethereal test accounts as you want here. Each one gets its
// own independent hourly rate-limit bucket (MAX_EMAILS_PER_HOUR_PER_SENDER),
// which is how we support "multiple senders" throttling.
//
// Generate real test accounts at https://ethereal.email/create, or
// programmatically:
//   const acct = await nodemailer.createTestAccount();
export const SENDER_POOL: SenderAccount[] = [
  {
    email: process.env.ETHEREAL_SENDER_1_USER || "sender1@ethereal.email",
    user: process.env.ETHEREAL_SENDER_1_USER || "sender1@ethereal.email",
    pass: process.env.ETHEREAL_SENDER_1_PASS || "sender1pass",
    host: "smtp.ethereal.email",
    port: 587,
  },
];

let rrIndex = 0;

/** Round-robins across configured senders so load is spread evenly. */
export function pickNextSender(): SenderAccount {
  const sender = SENDER_POOL[rrIndex % SENDER_POOL.length];
  rrIndex += 1;
  return sender;
}

export function getSenderByEmail(email: string): SenderAccount | undefined {
  return SENDER_POOL.find((s) => s.email === email);
}
