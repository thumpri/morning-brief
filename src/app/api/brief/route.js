import { getServerSession } from "next-auth"
import { authOptions } from "../auth/[...nextauth]/route"
import Anthropic from "@anthropic-ai/sdk"
import { fetchEmails } from "../../../../lib/gmail"
import { fetchCalendarEvents } from "../../../../lib/calendar"
import { fetchSlackMessages } from "../../../../lib/slack"
import { fetchFirefliesTranscripts } from "../../../../lib/fireflies"

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export async function GET(req) {
  const session = await getServerSession(authOptions)
  if (!session?.accessToken) {
    return Response.json({ error: "Not authenticated" }, { status: 401 })
  }

  // Fetch all sources in parallel
  const [emailsRaw, calendarRaw, slackRaw, firefliesRaw] = await Promise.allSettled([
    fetchEmails(session.accessToken),
    fetchCalendarEvents(session.accessToken),
    fetchSlackMessages(),
    fetchFirefliesTranscripts()
  ])

  const emails = emailsRaw.status === "fulfilled" ? emailsRaw.value : []
  const { events = [], conflictNotes = [] } = calendarRaw.status === "fulfilled" ? calendarRaw.value : {}
  const slackMessages = slackRaw.status === "fulfilled" ? slackRaw.value : []
  const transcripts = firefliesRaw.status === "fulfilled" ? firefliesRaw.value : []

  const today = new Date().toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })

  const prompt = `You are an executive assistant preparing a morning brief for ${today}.

## RAW DATA

### Gmail (${emails.length} emails)
${emails.map((e, i) => `[${i}] FROM: ${e.from} | SUBJECT: ${e.subject}\nBODY: ${e.body}`).join("\n\n")}

### Google Calendar (${events.length} events today)
${events.map(e => `- ${e.title} | ${new Date(e.start).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} – ${new Date(e.end).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} | Attendees: ${e.attendees || "none"} | Conflict: ${e.conflict || false}`).join("\n")}
${conflictNotes.length ? `Conflicts detected: ${conflictNotes.join("; ")}` : "No conflicts."}

### Slack messages (${slackMessages.length} messages needing attention)
${slackMessages.map((m, i) => `[${i}] FROM: ${m.user}\nMESSAGE: ${m.text}`).join("\n\n")}

### Fireflies meeting transcripts (${transcripts.length} recent meetings)
${transcripts.map(t => `MEETING: ${t.title}\nSummary: ${t.overview}\nAction items: ${t.actionItems.join(", ")}`).join("\n\n")}

## YOUR JOB
Return ONLY a valid JSON object with this exact shape. No markdown, no explanation.

{
  "tasks": [
    {
      "text": "clear actionable task description",
      "priority": "high" | "med" | "low",
      "source": "gmail" | "calendar" | "slack" | "fireflies"
    }
  ],
  "meetings": [
    {
      "id": "calendar event id from raw data",
      "title": "...",
      "time": "9:00 AM – 10:00 AM",
      "start": "ISO 8601 start time from raw data",
      "end": "ISO 8601 end time from raw data",
      "attendees": "...",
      "videoLink": "...",
      "conflict": false,
      "conflictWith": ""
    }
  ],
  "conflictNote": "plain English summary of any conflicts or empty string",
  "emails": [
    {
      "id": "gmail message id",
      "threadId": "...",
      "from": "Sender Name",
      "email": "sender@email.com",
      "subject": "...",
      "summary": "one sentence what this email is about and what action is needed",
      "body": "original email body",
      "draft": "a professional, concise reply Claude is drafting on behalf of the user. Should be ready to send with minimal edits."
    }
  ],
  "slackMessages": [
    {
      "index": 0,
      "user": "...",
      "text": "...",
      "channel": "...",
      "threadTs": "...",
      "summary": "one sentence summary",
      "draft": "a short, natural Slack reply"
    }
  ]
}`

  const message = await anthropic.messages.create({
    model: "claude-opus-4-5",
    max_tokens: 4000,
    messages: [{ role: "user", content: prompt }]
  })

  const raw = message.content[0].text
  const match = raw.match(/\{[\s\S]*\}/)

  let brief
  try {
    brief = JSON.parse(match?.[0] || "{}")
  } catch {
    return Response.json({ error: "Failed to parse brief", raw }, { status: 500 })
  }

  // Attach slack metadata back for send action
  brief.slackMessages = (brief.slackMessages || []).map((m) => {
    const orig = slackMessages[m.index] || {}
    return { ...m, channel: orig.channel, threadTs: orig.threadTs }
  })

  return Response.json({ brief, sources: { emails: emails.length, events: events.length, slack: slackMessages.length, fireflies: transcripts.length } })
}
