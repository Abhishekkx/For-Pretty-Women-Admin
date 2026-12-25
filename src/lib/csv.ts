import { blank, CATEGORIES, isHttps, OCCASIONS, storeOf, type Product } from '../data/product.ts'

export const COLUMNS = ['code', 'name', 'price', 'category', 'occasions', 'store', 'link', 'note'] as const
export function parse(text: string): string[][] {
  const rows: string[][] = [[]]
  let cell = '', quoted = false
  // a paste from Google Sheets or Excel arrives tab separated
  const first = text.split(/\r?\n/, 1)[0], sep = first.includes('\t') ? '\t' : ','
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++ } else if (c === '"') quoted = false; else cell += c }
    else if (c === '"' && !cell) quoted = true
    else if (c === sep) { rows.at(-1)!.push(cell.trim()); cell = '' }
    else if (c === '\n') { rows.at(-1)!.push(cell.trim()); cell = ''; rows.push([]) }
    else if (c !== '\r') cell += c
  }
  rows.at(-1)!.push(cell.trim())
  return rows.filter((r) => r.some(Boolean))
}

export interface Row { line: number; product?: Product; error?: string }
export function toProducts(text: string, existing: Product[]): Row[] {
  const [head, ...body] = parse(text.replace(/^\uFEFF/, ''))
  const cols = (head ?? []).map((h) => h.toLowerCase())
  if (!cols.includes('name')) return [{ line: 1, error: 'The first line needs column names, starting with: ' + COLUMNS.join(', ') }]
  const used = new Set(existing.map((p) => p.code))
  let next = Math.max(100, ...existing.map((p) => Number(p.code) || 0), ...body.map((r) => Number(r[cols.indexOf('code')]) || 0)) + 1
  return body.map((r, i) => {
    const line = i + 2, get = (c: string) => r[cols.indexOf(c)] ?? ''
    const code = get('code') || String(next), price = Number(get('price').replace(/[₹,\s]/g, '') || 0), link = get('link')
    if (!get('name')) return { line, error: 'No name' }
    if (!/^\d{1,5}$/.test(code)) return { line, error: `“${code}” can’t be a code. Use up to 5 digits` }
    if (used.has(code)) return { line, error: `Code ${code} is already used` }
    if (!Number.isFinite(price) || price < 0) return { line, error: `“${get('price')}” isn’t a price` }
    if (link && !isHttps(link)) return { line, error: 'The link must start with https://' }
    const cat = get('category'), category = CATEGORIES.find((c) => c.toLowerCase() === cat.toLowerCase())
    if (cat && !category) return { line, error: `“${cat}” isn’t a category. Use ${CATEGORIES.join(', ')}` }
    used.add(code)
    if (!get('code')) next++ // only a row that is added uses up a number
    const occ = get('occasions').split(/[;,|]/).map((o) => o.trim().toLowerCase())
    return { line, product: { ...blank(code), name: get('name'), price, link, note: get('note'), store: get('store') || storeOf(link), category: category ?? 'Dresses', occasions: OCCASIONS.filter((o) => occ.includes(o.toLowerCase())), order: Date.now() - i } }
  })
}

// a cell starting with = + - @ would run as a formula in Excel
const cell = (v: string) => { const s = /^[=+\-@]/.test(v) ? "'" + v : v; return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s }
export const toCsv = (list: Product[]) => [[...COLUMNS, 'status'].join(','), ...list.map((p) => [p.code, p.name, String(p.price), p.category, p.occasions.join('; '), p.store, p.link, p.note, p.status].map(cell).join(','))].join('\n')
export function download(name: string, text: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['\uFEFF' + text], { type: 'text/csv' }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
