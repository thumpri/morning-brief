# Morning Brief — EA Dashboard

A daily briefing app for your husband that pulls Gmail, Google Calendar, Slack, and Fireflies into one place, synthesized by Claude.

---

## Setup & Deploy

### Step 1: Clone and install

```bash
git clone <your-repo>
cd morning-brief
npm install
```

### Step 2: Fill in your .env.local

Copy the `.env.local` template and fill in all keys:

```
ANTHROPIC_API_KEY=           # from console.anthropic.com
GOOGLE_CLIENT_ID=            # from Google Cloud Console
GOOGLE_CLIENT_SECRET=        # from Google Cloud Console
NEXTAUTH_SECRET=             # any random 32-char string
NEXTAUTH_URL=http://localhost:3000   # change to Vercel URL after deploy

SLACK_BOT_TOKEN=             # from api.slack.com/apps
SLACK_CHANNEL_ID=            # channel ID starting with C

FIREFLIES_API_KEY=           # from app.fireflies.ai/integrations/api
```

### Step 3: Run locally

```bash
npm run dev
```

Open http://localhost:3000 — sign in with Google and click "Generate Today's Brief".

### Step 4: Deploy to Vercel

1. Push this folder to a GitHub repo
2. Go to vercel.com → New Project → import your repo
3. Add all env variables from .env.local in Vercel's dashboard (Settings → Environment Variables)
4. Change `NEXTAUTH_URL` to your Vercel URL (e.g. `https://morning-brief.vercel.app`)
5. Go back to Google Cloud Console → OAuth credentials → add your Vercel URL to Authorized redirect URIs
6. Deploy — Vercel auto-deploys on every git push

---

## File structure

```
src/app/
  page.js                    # Main UI
  layout.js                  # Root layout
  providers.js               # Auth provider
  api/
    auth/[...nextauth]/      # Google OAuth
    brief/route.js           # Main orchestrator — fetches all sources + calls Claude
    send-email/route.js      # Sends Gmail reply
    send-slack/route.js      # Posts Slack thread reply

lib/
  gmail.js                   # Gmail API helpers
  calendar.js                # Google Calendar helpers
  slack.js                   # Slack API helpers
  fireflies.js               # Fireflies GraphQL helpers
```

---

## How it works

1. User clicks "Generate Today's Brief"
2. `/api/brief` fetches Gmail, Calendar, Slack, Fireflies in parallel
3. All data is passed to Claude (claude-opus-4-5) to synthesize
4. Claude returns: prioritized task list, meeting agenda with conflicts, email drafts, Slack reply drafts
5. User reviews, edits if needed, then approves each action
6. Send Reply → hits `/api/send-email` → fires via Gmail API
7. Post Reply → hits `/api/send-slack` → posts to Slack thread

---

## Updating the app

```bash
# Make changes locally, test with npm run dev, then:
git add .
git commit -m "update"
git push
# Vercel auto-deploys
```
