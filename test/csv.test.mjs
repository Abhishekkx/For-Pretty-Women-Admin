import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parse, toCsv, toProducts } from '../src/lib/csv.ts'
import { problems, publicJson, storeOf } from '../src/data/product.ts'

test('reads quotes, commas inside cells, and pasted sheets', () => {
  assert.deepEqual(parse('name,note\r\n"A, b","say ""hi"""\n'), [['name', 'note'], ['A, b', 'say "hi"']])
  assert.deepEqual(parse('name\tprice\nSlip\t1,299'), [['name', 'price'], ['Slip', '1,299']])
})
test('fills codes, reads prices, finds stores', () => {
  const r = toProducts('code,name,price,link,occasions\n,Slip,"₹1,299",https://www.myntra.com/x,date night; Brunch\n150,Bag,999,,\n,Shoe,10,,', [{ code: '101' }])
  assert.deepEqual(r.map((x) => x.product.code), ['151', '150', '152'])
  assert.equal(r[0].product.price, 1299); assert.equal(r[0].product.store, 'Myntra'); assert.deepEqual(r[0].product.occasions, ['Brunch', 'Date night']); assert.equal(r[0].product.status, 'draft')
})
test('a bad row does not use up a code', () => {
  assert.deepEqual(toProducts('name,price\nA,1\nB,abc\nC,2', []).map((x) => x.product?.code), ['101', undefined, '102'])
})
test('explains bad rows', () => {
  const r = toProducts('code,name,price,link,category\n101,A,1,,\n102,,1,,\n103,C,abc,,\n104,D,1,http://x.y,\n105,E,1,,Hats', [{ code: '101' }])
  assert.ok(r.every((x) => x.error)); assert.match(r[0].error, /already used/)
})
test('export is safe to open in Excel', () => assert.match(toCsv([{ code: '1', name: '=HYPERLINK("x")', price: 1, category: 'Tops', occasions: [], store: '', link: '', note: '', status: 'draft' }]), /"'=HYPERLINK/))
test('look-alike stores are not trusted, and private fields stay private', () => {
  assert.equal(storeOf('https://notmyntra.com/a'), ''); assert.equal(storeOf('https://www.amazon.in/dp/1'), 'Amazon'); assert.equal(storeOf('https://amzn.to/1'), 'Amazon')
  assert.ok(problems({ link: 'javascript:1', name: 'a', price: 1, store: 'x' }, true).link)
  assert.ok(!publicJson({ code: '1', status: 'live', files: ['secret'], updatedAt: 1 }).match(/files|status|updatedAt/))
})
