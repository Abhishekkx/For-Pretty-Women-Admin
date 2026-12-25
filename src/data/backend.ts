import type { Product } from './product'

export interface User { email: string; name: string }
export interface Photo { full: Blob; thumb: Blob }
export type Trouble = 'denied' | 'offline'
export class TakenError extends Error { constructor(public code: string) { super(`Code ${code} is already used by another product.`) } }

export interface Backend {
  demo: boolean
  /** null means signed out. Fires once on start. */
  onUser(cb: (u: User | null) => void): () => void
  signIn(email: string, password: string): Promise<void>
  signOut(): Promise<void>
  watch(cb: (list: Product[]) => void, fail: (t: Trouble) => void): () => void
  /** Saves the product and updates the website's catalogue in one step. */
  save(p: Product, isNew: boolean, photo?: Photo): Promise<Product>
  remove(p: Product): Promise<void>
}

const e = import.meta.env
export const config = {
  apiKey: e.VITE_FIREBASE_API_KEY, authDomain: e.VITE_FIREBASE_AUTH_DOMAIN, projectId: e.VITE_FIREBASE_PROJECT_ID,
  storageBucket: e.VITE_FIREBASE_STORAGE_BUCKET, appId: e.VITE_FIREBASE_APP_ID,
}
export const siteUrl = String(e.VITE_SITE_URL || '').replace(/\/+$/, '')
/** Some values filled in but not all: say so, rather than quietly showing the demo. */
export const missing = Object.entries(config).some(([, v]) => v) ? Object.entries(config).filter(([, v]) => !v).map(([k]) => k) : []

export const loadBackend = async (): Promise<Backend> =>
  config.projectId ? (await import('./firebase')).firebase() : (await import('./demo')).demo()
