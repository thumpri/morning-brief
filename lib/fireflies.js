const FIREFLIES_API = "https://api.fireflies.ai/graphql"

export async function fetchFirefliesTranscripts() {
  const apiKey = process.env.FIREFLIES_API_KEY
  if (!apiKey) return []

  const query = `
    query {
      transcripts(limit: 3) {
        id
        title
        date
        duration
        summary {
          action_items
          overview
          shorthand_bullet
        }
        sentences {
          text
          speaker_name
        }
      }
    }
  `

  const res = await fetch(FIREFLIES_API, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({ query })
  })

  const data = await res.json()
  const transcripts = data.data?.transcripts || []

  return transcripts.map(t => ({
    id: t.id,
    title: t.title,
    date: t.date,
    duration: t.duration,
    overview: t.summary?.overview || "",
    actionItems: t.summary?.action_items || [],
    bullets: t.summary?.shorthand_bullet || []
  }))
}
