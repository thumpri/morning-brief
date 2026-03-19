import { google } from "googleapis"

export async function fetchCalendarEvents(accessToken) {
  const auth = new google.auth.OAuth2()
  auth.setCredentials({ access_token: accessToken })
  const calendar = google.calendar({ version: "v3", auth })

  const now = new Date()
  const startOfDay = new Date(now)
  startOfDay.setHours(0, 0, 0, 0)
  const endOfDay = new Date(now)
  endOfDay.setHours(23, 59, 59, 999)

  const res = await calendar.events.list({
    calendarId: "primary",
    timeMin: startOfDay.toISOString(),
    timeMax: endOfDay.toISOString(),
    singleEvents: true,
    orderBy: "startTime"
  })

  const events = (res.data.items || []).map(e => ({
    id: e.id,
    title: e.summary || "Untitled",
    start: e.start?.dateTime || e.start?.date,
    end: e.end?.dateTime || e.end?.date,
    attendees: (e.attendees || []).map(a => a.displayName || a.email).join(", "),
    videoLink: e.hangoutLink || e.location || "",
    description: e.description || ""
  }))

  // Detect conflicts
  const conflicts = []
  for (let i = 0; i < events.length; i++) {
    for (let j = i + 1; j < events.length; j++) {
      const aEnd = new Date(events[i].end)
      const bStart = new Date(events[j].start)
      if (bStart < aEnd) {
        conflicts.push(`"${events[i].title}" overlaps with "${events[j].title}"`)
        events[i].conflict = true
        events[j].conflict = true
      }
    }
  }

  return { events, conflictNotes: conflicts }
}
