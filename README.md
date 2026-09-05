# ReachInbox Scheduler — Full-Stack Email Job Scheduler

A production-grade email scheduling service + dashboard built with **Express + TypeScript + BullMQ + Redis + PostgreSQL** on the backend and **Next.js + Tailwind CSS** on the frontend.

---

## 1. Quick Start

### 1.1 Infra (Redis, Postgres, Elasticsearch)

```bash
docker-compose up -d
```

This starts Redis (`:6379`), Postgres (`:5432`), and Elasticsearch (`:9200`).

### 1.2 Backend

```bash
cd backend
cp .env.example .env      # fill in real values (see section 3)
npm install
npx prisma migrate dev --name init   # creates tables
npm run dev                # starts the API server on :4000
```

In a **second terminal**, start the worker (separate process, so it can be scaled independently of the API):

```bash
cd backend
npm run worker
```

Live queue dashboard: **http://localhost:4000/admin/queues**

### 1.3 Frontend

```bash
cd frontend
cp .env.local.example .env.local
npm install
npm run dev                # starts on :3000
```

Visit **http://localhost:3000**.

---

## 2. Architecture Overview

### 2.1 How scheduling works (no cron)

- A "Compose" submission creates one `Campaign` row and N `EmailJob` rows (one per recipient) in Postgres.
- Each `EmailJob` is enqueued as a **BullMQ delayed job** (`emailQueue.add(..., { delay })`), where `delay` is the milliseconds between now and that recipient's `scheduledFor` time.
- BullMQ stores delayed jobs in a Redis sorted set keyed by their target timestamp. Redis itself moves a job from "delayed" to "waiting" when its time arrives — there is no polling loop, no `setTimeout`, and no OS/library cron anywhere in the codebase.
- A separate **Worker** process (`src/workers/emailWorker.ts`) picks up jobs from the "waiting" state as they become due and actually sends them.

### 2.2 Persistence & restart-safety

- Redis (backing BullMQ) persists its own state to disk (AOF/RDB, configurable in `docker-compose.yml` if you want to harden it further). Delayed jobs already added to Redis survive an API-server or worker restart and fire at their original scheduled time — nothing needs to be "resumed."
- Postgres is the **source of truth** for job status (`PENDING → SCHEDULED → SENT/FAILED/RATE_LIMITED`). If the process crashes *between* writing the `EmailJob` row and calling `queue.add()` (a narrow window), the row is left in `PENDING`. On boot, `recoverUnqueuedJobs()` sweeps for any `PENDING` rows and re-enqueues them — this is the safety net that guarantees "no job is lost."
- **Idempotency**: the BullMQ job's `jobId` is set to the `EmailJob.id` primary key. BullMQ treats `queue.add()` with a `jobId` that already exists as a no-op, so the recovery sweep (or any retry) can never create a duplicate job. As a second line of defense, the worker checks `EmailJob.status === SENT` before sending and skips if already sent.

### 2.3 Rate limiting & concurrency

- **Worker concurrency**: configurable via `WORKER_CONCURRENCY` (BullMQ `Worker({ concurrency })`). This controls how many jobs a single worker process pulls in parallel.
- **Minimum delay between sends**: enforced per-sender via a Redis-backed "reservation" script (`waitForSenderThrottle`) so that even with concurrency > 1, two jobs for the *same* sender can't send within `MIN_DELAY_MS_BETWEEN_SENDS` of each other. This uses an atomic Lua script (GET+SET) rather than plain JS timing, so it's safe across multiple worker instances, not just multiple threads in one process.
- **Emails-per-hour rate limit**: implemented with a Redis Lua script (`tryConsumeSendSlot`) that atomically checks-and-increments a counter keyed by `sender + hour window`. Using Lua (rather than `INCR` then `GET` then maybe `DECR`) closes the race condition that would otherwise let two concurrent workers both slip past the limit. The limit is configurable per-sender via `MAX_EMAILS_PER_HOUR_PER_SENDER`, with an optional per-campaign override.
  - A durable audit copy of the counts is also written to Postgres (`SenderHourWindowCounter`) so counts can be inspected/recovered even if Redis were flushed — Redis remains the fast, authoritative gate.
