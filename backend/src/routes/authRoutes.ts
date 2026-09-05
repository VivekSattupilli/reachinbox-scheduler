import { Router } from "express";
import jwt from "jsonwebtoken";
import passport from "../config/passport";
import { requireAuth, AuthedRequest } from "../middleware/auth";
import { prisma } from "../db/prisma";
import { exchangeSlackOAuthCode } from "../services/slackService";

const router = Router();
const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:3000";

// --- Google OAuth ---

router.get(
  "/google",
  passport.authenticate("google", { scope: ["profile", "email"], session: false })
);

router.get(
  "/google/callback",
  passport.authenticate("google", { session: false, failureRedirect: `${FRONTEND_URL}/login?error=1` }),
  (req, res) => {
    const user = req.user as { id: string };
    const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET || "", {
      expiresIn: "7d",
    });

    res.cookie("token", token, {
      httpOnly: true,
      sameSite: "lax",
      maxAge: 7 * 24 * 3600 * 1000,
    });

    res.redirect(`${FRONTEND_URL}/dashboard`);
  }
);

router.post("/logout", (_req, res) => {
  res.clearCookie("token");
  res.json({ ok: true });
});

router.get("/me", requireAuth, async (req: AuthedRequest, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.userId },
    include: { slackIntegration: true },
  });
  if (!user) return res.status(404).json({ error: "User not found" });

  res.json({
    id: user.id,
    name: user.name,
    email: user.email,
    avatarUrl: user.avatarUrl,
    slackConnected: !!user.slackIntegration,
  });
});

// --- Slack OAuth ---
// "Connect Slack" button in the dashboard links to GET /auth/slack, which
// redirects to Slack's real authorize screen.
router.get("/slack", requireAuth, (req: AuthedRequest, res) => {
  const params = new URLSearchParams({
    client_id: process.env.SLACK_CLIENT_ID || "",
    scope: "incoming-webhook,chat:write",
    redirect_uri: process.env.SLACK_REDIRECT_URI || "",
    state: req.userId || "",
  });
  res.redirect(`https://slack.com/oauth/v2/authorize?${params.toString()}`);
});

router.get("/slack/callback", async (req, res) => {
  const { code, state } = req.query as { code?: string; state?: string };
  if (!code || !state) {
    return res.redirect(`${FRONTEND_URL}/dashboard?slack=error`);
  }

  try {
    await exchangeSlackOAuthCode({ code, userId: state });
    res.redirect(`${FRONTEND_URL}/dashboard?slack=connected`);
  } catch (err) {
    console.error("Slack OAuth callback failed:", err);
    res.redirect(`${FRONTEND_URL}/dashboard?slack=error`);
  }
});

export default router;
