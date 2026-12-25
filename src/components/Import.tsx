import { useState } from 'react'
import type { Backend } from '../data/backend'
import { rupees, type Product } from '../data/product'
import { COLUMNS, download, toProducts } from '../lib/csv'
import { explain, nav, say } from '../lib/ui'

const SAMPLE = `${COLUMNS.join(',')}\n,Cherry slip dress,1299,Dresses,Date night; Vacation,Myntra,https://www.myntra.com/your-link,A bias slip with a soft cowl neck.\n`
export function Import({ api, list }: { api: Backend; list: Product[] }) {
  const [text, setText] = useState(''), [at, setAt] = useState(-1)
  const rows = text.trim() ? toProducts(text, list) : [], good = rows.flatMap((r) => r.product ?? []), bad = rows.filter((r) => r.error)
  const run = async () => {
    let n = 0
    try {
      for (const p of good) { setAt(n); await api.save(p, true); n++ }
      say(`${n} drafts added. Give each one a photo to publish it.`)
      nav('#/')
    } catch (e) { say(`${n} of ${good.length} added, then it stopped. ${explain(e)}`, true); setAt(-1) }
  }
  return (
    <div className="import">
      <div className="head"><h1>Import a spreadsheet</h1></div>
      <p className="lead">Paste rows from Google Sheets or Excel, or choose a CSV file. Products arrive as drafts, so nothing reaches the website until you add a photo and publish. Leave the code empty to get the next free number.</p>
      <div className="row"><label className="btn plain">Choose a CSV file<input className="sr" type="file" accept=".csv,text/csv,text/plain" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setText(await f.text()); e.target.value = '' }} /></label><button className="link" onClick={() => download('products-template.csv', SAMPLE)}>Download a template</button></div>
      <div className="field"><label htmlFor="paste">Rows</label><textarea id="paste" rows={8} spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} placeholder={COLUMNS.join(', ')} /></div>
      {bad.length > 0 && <div className="errs" role="alert"><h2>{bad.length === 1 ? 'One row needs fixing' : `${bad.length} rows need fixing`}</h2><ul>{bad.map((r) => <li key={r.line}>Row {r.line}: {r.error}.</li>)}</ul>{good.length > 0 && <p>You can still add the other {good.length}. These will be skipped.</p>}</div>}
      {good.length > 0 && <><div className="scroll"><table><thead><tr><th>Code</th><th>Name</th><th>Price</th><th>Type</th><th>Store</th><th>Link</th></tr></thead><tbody>{good.map((p) => <tr key={p.code}><td>{p.code}</td><td>{p.name}</td><td>{p.price ? rupees(p.price) : ''}</td><td>{p.category}</td><td>{p.store}</td><td>{p.link ? 'Yes' : 'Missing'}</td></tr>)}</tbody></table></div>
        <button className="btn" disabled={at >= 0} onClick={() => void run()}>{at >= 0 ? `Adding ${at + 1} of ${good.length}` : `Add ${good.length} ${good.length === 1 ? 'draft' : 'drafts'}`}</button></>}
    </div>
  )
}
