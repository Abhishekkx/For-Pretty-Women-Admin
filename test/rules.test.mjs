// Run with: npm test   (needs the Firebase CLI and Java 21)
import { after, before, test } from 'node:test'
import { readFileSync } from 'node:fs'
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { deleteDoc, doc, getDoc, setDoc } from 'firebase/firestore'
import { deleteObject, getBytes, ref, uploadBytes } from 'firebase/storage'

const rules = (f) => readFileSync(`rules/${f}.rules`, 'utf8').replaceAll('__ADMIN_UID__', 'owner-uid')
let env, owner, stranger, fake, guest
const good = { code: '101', name: 'Slip', price: 100, status: 'live', link: 'https://x.example/1' }
before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-handpicked', firestore: { rules: rules('firestore') }, storage: { rules: rules('storage') } })
  owner = env.authenticatedContext('owner-uid', { email: 'owner@example.com' })
  stranger = env.authenticatedContext('s', { email: 'other@example.com', email_verified: true })
  fake = env.authenticatedContext('f', { email: 'owner@example.com', email_verified: true }) // same email, different account
  guest = env.unauthenticatedContext()
})
after(() => env.cleanup())
const product = (c, id = '101') => doc(c.firestore(), 'products', id), catalog = (c) => doc(c.firestore(), 'site', 'catalog')

test('the owner can add, read and delete products', async () => {
  await assertSucceeds(setDoc(product(owner), good)); await assertSucceeds(getDoc(product(owner))); await assertSucceeds(deleteDoc(product(owner)))
})
test('nobody else can read or change products', async () => {
  for (const c of [stranger, fake, guest]) { await assertFails(getDoc(product(c))); await assertFails(setDoc(product(c), good)); await assertFails(deleteDoc(product(c))) }
})
test('broken products are refused', async () => {
  await assertFails(setDoc(product(owner), { ...good, code: '999' })); await assertFails(setDoc(product(owner), { ...good, price: '100' }))
  await assertFails(setDoc(product(owner), { ...good, link: 'javascript:alert(1)' })); await assertFails(setDoc(product(owner, 'abc'), { ...good, code: 'abc' }))
  await assertSucceeds(setDoc(product(owner), { ...good, status: 'draft', link: '' }))
})
test('everyone can read the published catalogue, only the owner can write it', async () => {
  await assertSucceeds(setDoc(catalog(owner), { items: {} }))
  for (const c of [stranger, fake, guest]) { await assertSucceeds(getDoc(catalog(c))); await assertFails(setDoc(catalog(c), { items: {} })) }
  await assertFails(setDoc(doc(owner.firestore(), 'other', 'x'), { a: 1 }))
})
test('photos: public to see, only the owner can add or delete', async () => {
  const at = (c) => ref(c.storage(), 'products/101/a.webp'), pic = new Uint8Array(20), type = { contentType: 'image/webp' }
  await assertSucceeds(uploadBytes(at(owner), pic, type)); await assertSucceeds(getBytes(at(guest)))
  for (const c of [stranger, fake, guest]) { await assertFails(uploadBytes(at(c), pic, type)); await assertFails(deleteObject(at(c))) }
  await assertFails(uploadBytes(at(owner), pic, { contentType: 'text/html' })); await assertFails(uploadBytes(at(owner), new Uint8Array(3.1 * 1024 * 1024), type))
  await assertSucceeds(deleteObject(at(owner)))
})
