// Предобрезка исходника: окно внутри кадра 16:10 (как его увидит карточка), чтобы машина была крупнее.
// node scripts/kartochki-50/obrezka.mjs <исходник> <выход.png> <x0> <y0> <w>  – доли кадра 16:10 (0..1), высота = w.
import sharp from 'sharp';
const [src, out, x0, y0, w] = process.argv.slice(2);
const meta = await sharp(src).rotate().metadata();
const W = Math.min(meta.width, Math.round(meta.height * 1.6)), H = Math.round(W / 1.6);
const base = await sharp(src).rotate().flatten({ background: '#ffffff' }).resize({ width: W, height: H, fit: 'cover' }).png().toBuffer();
const box = { left: Math.round(x0 * W), top: Math.round(y0 * H), width: Math.round(w * W), height: Math.round(w * H) };
await sharp(base).extract(box).png().toFile(out);
console.log(out, `${box.width}x${box.height}`);
