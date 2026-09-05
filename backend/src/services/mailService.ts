import nodemailer, { Transporter } from "nodemailer";
import { SenderAccount, getSenderByEmail } from "../config/senders";


// Cache one transporter per sender account (connection pooling), rather
// than creating a new SMTP connection per email.
const transporterCache = new Map<string, Transporter>();

function getTransporter(sender: SenderAccount): Transporter {
  const cached = transporterCache.get(sender.email);
  if (cached) return cached;


const transporter = nodemailer.createTransport({
    host: sender.host,
    port: sender.port,
    secure: false,
    auth: { user: sender.user, pass: sender.pass },
  });

  transporterCache.set(sender.email, transporter);
  return transporter;
}

export interface SendEmailResult {
  messageId: string;
  previewUrl: string | false;
}

export async function sendEmail(params: {
  senderEmail: string;
  to: string;
  subject: string;
  body: string;
}): Promise<SendEmailResult> {
  const sender = getSenderByEmail(params.senderEmail);
  if (!sender) {
    throw new Error(`Unknown sender account: ${params.senderEmail}`);
  }

 const transporter = getTransporter(sender);

const info = await transporter.sendMail({
    from: `"ReachInbox Scheduler" <${sender.email}>`,
    to: params.to,
    subject: params.subject,
    html: params.body,
  });

  return {
    messageId: info.messageId,
    previewUrl: nodemailer.getTestMessageUrl(info),
  };
}
