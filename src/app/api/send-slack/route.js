import { postSlackReply } from "../../../../lib/slack"

export async function POST(req) {
  const { channel, threadTs, text } = await req.json()

  try {
    await postSlackReply({ channel, threadTs, text })
    return Response.json({ success: true })
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 })
  }
}
