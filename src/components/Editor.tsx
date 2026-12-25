import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { siteUrl, TakenError, type Backend } from '../data/backend'
import { blank, CATEGORIES, GROUNDS, nextCode, OCCASIONS, problems, rupees, STORES, storeOf, type Product, type Status } from '../data/product'
import { canCut, make, open, type Made } from '../lib/photo'
import { ask, copy, explain, Field, guard, nav, say } from '../lib/ui'
import { reply } from './List'

export function Editor({ api, list, piece }: { api: Backend; list: Product[]; piece?: Product }) {
  const [p, setP] = useState<Product>(() => piece ?? blank(nextCode(list)))
  const [err, setErr] = useState<Record<string, string>>({}), [busy, setBusy] = useState('')
  const [src, setSrc] = useState<ImageBitmap>(), [made, setMade] = useState<Made>(), [cutting, setCutting] = useState(false), [over, setOver] = useState(false)
  const file = useRef<HTMLInputElement>(null), turn = useRef(0)
  const set = <K extends keyof Product>(k: K, v: Product[K]) => { guard.dirty = true; setErr((e) => ({ ...e, [k]: '' })); setP((o) => ({ ...o, [k]: v })) }

  const render = useCallback(async (img: ImageBitmap, remove: boolean) => {
    const mine = ++turn.current
    setCutting(true)
    try {
      const m = await make(img, remove)
      if (mine !== turn.current) return
      setMade(m); setErr((e) => ({ ...e, photo: '' })); guard.dirty = true
    } catch (e) { say((e as Error).message, true); if (remove && mine === turn.current) void render(img, false) }
    finally { if (mine === turn.current) setCutting(false) }
  }, [])
  const take = useCallback(async (f?: Blob | null) => {
    if (!f) return
    try { const img = await open(f); setSrc(img); await render(img, canCut(img)) } catch (e) { say((e as Error).message, true) }
  }, [render])
  useEffect(() => {
    const paste = (e: ClipboardEvent) => { const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith('image/')); if (f) { e.preventDefault(); void take(f) } }
    addEventListener('paste', paste)
    return () => removeEventListener('paste', paste)
  }, [take])
  useEffect(() => () => { if (made) URL.revokeObjectURL(made.url) }, [made])

  const image = made?.url ?? p.image, fit = made?.fit ?? p.fit
  const save = async (status: Status) => {
    const wrong: Record<string, string> = status === 'live' ? problems(p, !!image) : {}
    if (!/^\d{1,5}$/.test(p.code)) wrong.code = 'Use 1 to 5 digits.'
    else if (!piece && list.some((o) => o.code === p.code)) wrong.code = `${p.code} is already used by ${list.find((o) => o.code === p.code)!.name || 'another product'}.`
    if (!p.name.trim()) wrong.name = 'Give it a name.'
    setErr(wrong)
    const first = ['link', 'photo', 'name', 'price', 'store', 'code'].find((k) => wrong[k])
    if (first) { document.getElementById(first)?.focus(); return say(wrong[first], true) }
    setBusy(status)
    try {
      const clean = { ...p, name: p.name.trim(), note: p.note.trim(), store: p.store.trim(), link: p.link.trim(), status, ...(made && { fit: made.fit, hook: made.hook }) }
      await api.save(clean, !piece, made?.photo)
      guard.dirty = false
      say(status === 'live' ? `${clean.name} is live with code ${clean.code}` : status === 'draft' ? 'Draft saved' : 'Saved. It stays hidden from the website')
      nav('#/')
    } catch (e) { if (e instanceof TakenError) setErr({ code: e.message }); say(explain(e), true) } finally { setBusy('') }
  }
  const remove = async () => {
    if (!piece || !(await ask(`Delete ${piece.name || 'this product'}?`, `Code ${piece.code} will stop working in every video that shows it, and its photo will be deleted. This can’t be undone. To take it down for now, hide it instead.`, 'Delete it', 'Keep it'))) return
    setBusy('delete')
    try { await api.remove(piece); guard.dirty = false; say(`${piece.name || 'Product'} deleted`); nav('#/') } catch (e) { say(explain(e), true); setBusy('') }
  }
  const submit = (e: FormEvent) => { e.preventDefault(); void save('live') }
  const input = (k: string) => ({ id: k, 'aria-invalid': !!err[k], 'aria-describedby': k + '-m' })

  return (
    <form className="edit" onSubmit={submit} noValidate>
      <div className="head"><h1>{piece ? piece.name || `Product ${piece.code}` : 'Add a product'}</h1><a className="link" href="#/">Back to products</a></div>
      <div className="cols">
        <div className="fields">
          <Field id="link" label="Affiliate link" error={err.link} hint="Your own link from EarnKaro, Cuelinks or Amazon. This is the one that pays you.">
            <input {...input('link')} type="url" inputMode="url" placeholder="https://" value={p.link} autoFocus={!piece}
              onChange={(e) => { const v = e.target.value.trim(), s = storeOf(v); set('link', v); if (s && (!p.store || STORES.includes(p.store))) set('store', s) }} />
          </Field>

          <div className={`field ${err.photo ? 'wrong' : ''}`}>
            <span className="label" id="photo-l">Photo</span>
            <button type="button" id="photo" aria-labelledby="photo-l photo-t" aria-describedby="photo-m" className={`drop ${over ? 'over' : ''}`} onClick={() => file.current!.click()}
              onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); void take(e.dataTransfer.files[0]) }}>
              {image && <img src={image} alt="" />}
              <span id="photo-t">{cutting ? 'Preparing the photo' : image ? 'Choose a different photo' : 'Drop a photo here, paste it, or tap to choose'}</span>
            </button>
            <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { void take(e.target.files?.[0]); e.target.value = '' }} />
            {src && <label className="tick"><input type="checkbox" checked={fit === 'cutout'} disabled={cutting} onChange={(e) => void render(src, e.target.checked)} />Remove the plain background</label>}
            <p id="photo-m" className="msg">{err.photo || (src ? 'Works best on white or pale backgrounds. Turn it off for photos of someone wearing the piece.' : 'Use photos you’re allowed to use, such as the ones your affiliate program provides.')}</p>
          </div>

          <Field id="name" label="Name" error={err.name}><input {...input('name')} value={p.name} maxLength={60} onChange={(e) => set('name', e.target.value)} placeholder="Cherry slip dress" /></Field>
          <div className="pair">
            <Field id="price" label="Price" error={err.price}><div className="money"><span>₹</span><input {...input('price')} inputMode="numeric" value={p.price || ''} onChange={(e) => set('price', Number(e.target.value.replace(/\D/g, '').slice(0, 7)))} /></div></Field>
            <Field id="store" label="Store" error={err.store}><input {...input('store')} list="stores" value={p.store} maxLength={30} onChange={(e) => set('store', e.target.value)} /><datalist id="stores">{STORES.map((s) => <option key={s} value={s} />)}</datalist></Field>
          </div>
          <Field id="note" label="Description" hint={`One or two short sentences. ${180 - p.note.length} characters left.`}><textarea {...input('note')} rows={3} maxLength={180} value={p.note} onChange={(e) => set('note', e.target.value)} /></Field>
          <div className="pair">
            <Field id="category" label="Type"><select {...input('category')} value={p.category} onChange={(e) => set('category', e.target.value as Product['category'])}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field id="code" label="Code for the video" error={err.code} hint={piece ? 'Codes stay fixed, because videos already show them.' : 'The next free number.'}><input {...input('code')} inputMode="numeric" value={p.code} readOnly={!!piece} maxLength={5} onChange={(e) => set('code', e.target.value.replace(/\D/g, ''))} /></Field>
          </div>
          <fieldset className="field"><legend>Where would she wear it?</legend><div className="chips">{OCCASIONS.map((o) => <label key={o}><input type="checkbox" checked={p.occasions.includes(o)} onChange={(e) => set('occasions', e.target.checked ? [...p.occasions, o] : p.occasions.filter((x) => x !== o))} /><span>{o}</span></label>)}</div></fieldset>
          <fieldset className="field"><legend>Card colour</legend><div className="swatches">{(Object.keys(GROUNDS) as (keyof typeof GROUNDS)[]).map((g) => <label key={g}><input type="radio" name="ground" checked={p.ground === g} onChange={() => set('ground', g)} /><span className={`g-${g}`} /><span>{GROUNDS[g]}</span></label>)}</div></fieldset>
        </div>

        <aside aria-label="Preview">
          <div className="card">
            <div className="stage"><div className={`lace g-${p.ground}`} />{image && <img className={fit} src={image} alt="" />}<div className="tag">{p.code || '?'}</div></div>
            <p className="card-name">{p.name || 'Name'}</p><p className="card-price">{p.price ? rupees(p.price) : '₹'}</p>
          </div>
          <p className="msg">How the card looks on the website.</p>
          {piece?.status === 'live' && <div className="row"><button type="button" className="link" onClick={() => copy(reply(piece), 'Reply copied. Paste it in the chat.')}>Copy reply</button>{siteUrl && <a className="link" href={`${siteUrl}/p/${piece.code}`} target="_blank" rel="noopener">Open on the website</a>}</div>}
        </aside>
      </div>
      <div className="save">
        <button className="btn" disabled={!!busy || cutting}>{busy === 'live' ? 'Publishing' : piece?.status === 'live' ? 'Save changes' : 'Publish'}</button>
        {piece?.status === 'live' || piece?.status === 'hidden'
          ? <button type="button" className="btn plain" disabled={!!busy || cutting} onClick={() => void save('hidden')}>{busy === 'hidden' ? 'Saving' : piece.status === 'live' ? 'Hide' : 'Save hidden'}</button>
          : <button type="button" className="btn plain" disabled={!!busy || cutting} onClick={() => void save('draft')}>{busy === 'draft' ? 'Saving' : 'Save as draft'}</button>}
        {piece && <button type="button" className="link danger" disabled={!!busy} onClick={() => void remove()}>Delete</button>}
      </div>
    </form>
  )
}
