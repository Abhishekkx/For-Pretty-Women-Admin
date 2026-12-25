import { useState } from 'react'
import { siteUrl, type Backend } from '../data/backend'
import { problems, rupees, type Product } from '../data/product'
import { download, toCsv } from '../lib/csv'
import { copy, explain, nav, say } from '../lib/ui'

export const reply = (p: Product) => `Here you go! ${p.name}, code ${p.code}: ${siteUrl ? `${siteUrl}/p/${p.code}` : p.link}`
const VIEWS = { all: 'All', live: 'Live', draft: 'Drafts', hidden: 'Hidden' } as const
type View = keyof typeof VIEWS

export function List({ api, list }: { api: Backend; list: Product[] }) {
  const [q, setQ] = useState(''), [view, setView] = useState<View>('all'), [busy, setBusy] = useState('')
  const has = q.trim().toLowerCase()
  const shown = list.filter((p) => (view === 'all' || p.status === view) && (!has || `${p.code} ${p.name} ${p.store} ${p.category}`.toLowerCase().includes(has)))
  const put = async (p: Product, change: Partial<Product>, done: string) => {
    setBusy(p.code)
    try { await api.save({ ...p, ...change }, false); say(done) } catch (e) { say(explain(e), true) } finally { setBusy('') }
  }
  const flip = (p: Product) => {
    if (p.status === 'live') return put(p, { status: 'hidden' }, `${p.name} is hidden from the website`)
    const wrong = Object.values(problems(p, !!p.thumb))
    if (wrong.length) { say(`Not ready yet. ${wrong[0]}`, true); return nav(`#/edit/${p.code}`) }
    return put(p, { status: 'live' }, `${p.name} is live`)
  }
  return (
    <>
      <div className="head"><h1>Products</h1><a className="btn" href="#/new">Add a product</a></div>
      <div className="tools">
        <input type="search" aria-label="Search products" placeholder="Search by code, name or store" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="views" role="group" aria-label="Show">
          {(Object.keys(VIEWS) as View[]).map((v) => <button key={v} aria-pressed={view === v} onClick={() => setView(v)}>{VIEWS[v]} <span>{v === 'all' ? list.length : list.filter((p) => p.status === v).length}</span></button>)}
        </div>
        {list.length > 0 && <button className="link" onClick={() => download('products.csv', toCsv(list))}>Download as a spreadsheet</button>}
      </div>
      {!list.length ? <div className="none"><h2>Nothing on the rail yet</h2><p>Add your first product with its photo and affiliate link, or bring in a whole spreadsheet.</p><div className="row"><a className="btn" href="#/new">Add a product</a><a className="btn plain" href="#/import">Import a spreadsheet</a></div></div>
        : !shown.length ? <div className="none"><h2>No match</h2><p>Try another word, or look in All.</p><button className="btn plain" onClick={() => { setQ(''); setView('all') }}>Show all products</button></div>
        : <ul className="rows">{shown.map((p) => (
          <li key={p.code} className={busy === p.code ? 'busy' : ''}>
            <a className="pic" href={`#/edit/${p.code}`} tabIndex={-1} aria-hidden><span className={`g-${p.ground}`}>{p.thumb && <img className={p.fit} src={p.thumb} alt="" loading="lazy" />}</span></a>
            <span className="code">{p.code}</span>
            <div className="what"><a href={`#/edit/${p.code}`}>{p.name || 'No name yet'}</a><p>{[p.price ? rupees(p.price) : 'No price', p.store || 'no store', p.category].join(', ')}</p>{!p.link && <p className="lack">No affiliate link</p>}</div>
            <div className="acts">
              <button className="link" disabled={p.status !== 'live'} title={p.status === 'live' ? undefined : 'Only live products have a page to send'} onClick={() => copy(reply(p), 'Reply copied. Paste it in the chat.')}>Copy reply</button>
              <button className="link" disabled={list[0] === p || !!busy} onClick={() => put(p, { order: Math.max(Date.now(), list[0].order + 1) }, `${p.name} now comes first`)}>Move to top</button>
              <button className="switch" role="switch" aria-checked={p.status === 'live'} disabled={!!busy} onClick={() => void flip(p)}><i /><span className="sr">{p.name} on the website: </span>{p.status === 'live' ? 'Live' : p.status === 'draft' ? 'Draft' : 'Hidden'}</button>
            </div>
          </li>))}</ul>}
    </>
  )
}
