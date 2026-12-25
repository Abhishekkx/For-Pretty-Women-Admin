import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'

/* one line of feedback at a time */
let note = { text: '', bad: false, n: 0 }
const heard = new Set<() => void>()
export function say(text: string, bad = false) { note = { text, bad, n: note.n + 1 }; heard.forEach((f) => f()) }
export function Toast() {
  const t = useSyncExternalStore((f) => (heard.add(f), () => heard.delete(f)), () => note), [on, setOn] = useState(false)
  useEffect(() => { if (!t.n) return; setOn(true); const k = setTimeout(() => setOn(false), t.bad ? 5000 : 3200); return () => clearTimeout(k) }, [t])
  return <div className={`toast ${on ? 'on' : ''} ${t.bad ? 'bad' : ''}`} role="status" aria-live="polite">{on && t.text}</div>
}
export const explain = (e: unknown) => {
  const code = (e as { code?: string }).code ?? '', m = (e as Error).message
  if (/permission-denied|unauthorized/.test(code)) return 'Firebase refused this. Run npm run deploy:rules, then sign in again.'
  if (/unavailable|network|retry-limit/.test(code)) return 'No connection to Firebase. Your changes are still on this page, so try again in a moment.'
  if (/bucket|storage\/unknown|project-not-found/.test(code)) return 'Photo storage isn’t set up. Open Storage in the Firebase console and press Get started.'
  return m || 'Something went wrong. Try again.'
}

/* yes or no question */
interface Q { title: string; body: string; yes: string; no: string; done: (v: boolean) => void }
let open: (q: Q) => void = () => {}
export const ask = (title: string, body: string, yes: string, no = 'Go back') => new Promise<boolean>((done) => open({ title, body, yes, no, done }))
export function Ask() {
  const [q, setQ] = useState<Q | null>(null), ref = useRef<HTMLDialogElement>(null)
  open = setQ
  useEffect(() => { if (q) ref.current!.showModal() }, [q])
  const end = (v: boolean) => { q?.done(v); setQ(null); ref.current!.close() }
  return <dialog ref={ref} className="ask" aria-labelledby="ask-h" onCancel={(e) => { e.preventDefault(); end(false) }}>
    {q && <><h2 id="ask-h">{q.title}</h2><p>{q.body}</p><div className="row"><button className="btn" onClick={() => end(true)}>{q.yes}</button><button className="btn plain" onClick={() => end(false)}>{q.no}</button></div></>}
  </dialog>
}

/* pages live in the hash, and an unsaved form can hold you on its page */
export const guard = { dirty: false }
let here = location.hash || '#/', back = false
const moved = new Set<() => void>()
const settle = () => { here = location.hash || '#/'; guard.dirty = false; moved.forEach((f) => f()); scrollTo(0, 0) }
const leave = () => ask('Leave without saving?', 'The changes on this page will be lost.', 'Leave without saving', 'Keep editing')
addEventListener('hashchange', async () => {
  if (back) { back = false; return }
  if (location.hash === here) return
  if (!guard.dirty) return settle()
  const want = location.hash
  back = true; location.hash = here
  if (await leave()) { guard.dirty = false; location.hash = want }
})
addEventListener('beforeunload', (e) => { if (guard.dirty) e.preventDefault() })
export const nav = (to: string) => { if (location.hash === to) return; location.hash = to }
export const useHash = () => useSyncExternalStore((f) => (moved.add(f), () => moved.delete(f)), () => here)

export const copy = async (text: string, ok: string) => { try { await navigator.clipboard.writeText(text); say(ok) } catch { say('Your browser blocked copying. Allow clipboard access and try again.', true) } }

export const Field = ({ label, hint, error, id, children }: { label: string; hint?: string; error?: string; id: string; children: ReactNode }) => (
  <div className={`field ${error ? 'wrong' : ''}`}><label htmlFor={id}>{label}</label>{children}<p id={id + '-m'} className="msg">{error || hint}</p></div>
)
