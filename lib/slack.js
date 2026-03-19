const SLACK_API = "https://slack.com/api"

async function slackFetch(endpoint, params = {}) {
  const url = new URL(`${SLACK_API}/${endpoint}`)
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v))
  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${process.env.SLACK_BOT_TOKEN}` }
  })
  return res.json()
}

export async function fetchSlackMessages() {
  const channelId = process.env.SLACK_CHANNEL_ID
  if (!channelId) return []

  // Get messages from last 24h
  const oldest = Math.floor((Date.now() - 86400000) / 1000).toString()
  const history = await slackFetch("conversations.history", {
    channel: channelId,
    oldest,
    limit: 20
  })

  if (!history.ok || !history.messages?.length) return []

  // Fetch user names
  const userCache = {}
  async function getUser(uid) {
    if (!uid) return "Unknown"
    if (userCache[uid]) return userCache[uid]
    const info = await slackFetch("users.info", { user: uid })
    const name = info.user?.real_name || info.user?.name || uid
    userCache[uid] = name
    return name
  }

  // Filter messages that look like they need attention (questions, mentions)
  const relevant = history.messages
    .filter(m => m.text && !m.bot_id && (m.text.includes("?") || m.text.includes("@") || m.text.includes("please") || m.text.includes("can you")))
    .slice(0, 5)

  return Promise.all(relevant.map(async (m) => ({
    ts: m.ts,
    threadTs: m.thread_ts || m.ts,
    channel: channelId,
    user: await getUser(m.user),
    text: m.text,
    replyCount: m.reply_count || 0
  })))
}

export async function postSlackReply({ channel, threadTs, text }) {
  const res = await fetch(`${SLACK_API}/chat.postMessage`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.SLACK_BOT_TOKEN}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ channel, thread_ts: threadTs, text })
  })
  const data = await res.json()
  if (!data.ok) throw new Error(data.error)
  return data
}
