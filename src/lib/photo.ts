import type { Photo } from '../data/backend'

/** Every picture leaves here at one size, so the website never has to deal with a 6 MB original. */
const W = 800, H = 1000
export interface Made { photo: Photo; url: string; fit: 'cutout' | 'photo'; hook?: [number, number] }

export async function open(file: Blob): Promise<ImageBitmap> {
  if (!file.type.startsWith('image/')) throw new Error('That file isn’t a picture. Use a JPG, PNG or WebP.')
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }) }
  catch { throw new Error('This picture couldn’t be opened. iPhone HEIC photos need saving as JPG first.') }
}
const sheet = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })!] as const }

/** The colour around the edge, and whether it is one even, light backdrop that can be removed. */
function backdrop(d: Uint8ClampedArray, w: number, h: number) {
  const px: number[] = []
  for (let x = 0; x < w; x++) px.push(x, (h - 1) * w + x)
  for (let y = 0; y < h; y++) px.push(y * w, y * w + w - 1)
  const clear = px.filter((i) => d[i * 4 + 3] < 20).length / px.length
  const mid = [0, 1, 2].map((c) => px.map((i) => d[i * 4 + c]).sort((a, b) => a - b)[px.length >> 1])
  const near = px.filter((i) => Math.hypot(d[i * 4] - mid[0], d[i * 4 + 1] - mid[1], d[i * 4 + 2] - mid[2]) < 22).length / px.length
  return { clear: clear > 0.5, mid, plain: near > 0.82 && Math.min(...mid) > 165 }
}

export function canCut(img: ImageBitmap) {
  const k = 200 / Math.max(img.width, img.height), w = Math.max(1, Math.round(img.width * k)), h = Math.max(1, Math.round(img.height * k)), [, g] = sheet(w, h)
  g.drawImage(img, 0, 0, w, h)
  const b = backdrop(g.getImageData(0, 0, w, h).data, w, h)
  return b.clear || b.plain
}

/** Clears the backdrop inward from the edges, so white inside the garment stays white. */
function cut(img: ImageBitmap) {
  const k = Math.min(1, 1400 / Math.max(img.width, img.height)), w = Math.round(img.width * k), h = Math.round(img.height * k), [c, g] = sheet(w, h)
  g.drawImage(img, 0, 0, w, h)
  const im = g.getImageData(0, 0, w, h), d = im.data, { mid, clear } = backdrop(d, w, h)
  if (!clear) {
    const off = (i: number) => Math.hypot(d[i * 4] - mid[0], d[i * 4 + 1] - mid[1], d[i * 4 + 2] - mid[2])
    const out = new Uint8Array(w * h), todo = new Int32Array(w * h)
    let n = 0
    const sum = mid[0] + mid[1] + mid[2]
    // a soft shadow is the backdrop's own colour, only darker, and it fades without a hard edge
    const shadow = (i: number, from: number) => {
      const o = i * 4, f = from * 4, r = (d[o] + d[o + 1] + d[o + 2]) / sum
      if (r < 0.62 || r > 1.04) return false
      if (Math.abs(d[o] - d[f]) + Math.abs(d[o + 1] - d[f + 1]) + Math.abs(d[o + 2] - d[f + 2]) > 24) return false
      return Math.hypot(d[o] - mid[0] * r, d[o + 1] - mid[1] * r, d[o + 2] - mid[2] * r) < 15
    }
    const visit = (i: number, from = i) => { if (!out[i] && (off(i) < 26 || (from !== i && shadow(i, from)))) { out[i] = 1; todo[n++] = i } }
    for (let x = 0; x < w; x++) { visit(x); visit((h - 1) * w + x) }
    for (let y = 0; y < h; y++) { visit(y * w); visit(y * w + w - 1) }
    for (let q = 0; q < n; q++) {
      const i = todo[q], x = i % w
      if (x) visit(i - 1, i); if (x < w - 1) visit(i + 1, i); if (i >= w) visit(i - w, i); if (i < w * (h - 1)) visit(i + w, i)
    }
    for (let i = 0; i < w * h; i++) if (out[i]) d[i * 4 + 3] = 0
    // soften the pixels that touch the backdrop, and take its colour back out of them
    for (let i = w; i < w * (h - 1); i++) {
      if (out[i] || !(out[i - 1] || out[i + 1] || out[i - w] || out[i + w])) continue
      const a = Math.min(1, Math.max(0.15, (off(i) - 14) / 70))
      for (let j = 0; j < 3; j++) d[i * 4 + j] = Math.min(255, Math.max(0, (d[i * 4 + j] - mid[j] * (1 - a)) / a))
      d[i * 4 + 3] = a * 255
    }
    g.putImageData(im, 0, 0)
  }
  let x0 = w, y0 = h, x1 = 0, y1 = 0
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
  if (x1 - x0 < w * 0.05 || y1 - y0 < h * 0.05) throw new Error('Removing the background took the product with it. Turn that off for this photo.')
  return { c, x0, y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }
}

const blob = (c: HTMLCanvasElement, q: number) => new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('The picture couldn’t be saved. Try a smaller one.'))), 'image/webp', q))

export async function make(img: ImageBitmap, remove: boolean): Promise<Made> {
  const [c, g] = sheet(W, H)
  let hook: [number, number] | undefined
  g.imageSmoothingQuality = 'high'
  if (remove) {
    const s = cut(img), k = Math.min(680 / s.w, 890 / s.h), w = s.w * k, h = s.h * k
    // same soft shadow the website's own pieces have
    g.shadowColor = 'rgba(63,10,28,.26)'; g.shadowBlur = 34; g.shadowOffsetY = 22
    g.drawImage(s.c, s.x0, s.y0, s.w, s.h, (W - w) / 2, 46, w, h)
    const col = g.getImageData(W / 2, 0, 1, H).data
    let y = 0
    while (y < H - 1 && col[y * 4 + 3] < 200) y++
    hook = [0, Math.min(y, 400)]
  } else {
    const k = Math.max(W / img.width, H / img.height), w = img.width * k, h = img.height * k
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H)
    g.drawImage(img, (W - w) / 2, (H - h) * 0.3, w, h)
  }
  const [t, tg] = sheet(W / 2, H / 2)
  tg.imageSmoothingQuality = 'high'
  tg.drawImage(c, 0, 0, W / 2, H / 2)
  const [full, thumb] = await Promise.all([blob(c, 0.84), blob(t, 0.8)])
  return { photo: { full, thumb }, url: URL.createObjectURL(full), fit: remove ? 'cutout' : 'photo', hook }
}
