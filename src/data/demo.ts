import { TakenError, type Backend } from './backend'
import { blank, type Product } from './product'

/** Works without Firebase, so the admin can be tried before there are credentials. Nothing is kept after a reload. */
export function demo(): Backend {
  const mk = (code: string, art: string, x: Partial<Product>): Product => ({
    ...blank(code), order: Number(code), updatedAt: Date.now(), image: `/demo/${art}.webp`, thumb: `/demo/${art}-sm.webp`, store: 'Myntra', link: 'https://www.myntra.com/', status: 'live', ...x,
  })
  let list: Product[] = [
    mk('101', 'slip-cherry', { name: 'Cherry slip dress', price: 1299, occasions: ['Date night', 'Vacation'], note: 'A bias slip with a soft cowl neck.' }),
    mk('102', 'bag-pistachio', { name: 'Pistachio bow bag', price: 999, category: 'Extras', ground: 'mint', store: 'Flipkart', occasions: ['Brunch'], note: 'Quilted and structured.' }),
    mk('103', 'sundress-butter', { name: 'Butter garden sundress', price: 1499, ground: 'sky', occasions: ['Brunch'], status: 'hidden' }),
    mk('104', 'lehenga-hotpink', { name: 'Rani pink lehenga', price: 3499, category: 'Festive', ground: 'lemon', link: '', occasions: ['Wedding season'], status: 'draft' }),
  ]
  const subs = new Set<(l: Product[]) => void>()
  const emit = () => subs.forEach((f) => f([...list]))
  const pause = () => new Promise((r) => setTimeout(r, 350))
  return {
    demo: true,
    onUser: (cb) => { cb({ email: '', name: 'Demo' }); return () => {} },
    signIn: async () => {}, signOut: async () => {},
    watch: (cb) => { subs.add(cb); cb([...list]); return () => void subs.delete(cb) },
    async save(p, isNew, photo) {
      await pause()
      if (isNew && list.some((o) => o.code === p.code)) throw new TakenError(p.code)
      const next = { ...p, updatedAt: Date.now(), ...(photo && { image: URL.createObjectURL(photo.full), thumb: URL.createObjectURL(photo.thumb) }) }
      list = [...list.filter((o) => o.code !== p.code), next]
      emit()
      return next
    },
    async remove(p) { await pause(); list = list.filter((o) => o.code !== p.code); emit() },
  }
}
