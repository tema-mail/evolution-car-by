// Окна вокруг номеров в полном размере с мелкой сеткой – чтобы разметить рамку для nomera.json.
// node scripts/kartochki-50/okna.mjs <выход.jpg> <slug>=<кадр 1200x750>@<cx>,<cy> ...
import sharp from 'sharp';
const [out, ...args] = process.argv.slice(2);
const W = 400, H = 260, COLS = 4, tiles = [];
for (const a of args) {
  const [slug, rest] = a.split('='); const [src, c] = rest.split('@'); const [cx, cy] = c.split(',').map(Number);
  const x0 = Math.max(0, Math.min(1200 - W, Math.round((cx - W / 2) / 10) * 10)), y0 = Math.max(0, Math.min(750 - H, Math.round((cy - H / 2) / 10) * 10));
  const l = [];
  for (let x = 0; x <= W; x += 10) { const ax = x0 + x; l.push(`<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="${ax % 50 ? '#0f0' : '#f00'}" stroke-width="${ax % 50 ? 0.4 : 0.8}" opacity=".7"/>` + (ax % 50 ? '' : `<text x="${x + 1}" y="31" font-size="10" fill="yellow">${ax}</text>`)); }
  for (let y = 0; y <= H; y += 10) { const ay = y0 + y; l.push(`<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="${ay % 50 ? '#0f0' : '#f00'}" stroke-width="${ay % 50 ? 0.4 : 0.8}" opacity=".7"/>` + (ay % 50 ? '' : `<text x="1" y="${y - 1}" font-size="10" fill="yellow">${ay}</text>`)); }
  l.push(`<rect width="${W}" height="18" fill="black"/><text x="4" y="13" font-size="12" fill="white" font-family="Arial">${slug}</text>`);
  tiles.push(await sharp(src).extract({ left: x0, top: y0, width: W, height: H }).composite([{ input: Buffer.from(`<svg width="${W}" height="${H}">${l.join('')}</svg>`) }]).toBuffer());
}
const rows = Math.ceil(tiles.length / COLS);
await sharp({ create: { width: W * COLS, height: H * rows, channels: 3, background: '#888' } })
  .composite(tiles.map((t, i) => ({ input: t, left: (i % COLS) * W, top: Math.floor(i / COLS) * H }))).jpeg({ quality: 88 }).toFile(out);
