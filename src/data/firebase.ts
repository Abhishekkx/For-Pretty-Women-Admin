import { initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { collection, connectFirestoreEmulator, deleteField, doc, FieldPath, getFirestore, onSnapshot, runTransaction, type Transaction } from 'firebase/firestore'
import { connectStorageEmulator, deleteObject, getDownloadURL, getStorage, ref, uploadBytes } from 'firebase/storage'
import { config, TakenError, type Backend } from './backend'
import { publicJson, type Product } from './product'

export function firebase(): Backend {
  const app = initializeApp(config), auth = getAuth(app), db = getFirestore(app), files = getStorage(app)
  if (import.meta.env.VITE_EMULATOR) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
    connectFirestoreEmulator(db, '127.0.0.1', 8080)
    connectStorageEmulator(files, '127.0.0.1', 9199)
  }
  const products = collection(db, 'products'), catalog = doc(db, 'site', 'catalog')

  /**
   * The website reads one document holding every live product, so a visit costs one read
   * instead of one per product. It changes in the same transaction as the product,
   * so the two can never disagree.
   */
  const publish = (tx: Transaction, hasCatalog: boolean, code: string, json: string | null) => {
    if (hasCatalog) tx.update(catalog, new FieldPath('items', code), json ?? deleteField(), 'updatedAt', Date.now())
    else tx.set(catalog, { items: json ? { [code]: json } : {}, updatedAt: Date.now() })
  }
  // An old photo left behind costs a few kilobytes. Failing the save over it would cost the edit.
  const drop = (paths: string[]) => Promise.allSettled(paths.map((p) => deleteObject(ref(files, p))))

  return {
    demo: false,
    onUser: (cb) => onAuthStateChanged(auth, (u) => cb(u ? { email: u.email ?? '', name: u.displayName ?? u.email ?? '' } : null)),
    signIn: async (email, password) => { await signInWithEmailAndPassword(auth, email, password) },
    signOut: () => signOut(auth),
    watch: (cb, fail) => onSnapshot(products, (s) => cb(s.docs.map((d) => d.data() as Product)), (e) => fail(e.code === 'permission-denied' ? 'denied' : 'offline')),

    async save(p, isNew, photo) {
      const next: Product = { ...p, updatedAt: Date.now() }
      let added: string[] = []
      if (photo) {
        const stamp = Date.now().toString(36), ext = photo.full.type === 'image/webp' ? 'webp' : 'png'
        const put = async (b: Blob, size: string) => {
          const r = ref(files, `products/${p.code}/${stamp}-${size}.${ext}`)
          await uploadBytes(r, b, { contentType: b.type, cacheControl: 'public, max-age=31536000, immutable' })
          added.push(r.fullPath)
          return getDownloadURL(r)
        }
        try { [next.image, next.thumb] = await Promise.all([put(photo.full, 'full'), put(photo.thumb, 'thumb')]) } catch (e) { void drop(added); throw e }
        next.files = added
      }
      if (!next.hook) delete next.hook
      try {
        await runTransaction(db, async (tx) => {
          const me = doc(products, p.code), [now, cat] = [await tx.get(me), await tx.get(catalog)]
          if (isNew && now.exists()) throw new TakenError(p.code)
          tx.set(me, next)
          publish(tx, cat.exists(), p.code, next.status === 'live' ? publicJson(next) : null)
        })
      } catch (e) { void drop(added); throw e }
      if (photo && !isNew) void drop(p.files)
      return next
    },
    async remove(p) {
      await runTransaction(db, async (tx) => {
        const cat = await tx.get(catalog)
        tx.delete(doc(products, p.code))
        publish(tx, cat.exists(), p.code, null)
      })
      void drop(p.files)
    },
  }
}
