import { getServerSession } from "next-auth"
import { authOptions } from "../auth/[...nextauth]/route"
import { sendReply } from "../../../../lib/gmail"

export async function POST(req) {
  const session = await getServerSession(authOptions)
  if (!session?.accessToken) return Response.json({ error: "Not authenticated" }, { status: 401 })

  const { threadId, to, subject, body } = await req.json()

  try {
    await sendReply(session.accessToken, { threadId, to, subject, body })
    return Response.json({ success: true })
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 })
  }
}
