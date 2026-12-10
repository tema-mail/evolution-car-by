// Лист кадров для проверки глазами: каждый исходник в рамке 16:10, как в карточке.
// node scripts/kartochki-50/list-kadrov.mjs <выход.jpg> <slug>=<файл>[@сдвиг] ...
import sharp from 'sharp';
const [out, ...args] = process.argv.slice(2);
const W = 400, H = 250, COLS = 4;
const tiles = [];
for (const a of args) {
  const [slug, rest] = a.split('='); const [src, pos = 'centre'] = rest.split('@');
  const img = await sharp(src).rotate().flatten({ background: '#ffffff' }).resize({ width: W, height: H, ...(pos === 'contain' ? { fit: 'contain', background: '#ffffff' } : { fit: 'cover', position: pos }) }).toBuffer();
  const label = Buffer.from(`<svg width="${W}" height="22"><rect width="100%" height="100%" fill="black" opacity=".7"/><text x="6" y="16" font-size="14" fill="white" font-family="Arial">${slug}</text></svg>`);
  tiles.push(await sharp(img).composite([{ input: label, top: 0, left: 0 }]).toBuffer());
}
const rows = Math.ceil(tiles.length / COLS);
await sharp({ create: { width: W * COLS, height: H * rows, channels: 3, background: '#888' } })
  .composite(tiles.map((t, i) => ({ input: t, left: (i % COLS) * W, top: Math.floor(i / COLS) * H })))
  .jpeg({ quality: 70 }).toFile(out);
