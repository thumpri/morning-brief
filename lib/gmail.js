import { google } from "googleapis"

export async function fetchEmails(accessToken) {
  const auth = new google.auth.OAuth2()
  auth.setCredentials({ access_token: accessToken })
  const gmail = google.gmail({ version: "v1", auth })

  // Get unread emails from last 2 days (yesterday + today) that need a reply
  // Excludes: promotions, social, automated emails, notifications
  const list = await gmail.users.messages.list({
    userId: "me",
    q: "is:unread newer_than:2d -category:promotions -category:social -from:noreply -from:no-reply -from:notification -subject:\"do not reply\"",
    maxResults: 10
  })

  if (!list.data.messages?.length) return []

  const emails = await Promise.all(
    list.data.messages.slice(0, 5).map(async (msg) => {
      const full = await gmail.users.messages.get({
        userId: "me",
        id: msg.id,
        format: "full"
      })
      const headers = full.data.payload.headers
      const get = (name) => headers.find(h => h.name.toLowerCase() === name.toLowerCase())?.value || ""

      // Decode body
      let body = ""
      const parts = full.data.payload.parts || [full.data.payload]
      for (const part of parts) {
        if (part.mimeType === "text/plain" && part.body?.data) {
          body = Buffer.from(part.body.data, "base64").toString("utf-8").slice(0, 800)
          break
        }
      }

      return {
        id: msg.id,
        threadId: full.data.threadId,
        from: get("From"),
        subject: get("Subject"),
        date: get("Date"),
        body: body.trim()
      }
    })
  )

  // Filter out automated/notification emails
  return emails.filter(e => {
    if (!e.body) return false

    const from = e.from.toLowerCase()
    const subject = e.subject.toLowerCase()

    // Skip automated emails
    const automatedPatterns = [
      'noreply',
      'no-reply',
      'donotreply',
      'notification@',
      'alerts@',
      'security@google',
      'new sign-in',
      'security alert',
      'verify your',
      'reset your password'
    ]

    return !automatedPatterns.some(pattern =>
      from.includes(pattern) || subject.includes(pattern)
    )
  })
}

export async function sendReply(accessToken, { threadId, to, subject, body }) {
  const auth = new google.auth.OAuth2()
  auth.setCredentials({ access_token: accessToken })
  const gmail = google.gmail({ version: "v1", auth })

  const reSubject = subject.startsWith("Re:") ? subject : `Re: ${subject}`
  const raw = [
    `To: ${to}`,
    `Subject: ${reSubject}`,
    `In-Reply-To: ${threadId}`,
    `References: ${threadId}`,
    "Content-Type: text/plain; charset=utf-8",
    "",
    body
  ].join("\n")

  const encoded = Buffer.from(raw).toString("base64url")

  await gmail.users.messages.send({
    userId: "me",
    requestBody: { raw: encoded, threadId }
  })
}