- **When the limit is hit**: the job is **not** dropped or failed. The worker re-adds it to the queue with a new `delay` targeting the start of the next hour window, and updates its DB status to `RATE_LIMITED`. Because jobs for the same sender are re-added in the order they were processed, relative ordering is preserved in practice.
- **Slack notification**: the first job to hit the limit in a given sender+hour window (de-duplicated via a short-lived Redis lock so 1000 simultaneously-limited jobs don't send 1000 Slack messages) triggers a live `POST` to the user's stored Slack incoming webhook. If the user hasn't connected Slack, this is a silent no-op — no crash, no queued/failed notification. Because the webhook URL is always read fresh from Postgres (never cached at boot), connecting Slack later starts working immediately without a redeploy.

### 2.4 Behavior under load (1000+ emails at once)

- Scheduling 1000 emails for "now" creates 1000 delayed jobs with `delay ≈ i * delayMs` (staggered by the configured per-email delay), so they don't all land in the same instant regardless of the hourly cap.
- If the hourly cap is reached partway through, the remaining jobs in that sender's queue get pushed to the next hour window automatically (see 2.3) rather than failing — the system degrades to "slower" rather than "lossy."
- Multiple senders are round-robined at schedule time (`pickNextSender`), spreading a large batch across senders (each with its own independent hourly bucket) rather than bottlenecking on one.

### 2.5 Search (Elasticsearch)

- On every successful send, the email is indexed into Elasticsearch (`indexEmail`) with recipient/subject/body/status/timestamps.
- `GET /emails/search?q=...&status=...` does a `multi_match` query across recipient/subject/body, scoped to the authenticated user. Indexing failures are caught and logged without breaking the send pipeline — Postgres remains the durable record even if ES is temporarily down.

---

## 3. Environment Setup

### 3.1 Ethereal Email (fake SMTP)

1. Go to https://ethereal.email/create (or call `nodemailer.createTestAccount()` in a throwaway script) to generate one or more test accounts.
2. Put the credentials in `backend/.env` as `ETHEREAL_SENDER_1_USER` / `ETHEREAL_SENDER_1_PASS` (add more pairs in `src/config/senders.ts` for additional senders).
3. Sent messages don't go to a real inbox — nodemailer returns a **preview URL** (logged to the worker console) where you can view the rendered email.

### 3.2 Google OAuth

1. Create an OAuth 2.0 Client ID at https://console.cloud.google.com/apis/credentials (Web application).
2. Authorized redirect URI: `http://localhost:4000/auth/google/callback`.
3. Fill `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` in `backend/.env`.

### 3.3 Slack OAuth

1. Create a Slack app at https://api.slack.com/apps → "From scratch."
2. Under **OAuth & Permissions**, add redirect URL `http://localhost:4000/auth/slack/callback` and scopes `incoming-webhook`, `chat:write`.
3. Fill `SLACK_CLIENT_ID` / `SLACK_CLIENT_SECRET` in `backend/.env`.
4. In the dashboard, click "Connect Slack" — this hits the real Slack OAuth authorize screen and stores the returned incoming webhook URL against your user.

---

## 4. Features Implemented

### Backend
- [x] REST API to accept email scheduling requests (`POST /campaigns`)
- [x] BullMQ delayed jobs for scheduling (no cron)
- [x] Restart-safe persistence (Postgres source of truth + recovery sweep on boot)
- [x] Idempotent sends (BullMQ jobId + DB status guard)
- [x] Configurable worker concurrency
- [x] Configurable minimum delay between sends (Redis-backed, multi-instance safe)
- [x] Configurable, per-sender emails-per-hour rate limiting (atomic Lua script)
- [x] Rate-limited jobs are rescheduled into the next hour window, never dropped
- [x] Live Slack notification on rate-limit hit, via real OAuth-obtained webhook
- [x] Multiple-sender architecture with round-robin selection (additional Ethereal senders can be configured via environment variables)
- [x] Elasticsearch indexing + search endpoint
- [x] Live Bull-Board dashboard at `/admin/queues`
- [x] Google OAuth login (JWT session in httpOnly cookie)

### Frontend
- [x] Real Google OAuth login flow
- [x] Header with name/email/avatar + logout
- [x] Scheduled Emails / Sent Emails tabs
- [x] Compose modal: subject, body, CSV/text lead upload with detected-count feedback, start time, delay, hourly limit
- [x] Tables with loading and empty states
- [x] "Connect Slack" button wired to real OAuth flow
- [x] Reusable UI components (Button, Modal, Table, StatusBadge, Spinner, EmptyState)
- [x] Typed API responses and props throughout

---

## 5. Assumptions, Shortcuts & Trade-offs

- **Figma fidelity**: no Figma link was provided in the assignment doc, so the frontend follows the *written* spec (header, tabs, compose modal, tables) with an original clean design rather than pixel-matching a file I didn't have access to.
- **Session strategy**: JWT in an httpOnly cookie rather than server-side sessions, to keep the API stateless and horizontally scalable.
- **Rate-limit order preservation**: "preserve order as much as possible" is implemented by re-enqueuing rate-limited jobs in the order the worker encountered them, all targeting the same next-window timestamp. BullMQ processes same-timestamp jobs roughly FIFO, but this is a best-effort guarantee, not a strict one, under high concurrency.
- **Elasticsearch is best-effort**: if ES is down, sending/scheduling still works; only search degrades. This was a deliberate choice so a secondary concern (search) can't take down the primary pipeline (sending).
- **CSV parsing**: a simple regex-based email extractor that scans every cell/line rather than assuming a fixed column — trades strict CSV-schema validation for robustness against messy lead lists.
- **Single Postgres instance**: no read replicas / sharding — out of scope for this assignment's timeframe.
- **Slack de-dup window**: notifications are de-duplicated per sender per hour window (one Slack message per limit-hit event), not per individual rate-limited email, to avoid spamming the channel when hundreds of emails hit the cap at once.
