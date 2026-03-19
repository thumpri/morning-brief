import { getServerSession } from "next-auth"
import { authOptions } from "../../auth/[...nextauth]/route"
import { rescheduleEvent } from "../../../../../lib/calendar"

export async function POST(req) {
  const session = await getServerSession(authOptions)
  if (!session?.accessToken) {
    return Response.json({ error: "Not authenticated" }, { status: 401 })
  }

  try {
    const { eventId, newStartTime, newEndTime } = await req.json()

    if (!eventId || !newStartTime || !newEndTime) {
      return Response.json(
        { error: "eventId, newStartTime, and newEndTime are required" },
        { status: 400 }
      )
    }

    const result = await rescheduleEvent(
      session.accessToken,
      eventId,
      newStartTime,
      newEndTime
    )
    return Response.json(result)
  } catch (error) {
    console.error("Error rescheduling event:", error)
    return Response.json(
      { error: "Failed to reschedule event", details: error.message },
      { status: 500 }
    )
  }
}
