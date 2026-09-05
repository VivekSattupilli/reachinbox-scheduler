import axios from "axios";
import { prisma } from "../db/prisma";

/**
 * Sends a live Slack message via the user's stored incoming webhook.
 * If the user hasn't connected Slack, this is a silent no-op (per spec:
 * "no crash", and it should start working automatically the moment they
 * connect - no redeploy needed, since we always read the token fresh
 * from the DB rather than caching it at boot).
 */
export async function notifyRateLimitHit(params: {
  userId: string;
  senderEmail: string;
  limit: number;
  nextWindowStart: Date;
}): Promise<void> {
  const { userId, senderEmail, limit, nextWindowStart } = params;

  const integration = await prisma.slackIntegration.findUnique({
    where: { userId },
  });

  if (!integration) {
    // Not connected - do nothing, don't throw.
    return;
  }

  const message = {
    text:
      `:warning: *Rate limit reached* for sender \`${senderEmail}\`\n` +
      `Hit the cap of *${limit} emails/hour*. Remaining emails for this sender ` +
      `have been automatically rescheduled to start at ` +
      `*${nextWindowStart.toLocaleString()}*.`,
  };

  try {
    await axios.post(integration.webhookUrl, message, {
      headers: { "Content-Type": "application/json" },
      timeout: 5000,
    });
  } catch (err) {
    // Don't let a Slack failure affect the scheduling pipeline.
    console.error(`Failed to send Slack notification for user ${userId}:`, err);
  }
}

/**
 * Exchanges an OAuth code for a real incoming webhook + bot token and
 * stores it against the user. Called from the /auth/slack/callback route.
 */
export async function exchangeSlackOAuthCode(params: {
  code: string;
  userId: string;
}): Promise<void> {
  const { code, userId } = params;

  const response = await axios.post(
    "https://slack.com/api/oauth.v2.access",
    null,
    {
      params: {
        client_id: process.env.SLACK_CLIENT_ID,
        client_secret: process.env.SLACK_CLIENT_SECRET,
        code,
        redirect_uri: process.env.SLACK_REDIRECT_URI,
      },
    }
  );

  const data = response.data;
  if (!data.ok) {
    throw new Error(`Slack OAuth exchange failed: ${data.error}`);
  }

  const webhookUrl = data.incoming_webhook?.url;
  const teamId = data.team?.id;
  const teamName = data.team?.name;
  const accessToken = data.access_token;

  if (!webhookUrl) {
    throw new Error("Slack OAuth response missing incoming_webhook.url");
  }

  await prisma.slackIntegration.upsert({
    where: { userId },
    create: { userId, teamId, teamName, webhookUrl, accessToken },
    update: { teamId, teamName, webhookUrl, accessToken },
  });
}
