"use client"
import { useSession, signIn, signOut } from "next-auth/react"
import { useState } from "react"

const COLORS = ["#c4622d","#2d6bc4","#2d9c5a","#9c2d8a","#2d8a9c"]
function avatarColor(name="") { let h=0; for(const c of name) h=(h*31+c.charCodeAt(0))%COLORS.length; return COLORS[h] }
function initials(name="") { return name.split(" ").map(w=>w[0]).join("").toUpperCase().slice(0,2) }
function fmtTime(iso) { try { return new Date(iso).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}) } catch { return iso } }

export default function Home() {
  const { data: session, status } = useSession()
  const [loading, setLoading] = useState(false)
  const [brief, setBrief] = useState(null)
  const [sources, setSources] = useState(null)
  const [loadStep, setLoadStep] = useState(0)
  const [checked, setChecked] = useState({})
  const [drafts, setDrafts] = useState({})
  const [slackDrafts, setSlackDrafts] = useState({})
  const [sent, setSent] = useState({})
  const [expanded, setExpanded] = useState({})
  const [rescheduleMode, setRescheduleMode] = useState({})

  const steps = ["Fetching Gmail…","Fetching Calendar…","Fetching Slack…","Fetching Fireflies…","Claude is synthesizing your brief…"]

  async function generateBrief() {
    setLoading(true); setBrief(null); setLoadStep(0)
    for (let i = 0; i < steps.length; i++) {
      setLoadStep(i)
      await new Promise(r => setTimeout(r, i === steps.length-1 ? 400 : 800))
    }
    try {
      const res = await fetch("/api/brief")
      const data = await res.json()
      if (data.brief) {
        setBrief(data.brief)
        setSources(data.sources)
        // Init drafts
        const ed = {}; data.brief.emails?.forEach((e,i) => ed[i] = e.draft || "")
        const sd = {}; data.brief.slackMessages?.forEach((m,i) => sd[i] = m.draft || "")
        setDrafts(ed); setSlackDrafts(sd); setSent({})
      }
    } catch(e) { alert("Error generating brief. Check console.") }
    setLoading(false)
  }

  async function sendEmail(i, email) {
    setSent(s => ({...s, [`email-${i}`]: "sending"}))
    try {
      const res = await fetch("/api/send-email", {
        method: "POST",
        headers: {"Content-Type":"application/json"},
        body: JSON.stringify({ threadId: email.threadId, to: email.email, subject: email.subject, body: drafts[i] })
      })
      const d = await res.json()
      setSent(s => ({...s, [`email-${i}`]: d.success ? "sent" : "error"}))
    } catch { setSent(s => ({...s, [`email-${i}`]: "error"})) }
  }

  async function sendSlack(i, msg) {
    setSent(s => ({...s, [`slack-${i}`]: "sending"}))
    try {
      const res = await fetch("/api/send-slack", {
        method: "POST",
        headers: {"Content-Type":"application/json"},
        body: JSON.stringify({ channel: msg.channel, threadTs: msg.threadTs, text: slackDrafts[i] })
      })
      const d = await res.json()
      setSent(s => ({...s, [`slack-${i}`]: d.success ? "sent" : "error"}))
    } catch { setSent(s => ({...s, [`slack-${i}`]: "error"})) }
  }

  async function cancelMeeting(i, eventId) {
    if (!confirm("Cancel this meeting and notify attendees?")) return
    setSent(s => ({...s, [`cancel-${i}`]: "cancelling"}))
    try {
      const res = await fetch("/api/calendar/cancel", {
        method: "POST",
        headers: {"Content-Type":"application/json"},
        body: JSON.stringify({ eventId, sendUpdates: true })
      })
      const d = await res.json()
      setSent(s => ({...s, [`cancel-${i}`]: d.success ? "done" : "error"}))
    } catch { setSent(s => ({...s, [`cancel-${i}`]: "error"})) }
  }

  async function rescheduleMeeting(i, eventId, newStart, newEnd) {
    setSent(s => ({...s, [`reschedule-${i}`]: "rescheduling"}))
    try {
      const res = await fetch("/api/calendar/reschedule", {
        method: "POST",
        headers: {"Content-Type":"application/json"},
        body: JSON.stringify({ eventId, newStartTime: newStart, newEndTime: newEnd })
      })
      const d = await res.json()
      setSent(s => ({...s, [`reschedule-${i}`]: d.success ? "done" : "error"}))
      setRescheduleMode(r => ({...r, [i]: false}))
    } catch { setSent(s => ({...s, [`reschedule-${i}`]: "error"})) }
  }

  if (status === "loading") return <div style={styles.center}><p style={{color:"#888",fontFamily:"monospace"}}>Loading…</p></div>

  if (!session) return (
    <div style={styles.center}>
      <div style={styles.loginCard}>
        <div style={styles.loginTitle}>Morning Brief</div>
        <div style={styles.loginSub}>Your personal EA, powered by Claude</div>
        <button style={styles.googleBtn} onClick={() => signIn("google")}>
          <svg width="18" height="18" viewBox="0 0 18 18"><path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.875 2.684-6.615z"/><path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z"/><path fill="#FBBC05" d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z"/><path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 6.29C4.672 4.163 6.656 3.58 9 3.58z"/></svg>
          Sign in with Google
        </button>
        <p style={styles.loginNote}>Connects Gmail + Calendar. Slack & Fireflies use server-side API keys.</p>
      </div>
    </div>
  )

  return (
    <div style={styles.page}>
      {/* Header */}
      <div style={styles.header}>
        <div>
          <div style={styles.headerTitle}>Morning Brief</div>
          <div style={styles.headerDate}>{new Date().toLocaleDateString("en-US",{weekday:"long",year:"numeric",month:"long",day:"numeric"})}</div>
        </div>
        <div style={{display:"flex",gap:10,alignItems:"center"}}>
          {brief && <span style={styles.userPill}>{session.user?.name?.split(" ")[0]}</span>}
          <button style={styles.primaryBtn} disabled={loading} onClick={generateBrief}>
            {loading ? "Generating…" : brief ? "Refresh Brief" : "Generate Today's Brief"}
          </button>
          <button style={styles.ghostBtn} onClick={() => signOut()}>Sign out</button>
        </div>
      </div>

      {/* Loading */}
      {loading && (
        <div style={styles.loadingWrap}>
          {steps.map((s,i) => (
            <div key={i} style={{...styles.loadStep, opacity: i <= loadStep ? 1 : 0.25}}>
              <span style={{...styles.stepDot, background: i < loadStep ? "#2d9c5a" : i === loadStep ? "#c4622d" : "#ccc"}}/>
              {s}
            </div>
          ))}
        </div>
      )}

      {/* Empty state */}
      {!loading && !brief && (
        <div style={styles.emptyState}>
          <div style={{fontSize:40,marginBottom:12}}>☕</div>
          <div style={styles.emptyTitle}>Ready when you are</div>
          <div style={styles.emptySub}>Hit "Generate Today's Brief" to pull your emails, calendar, Slack and Fireflies into one place.</div>
        </div>
      )}

      {/* Brief */}
      {brief && !loading && (
        <div style={styles.main}>

          {/* Source pills */}
          <div style={styles.sourcesBar}>
            {[["Gmail","live",sources?.emails],["Calendar","live",sources?.events],["Slack","live",sources?.slack],["Fireflies","live",sources?.fireflies]].map(([label,status,count]) => (
              <div key={label} style={styles.sourcePill}>
                <span style={{...styles.pillDot, background: status==="live" ? "#2d9c5a" : "#e2a800"}}/>
                {label} {count != null ? `(${count})` : ""}
              </div>
            ))}
          </div>

          {/* Tasks */}
          {brief.tasks?.length > 0 && (
            <Section title="Tasks for today" count={brief.tasks.length}>
              {brief.tasks.map((t,i) => (
                <div key={i} style={styles.taskItem}>
                  <div style={{...styles.taskCheck, ...(checked[i] ? styles.taskChecked : {})}} onClick={() => setChecked(c=>({...c,[i]:!c[i]}))}>
                    {checked[i] && "✓"}
                  </div>
                  <div style={{flex:1}}>
                    <div style={{...styles.taskText, textDecoration: checked[i] ? "line-through" : "none", color: checked[i] ? "#aaa" : "#1a1a18"}}>{t.text}</div>
                    <div style={styles.taskSrc}>{t.source?.toUpperCase()}</div>
                  </div>
                  <span style={{...styles.priTag, ...(t.priority==="high" ? styles.priHigh : t.priority==="low" ? styles.priLow : styles.priMed)}}>
                    {(t.priority||"med").toUpperCase()}
                  </span>
                </div>
              ))}
            </Section>
          )}

          {/* Meetings */}
          {brief.meetings?.length > 0 && (
            <Section title="Meetings" count={brief.meetings.length}>
              {brief.conflictNote && <div style={styles.conflictBanner}>⚠ {brief.conflictNote}</div>}
              {brief.meetings.map((m,i) => (
                <div key={i} style={{...styles.meetingCard, ...(m.conflict ? styles.meetingConflict : {})}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:12}}>
                    <div>
                      <div style={styles.meetingTitle}>{m.title}</div>
                      <div style={styles.meetingMeta}>{m.time}</div>
                      {m.attendees && <div style={styles.meetingMeta}>{m.attendees}</div>}
                    </div>
                    {m.conflict && <span style={styles.conflictTag}>CONFLICT</span>}
                  </div>
                  <div style={styles.actionRow}>
                    {!sent[`cancel-${i}`] && !sent[`reschedule-${i}`] && (
                      <>
                        <ActionBtn danger onClick={() => cancelMeeting(i, m.id)}>Cancel Meeting</ActionBtn>
                        <ActionBtn onClick={() => setRescheduleMode(r=>({...r,[i]:true}))}>Reschedule</ActionBtn>
                      </>
                    )}
                    {sent[`cancel-${i}`] === "cancelling" && <span style={styles.confirmMsg}>Cancelling…</span>}
                    {sent[`cancel-${i}`] === "done" && <span style={styles.confirmMsg}>✓ Meeting cancelled</span>}
                    {sent[`cancel-${i}`] === "error" && <span style={{color:"#c4622d",fontSize:12}}>Failed — try again</span>}
                    {sent[`reschedule-${i}`] === "rescheduling" && <span style={styles.confirmMsg}>Rescheduling…</span>}
                    {sent[`reschedule-${i}`] === "done" && <span style={styles.confirmMsg}>✓ Meeting rescheduled</span>}
                    {sent[`reschedule-${i}`] === "error" && <span style={{color:"#c4622d",fontSize:12}}>Failed — try again</span>}
                    {m.videoLink && <ActionBtn onClick={() => window.open(m.videoLink,"_blank")}>Join</ActionBtn>}
                  </div>
                  {rescheduleMode[i] && (
                    <div style={{marginTop:12,padding:12,background:"#f5f3ee",borderRadius:6}}>
                      <div style={styles.draftLabel}>RESCHEDULE TO:</div>
                      <div style={{display:"flex",gap:8,marginTop:8,flexWrap:"wrap"}}>
                        <input id={`start-${i}`} type="datetime-local" style={styles.timeInput} defaultValue={new Date(m.start).toISOString().slice(0,16)} />
                        <input id={`end-${i}`} type="datetime-local" style={styles.timeInput} defaultValue={new Date(m.end).toISOString().slice(0,16)} />
                      </div>
                      <div style={{...styles.actionRow,marginTop:10}}>
                        <ActionBtn primary onClick={() => {
                          const newStart = new Date(document.getElementById(`start-${i}`).value).toISOString()
                          const newEnd = new Date(document.getElementById(`end-${i}`).value).toISOString()
                          rescheduleMeeting(i, m.id, newStart, newEnd)
                        }}>Confirm Reschedule</ActionBtn>
                        <ActionBtn onClick={() => setRescheduleMode(r=>({...r,[i]:false}))}>Cancel</ActionBtn>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </Section>
          )}

          {/* Emails */}
          {brief.emails?.length > 0 && (
            <Section title="Emails needing a reply" count={brief.emails.length}>
              {brief.emails.map((e,i) => (
                <div key={i} style={styles.emailCard}>
                  <div style={styles.emailHeader} onClick={() => setExpanded(x=>({...x,[`e${i}`]:!x[`e${i}`]}))}>
                    <div style={{...styles.avatar, background: avatarColor(e.from)+"22", color: avatarColor(e.from)}}>{initials(e.from)}</div>
                    <div style={{flex:1,minWidth:0}}>
                      <div style={styles.emailFrom}>{e.from}</div>
                      <div style={styles.emailSubject}>{e.subject}</div>
                      <div style={styles.emailPreview}>{e.summary}</div>
                    </div>
                    <span style={{fontSize:11,color:"#999",flexShrink:0}}>{expanded[`e${i}`] ? "▼" : "▶"}</span>
                  </div>
                  {expanded[`e${i}`] && (
                    <div style={styles.emailBody}>
                      <div style={styles.emailOriginal}>{e.body}</div>
                      <div style={styles.draftLabel}>DRAFT REPLY — edit before sending</div>
                      <textarea style={styles.draftArea} value={drafts[i]||""} onChange={ev => setDrafts(d=>({...d,[i]:ev.target.value}))} rows={5}/>
                      <div style={styles.actionRow}>
                        {sent[`email-${i}`] === "sent"
                          ? <span style={styles.confirmMsg}>✓ Sent</span>
                          : sent[`email-${i}`] === "sending"
                          ? <span style={styles.confirmMsg}>Sending…</span>
                          : <ActionBtn primary onClick={() => sendEmail(i,e)}>Send Reply</ActionBtn>
                        }
                        <ActionBtn onClick={() => setSent(s=>({...s,[`discard-email-${i}`]:"done"}))} danger>Discard</ActionBtn>
                        {sent[`email-${i}`] === "error" && <span style={{color:"#c4622d",fontSize:12}}>Failed — try again</span>}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </Section>
          )}

          {/* Slack */}
          {brief.slackMessages?.length > 0 && (
            <Section title="Slack messages needing attention" count={brief.slackMessages.length}>
              {brief.slackMessages.map((m,i) => (
                <div key={i} style={styles.emailCard}>
                  <div style={styles.emailHeader} onClick={() => setExpanded(x=>({...x,[`s${i}`]:!x[`s${i}`]}))}>
                    <div style={{...styles.avatar, background: avatarColor(m.user)+"22", color: avatarColor(m.user)}}>{initials(m.user)}</div>
                    <div style={{flex:1,minWidth:0}}>
                      <div style={styles.emailFrom}>{m.user}</div>
                      <div style={styles.emailPreview}>{m.summary}</div>
                    </div>
                    <span style={{fontSize:11,color:"#999",flexShrink:0}}>{expanded[`s${i}`] ? "▼" : "▶"}</span>
                  </div>
                  {expanded[`s${i}`] && (
                    <div style={styles.emailBody}>
                      <div style={styles.emailOriginal}>{m.text}</div>
                      <div style={styles.draftLabel}>DRAFT REPLY IN THREAD</div>
                      <textarea style={styles.draftArea} value={slackDrafts[i]||""} onChange={ev => setSlackDrafts(d=>({...d,[i]:ev.target.value}))} rows={3}/>
                      <div style={styles.actionRow}>
                        {sent[`slack-${i}`] === "sent"
                          ? <span style={styles.confirmMsg}>✓ Posted to thread</span>
                          : sent[`slack-${i}`] === "sending"
                          ? <span style={styles.confirmMsg}>Posting…</span>
                          : <ActionBtn primary onClick={() => sendSlack(i,m)}>Post Reply</ActionBtn>
                        }
                        {sent[`slack-${i}`] === "error" && <span style={{color:"#c4622d",fontSize:12}}>Failed — try again</span>}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </Section>
          )}

        </div>
      )}
    </div>
  )
}

function Section({ title, count, children }) {
  return (
    <div style={styles.section}>
      <div style={styles.sectionHeader}>
        <div style={styles.sectionTitle}>{title}</div>
        <div style={styles.sectionCount}>{count} items</div>
      </div>
      {children}
    </div>
  )
}

function ActionBtn({ children, onClick, primary, danger }) {
  return (
    <button
      onClick={onClick}
      style={{
        ...styles.btnSm,
        ...(primary ? styles.btnPrimary : {}),
        ...(danger ? styles.btnDanger : {})
      }}
    >{children}</button>
  )
}

const styles = {
  page: { minHeight:"100vh", background:"#f5f3ee", fontFamily:"'DM Sans', system-ui, sans-serif" },
  center: { minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", background:"#f5f3ee" },
  header: { display:"flex", alignItems:"center", justifyContent:"space-between", padding:"18px 28px", borderBottom:"1px solid rgba(0,0,0,0.1)", background:"#f5f3ee", position:"sticky", top:0, zIndex:10 },
  headerTitle: { fontFamily:"'DM Serif Display', Georgia, serif", fontSize:22, color:"#1a1a18", letterSpacing:"-0.3px" },
  headerDate: { fontSize:12, color:"#888", fontFamily:"monospace", marginTop:2 },
  primaryBtn: { background:"#1a1a18", color:"#f5f3ee", border:"none", borderRadius:6, padding:"9px 16px", fontSize:13, fontWeight:500, cursor:"pointer", fontFamily:"inherit" },
  ghostBtn: { background:"transparent", color:"#888", border:"1px solid rgba(0,0,0,0.15)", borderRadius:6, padding:"8px 14px", fontSize:13, cursor:"pointer", fontFamily:"inherit" },
  userPill: { fontSize:13, color:"#555", fontFamily:"monospace" },
  loadingWrap: { padding:"48px 28px", display:"flex", flexDirection:"column", gap:12 },
  loadStep: { display:"flex", alignItems:"center", gap:10, fontSize:13, color:"#555", fontFamily:"monospace", transition:"opacity 0.3s" },
  stepDot: { width:8, height:8, borderRadius:"50%", flexShrink:0 },
  emptyState: { padding:"80px 28px", textAlign:"center", display:"flex", flexDirection:"column", alignItems:"center" },
  emptyTitle: { fontFamily:"'DM Serif Display', Georgia, serif", fontSize:20, color:"#555", marginBottom:8 },
  emptySub: { fontSize:13, color:"#888", maxWidth:300, lineHeight:1.6 },
  main: { padding:"24px 28px", maxWidth:860 },
  sourcesBar: { display:"flex", gap:8, marginBottom:24, flexWrap:"wrap" },
  sourcePill: { display:"flex", alignItems:"center", gap:6, fontSize:11, fontFamily:"monospace", padding:"4px 10px", borderRadius:20, border:"1px solid rgba(0,0,0,0.1)", background:"#edeae2" },
  pillDot: { width:6, height:6, borderRadius:"50%" },
  section: { marginBottom:32 },
  sectionHeader: { display:"flex", alignItems:"baseline", gap:10, borderBottom:"1px solid rgba(0,0,0,0.1)", paddingBottom:8, marginBottom:14 },
  sectionTitle: { fontFamily:"'DM Serif Display', Georgia, serif", fontSize:18, color:"#1a1a18" },
  sectionCount: { fontSize:11, fontFamily:"monospace", color:"#888", background:"#edeae2", padding:"2px 8px", borderRadius:10 },
  taskItem: { display:"flex", alignItems:"flex-start", gap:12, padding:"11px 14px", borderRadius:8, marginBottom:8, background:"#edeae2" },
  taskCheck: { width:18, height:18, borderRadius:4, border:"1.5px solid rgba(0,0,0,0.2)", background:"#f5f3ee", cursor:"pointer", flexShrink:0, marginTop:2, display:"flex", alignItems:"center", justifyContent:"center", fontSize:11, color:"#2d9c5a" },
  taskChecked: { background:"#2d9c5a", borderColor:"#2d9c5a", color:"white" },
  taskText: { fontSize:14, lineHeight:1.5 },
  taskSrc: { fontSize:11, fontFamily:"monospace", color:"#888", marginTop:3 },
  priTag: { fontSize:10, fontFamily:"monospace", fontWeight:500, padding:"2px 6px", borderRadius:4, flexShrink:0 },
  priHigh: { background:"#fce8e0", color:"#c4622d" },
  priMed: { background:"#fef3e0", color:"#b8860b" },
  priLow: { background:"#e3f5ec", color:"#2d9c5a" },
  meetingCard: { padding:14, borderRadius:8, marginBottom:10, background:"#edeae2", border:"1px solid transparent" },
  meetingConflict: { background:"#fdf1ec", borderColor:"#f0c4b4" },
  meetingTitle: { fontSize:14, fontWeight:500 },
  meetingMeta: { fontSize:12, fontFamily:"monospace", color:"#666", marginTop:3 },
  conflictTag: { fontSize:10, fontFamily:"monospace", fontWeight:500, padding:"3px 8px", borderRadius:4, background:"#fce8e0", color:"#c4622d", flexShrink:0 },
  conflictBanner: { fontSize:12, color:"#c4622d", fontFamily:"monospace", background:"#fce8e0", padding:"8px 12px", borderRadius:6, marginBottom:12 },
  emailCard: { border:"1px solid rgba(0,0,0,0.1)", borderRadius:8, marginBottom:10, background:"#fff", overflow:"hidden" },
  emailHeader: { padding:"12px 14px", cursor:"pointer", display:"flex", alignItems:"flex-start", gap:12 },
  avatar: { width:34, height:34, borderRadius:"50%", display:"flex", alignItems:"center", justifyContent:"center", fontSize:12, fontWeight:500, flexShrink:0, fontFamily:"monospace" },
  emailFrom: { fontSize:13, fontWeight:500, color:"#1a1a18" },
  emailSubject: { fontSize:13, color:"#444", marginTop:1, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" },
  emailPreview: { fontSize:12, color:"#888", marginTop:2 },
  emailBody: { padding:14, borderTop:"1px solid rgba(0,0,0,0.08)" },
  emailOriginal: { fontSize:13, color:"#555", lineHeight:1.6, marginBottom:14, padding:"10px 12px", background:"#f5f3ee", borderRadius:6, whiteSpace:"pre-wrap" },
  draftLabel: { fontSize:11, fontFamily:"monospace", color:"#888", marginBottom:6, letterSpacing:"0.5px" },
  draftArea: { width:"100%", minHeight:90, fontFamily:"inherit", fontSize:13, color:"#1a1a18", background:"#fff", border:"1px solid rgba(0,0,0,0.15)", borderRadius:6, padding:"10px 12px", resize:"vertical", lineHeight:1.6, outline:"none", boxSizing:"border-box" },
  timeInput: { fontFamily:"inherit", fontSize:13, padding:"8px 10px", border:"1px solid rgba(0,0,0,0.15)", borderRadius:6, background:"#fff", color:"#1a1a18" },
  actionRow: { display:"flex", gap:8, marginTop:10, alignItems:"center", flexWrap:"wrap" },
  btnSm: { fontSize:12, fontFamily:"inherit", padding:"6px 12px", borderRadius:5, cursor:"pointer", border:"1px solid rgba(0,0,0,0.15)", background:"#f5f3ee", color:"#333" },
  btnPrimary: { background:"#1a1a18", color:"#f5f3ee", borderColor:"#1a1a18" },
  btnDanger: { borderColor:"#f0c4b4", color:"#c4622d" },
  confirmMsg: { fontSize:12, fontFamily:"monospace", color:"#2d9c5a" },
  loginCard: { background:"#fff", borderRadius:12, border:"1px solid rgba(0,0,0,0.1)", padding:"40px 36px", textAlign:"center", width:340 },
  loginTitle: { fontFamily:"'DM Serif Display', Georgia, serif", fontSize:28, marginBottom:8, color:"#1a1a18" },
  loginSub: { fontSize:14, color:"#888", marginBottom:28, lineHeight:1.5 },
  googleBtn: { display:"flex", alignItems:"center", gap:10, background:"#fff", border:"1px solid rgba(0,0,0,0.2)", borderRadius:6, padding:"10px 20px", fontSize:14, cursor:"pointer", fontFamily:"inherit", margin:"0 auto", color:"#333" },
  loginNote: { fontSize:12, color:"#aaa", marginTop:16, lineHeight:1.5 }
}
