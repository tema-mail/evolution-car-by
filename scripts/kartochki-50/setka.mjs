// Сетка координат поверх кадра 1200x750 – чтобы разметить номер для nomera.json.

import sharp from 'sharp';
const [src, out] = process.argv.slice(2);
const lines = [];
for (let x = 0; x <= 1200; x += 50) lines.push(`<line x1="${x}" y1="0" x2="${x}" y2="750" stroke="${x%100?'#0f0':'#f00'}" stroke-width="1" opacity=".6"/>` + (x%100?'':`<text x="${x+2}" y="12" font-size="12" fill="yellow">${x}</text>`));
for (let y = 0; y <= 750; y += 50) lines.push(`<line x1="0" y1="${y}" x2="1200" y2="${y}" stroke="${y%100?'#0f0':'#f00'}" stroke-width="1" opacity=".6"/>` + (y%100?'':`<text x="2" y="${y-2}" font-size="12" fill="yellow">${y}</text>`));
await sharp(src).composite([{ input: Buffer.from(`<svg width="1200" height="750">${lines.join('')}</svg>`) }]).jpeg({quality:70}).toFile(out);
