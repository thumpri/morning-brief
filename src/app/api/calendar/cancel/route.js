import { getServerSession } from "next-auth"
import { authOptions } from "../../auth/[...nextauth]/route"
import { cancelEvent } from "../../../../../lib/calendar"

export async function POST(req) {
  const session = await getServerSession(authOptions)
  if (!session?.accessToken) {
    return Response.json({ error: "Not authenticated" }, { status: 401 })
  }

  try {
    const { eventId, sendUpdates } = await req.json()

    if (!eventId) {
      return Response.json({ error: "eventId is required" }, { status: 400 })
    }

    const result = await cancelEvent(session.accessToken, eventId, sendUpdates)
    return Response.json(result)
  } catch (error) {
    console.error("Error cancelling event:", error)
    return Response.json(
      { error: "Failed to cancel event", details: error.message },
      { status: 500 }
    )
  }
}
