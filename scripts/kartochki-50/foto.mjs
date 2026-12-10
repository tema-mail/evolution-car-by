// Фото карточек: исходник с официального сайта марки -> public/img/cars/<slug>.webp
// 1200x750 (16:10, как кадр карточки), качество 76.
// Запуск: node scripts/kartochki-50/foto.mjs <slug>=<файл>[@<сдвиг>] ...
// сдвиг – как sharp position: centre, top, bottom, left, right (по умолчанию centre);
// contain – вписать целиком на белом поле (студийные кадры с прозрачным фоном).
// Номера закрываются плотным размытием строго по рамке из nomera.json
// (правило: госномер на сайте не виден никогда, закрывать только саму табличку).
import sharp from 'sharp';
import { statSync, readFileSync } from 'node:fs';

const NOMERA = JSON.parse(readFileSync(new URL('./nomera.json', import.meta.url)));
const OUT = process.env.OUT || 'public/img/cars';

function maska(ramki) {
  const shapes = ramki.map((r) => Array.isArray(r)
    ? `<rect x="${r[0]}" y="${r[1]}" width="${r[2]}" height="${r[3]}" rx="3"/>`
    : `<polygon points="${r.p.map((p) => p.join(',')).join(' ')}"/>`);
  return Buffer.from(`<svg width="1200" height="750"><g fill="#fff">${shapes.join('')}</g></svg>`);
}

for (const arg of process.argv.slice(2)) {
  const [slug, rest] = arg.split('=');
  const [src, pos = 'centre'] = rest.split('@');
  const fit = pos === 'contain' ? { fit: 'contain', background: '#ffffff' } : { fit: 'cover', position: pos };
  let img = await sharp(src).rotate().flatten({ background: '#ffffff' })
    .resize({ width: 1200, height: 750, ...fit }).png().toBuffer();
  const ramki = NOMERA[slug];
  if (ramki) {
    // размытая копия, вырезанная маской рамок, кладётся поверх кадра
    const razmyto = await sharp(img).blur(14).ensureAlpha().png().toBuffer();
    const blur = await sharp(razmyto).composite([{ input: maska(ramki), blend: 'dest-in' }]).png().toBuffer();
    img = await sharp(img).composite([{ input: blur }]).png().toBuffer();
  }
  const out = `${OUT}/${slug}.webp`;
  await sharp(img).webp({ quality: 76 }).toFile(out);
  console.log(`${slug}: ${Math.round(statSync(out).size / 1024)} КБ${ramki ? `, номер закрыт (${ramki.length})` : ''}`);
}
