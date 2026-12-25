export const CATEGORIES = ['Dresses', 'Tops', 'Bottoms', 'Co-ords', 'Festive', 'Extras'] as const
export const OCCASIONS = ['College', 'Brunch', 'Vacation', 'Date night', 'Office', 'Festivals', 'Wedding season'] as const
export const GROUNDS = { rose: 'Rose', mint: 'Mint', lemon: 'Lemon', sky: 'Sky' } as const
export const STORES = ['Myntra', 'Flipkart', 'Ajio', 'Amazon', 'Meesho', 'Nykaa Fashion', 'Savana', 'Tata CLiQ']

export type Status = 'live' | 'draft' | 'hidden'
export interface Product {
  code: string
  name: string
  note: string
  price: number
  category: (typeof CATEGORIES)[number]
  occasions: string[]
  store: string
  link: string
  image: string
  thumb: string
  /** cutout: transparent, sits on the coloured panel. photo: fills the panel. */
  fit: 'cutout' | 'photo'
  hook?: [number, number]
  ground: keyof typeof GROUNDS
  status: Status
  /** Higher comes first on the website. */
  order: number
  updatedAt: number
  /** Storage paths, so replaced photos can be cleaned up. */
  files: string[]
}
export const blank = (code: string): Product => ({
  code, name: '', note: '', price: 0, category: 'Dresses', occasions: [], store: '', link: '', image: '', thumb: '',
  fit: 'cutout', ground: 'rose', status: 'draft', order: Date.now(), updatedAt: 0, files: [],
})

export const nextCode = (list: Product[]) => String(Math.max(100, ...list.map((p) => Number(p.code) || 0)) + 1)
export const isHttps = (s: string) => { try { return new URL(s).protocol === 'https:' } catch { return false } }

/** What stops this product from going live. Keys match the form fields. */
export function problems(p: Product, hasPhoto: boolean): Partial<Record<'link' | 'photo' | 'name' | 'price' | 'store', string>> {
  const e: ReturnType<typeof problems> = {}
  if (!p.link) e.link = 'Add the affiliate link.'
  else if (!isHttps(p.link)) e.link = 'This needs to be a full link starting with https://'
  if (!hasPhoto) e.photo = 'Add a photo.'
  if (!p.name.trim()) e.name = 'Give it a name.'
  if (!(p.price > 0)) e.price = 'Add the price.'
  if (!p.store.trim()) e.store = 'Say which store sells it.'
  return e
}

const HOSTS: [RegExp, string][] = [
  [/(^|\.)(myntra\.com|myntr\.\w+)$/, 'Myntra'], [/(^|\.)(flipkart\.com|fkrt\.\w+)$/, 'Flipkart'], [/(^|\.)ajio\.\w+$/, 'Ajio'],
  [/(^|\.)(amazon\.\w+(\.\w+)?|amzn\.\w+)$/, 'Amazon'], [/(^|\.)meesho\.com$/, 'Meesho'], [/(^|\.)nykaa(fashion)?\.com$/, 'Nykaa Fashion'],
  [/(^|\.)savana\.com$/, 'Savana'], [/(^|\.)tatacliq\.com$/, 'Tata CLiQ'],
]
/** Reads the store from a link. Tracking links from EarnKaro or Cuelinks hide it, so those return ''. */
export function storeOf(link: string) {
  try { const h = new URL(link).hostname; return HOSTS.find(([r]) => r.test(h))?.[1] ?? '' } catch { return '' }
}

/** Only these fields reach the public website. */
export const publicJson = ({ code, name, note, price, category, occasions, store, link, image, thumb, fit, hook, ground, order }: Product) =>
  JSON.stringify({ code, name, note, price, category, occasions, store, link, image, thumb, fit, hook, ground, order })
export const byOrder = (a: Product, b: Product) => b.order - a.order || Number(b.code) - Number(a.code)
export const rupees = (n: number) => '₹' + n.toLocaleString('en-IN')
