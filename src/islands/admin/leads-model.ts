/* Заявки кабинета – модель данных раздела по эталону EV (в TEYES – seo_admin/ev/leads_store.py, lead_card.py).
   Строка приёмника server/lead.php + мета кабинета (public/admin/api/leads-lib.php) → заявка доски и карточки.

   Данные Evolution вместо полей EV:
   - «Вход» сайт пишет в поле utm строкой «Google реклама · вход: /europa/ · utm_source=google …»
     (attribution на сайте), реферер – в поле «Откуда»;
   - конфигуратор кладёт всю сборку машины в название формы через « – »: «Карточка Geely Galaxy E5: расчёт –
     Расчёт под ключ · … · сборка: …». На доске – короткое название, сборка – в карточке строками. */

export interface LeadItem { uid: string; title: string; variant?: string; category: string; qty: number; price: number }
export type Stage = 'новая' | 'в работе' | 'выполнена' | 'отказ';
export interface Note { at: string; text: string }
export interface Lead {
  id: string; createdAt: string; name: string; phone: string; email?: string;
  form: string; formDetail: string[]; page: string; message?: string;
  stage: Stage; archivedAt: string; updatedAt: string;
  source: string; landing: string; marks: string; referrer: string;
  /** Канал – откуда пришёл клиент: «Google реклама», «Google поиск», «Яндекс поиск», «Instagram (метка ig)»… Всегда заполнен. */
  channel: string; campaign: string;
  items: LeadItem[]; category: string; history: Note[]; comments: Note[]; extra: [string, string][];
}

export const STAGES: Stage[] = ['новая', 'в работе', 'выполнена', 'отказ'];
export const STAGE_TITLE: Record<Stage, string> = { 'новая': 'Новые', 'в работе': 'В работе', 'выполнена': 'Выполнена', 'отказ': 'Отказ' };
export const SITE = 'https://evolutioncar.by';

const TZ = 'Europe/Minsk';
export const dtShort = (s: string) => (s ? new Date(s).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: TZ }) : '–');
export const dtFull = (s: string) => (s ? new Date(s).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: TZ }) + ' (Минск)' : '–');
// Цены сайта – в долларах (cars.priceUsd), не в рублях.
export const usd = (n: number) => n.toLocaleString('ru-RU').replace(/[  ]/g, ' ') + ' $';
export const goods = (l: Lead) => l.items.map((i) => `${i.title}${i.variant ? ` (${i.variant})` : ''}${i.qty > 1 ? ` × ${i.qty}` : ''}`).join(', ');
export const sum = (l: Lead) => l.items.reduce((s, i) => s + i.price * i.qty, 0);
export const digits = (p: string) => p.replace(/\D/g, '').slice(-9);
export const telHref = (p: string) => 'tel:' + p.replace(/[^\d+]/g, '');

/** «Google реклама · вход: /europa/ · utm_source=google …» → источник, страница входа, метки. */
export function parseEntry(utm: string): { source: string; landing: string; marks: string } {
  const parts = (utm || '').split(' · ').map((s) => s.trim()).filter(Boolean);
  let source = '', landing = '';
  const marks: string[] = [];
  for (const p of parts) {
    if (p.startsWith('вход: ')) landing = p.slice(6).trim();
    else if (!source && !/=/.test(p)) source = p;
    else marks.push(p);
  }
  return { source, landing, marks: marks.join(' ') };
}

/** Название формы и сборка из конфигуратора: до « – » – форма, после – строки «Что хотел». */
export function parseForm(form: string): { form: string; detail: string[] } {
  const at = (form || '').indexOf(' – ');
  if (at < 0) return { form: form || 'Заявка с сайта', detail: [] };
  const detail = form.slice(at + 3).split(' · ').flatMap((s) => s.split('; ')).map((s) => s.trim()).filter(Boolean);
  return { form: form.slice(0, at).trim(), detail };
}

/** Реферер без метки входа → канал (старые заявки и формы, не передавшие вход). */
export function channelFromReferrer(ref: string): string {
  let host = '';
  try { host = ref.startsWith('android-app://') ? ref.slice(14).split('/')[0] : new URL(ref).hostname; } catch { host = ''; }
  host = host.replace(/^www\./, '');
  if (!host) return 'Прямой заход';
  if (/googlequicksearchbox|^google\./.test(host)) return 'Google поиск';
  if (/^(yandex|ya)\./.test(host)) return 'Яндекс поиск';
  if (/youtube\.com$|youtu\.be$/.test(host)) return 'YouTube';
  if (/instagram\.com$/.test(host)) return 'Instagram';
  if (/(facebook|fb)\.com$/.test(host)) return 'Facebook';
  if (/(vk\.com|vk\.ru)$/.test(host)) return 'ВКонтакте';
  if (/t\.me$|telegram/.test(host)) return 'Telegram';
  if (/bing\.com$/.test(host)) return 'Bing';
  if (/evolutioncar\.by$/.test(host)) return 'Вход не передан (переход внутри сайта)';
  return 'Сайт: ' + host;
}

/** Канал: метка входа сайта главнее; gclid/utm_medium=cpc – реклама, даже если подпись другая. */
export function channelOf(source: string, marks: string, referrer: string): string {
  const m = marks.toLowerCase();
  if (/gclid=|gbraid=|wbraid=/.test(m) || (/utm_source=google/.test(m) && /utm_medium=(cpc|ppc|paid)/.test(m))) return 'Google реклама';
  if (/yclid=/.test(m) || (/utm_source=yandex/.test(m) && /utm_medium=(cpc|ppc|paid)/.test(m))) return 'Яндекс реклама';
  if (/fbclid=/.test(m) && !source) return 'Facebook / Instagram реклама';
  if (source) return source;
  return channelFromReferrer(referrer);
}

const STD = new Set(['Name', 'Phone', 'Email', 'Comment', 'Order', 'Total', 'Page', 'utm', 'Откуда']);

/** Строка сервера → заявка кабинета. */
export function fromServer(r: any): Lead {
  const f = r.fields || {};
  const entry = parseEntry(String(f.utm || ''));
  const pf = parseForm(String(r.form || ''));
  const name = String(f.Name || '').trim();
  return {
    id: String(r.id), createdAt: r.at, name: name && name !== '–' ? name : 'Без имени', phone: String(f.Phone || ''), email: f.Email,
    form: pf.form, formDetail: pf.detail, page: String(f.Page || ''), message: f.Comment,
    stage: STAGES.includes(r.stage) ? r.stage : 'новая', archivedAt: r.archived_at || '', updatedAt: r.updated_at || '',
    source: entry.source, landing: entry.landing, marks: entry.marks, referrer: String(f['Откуда'] || ''),
    channel: (() => {
      const c = channelOf(entry.source, entry.marks, String(f['Откуда'] || ''));
      // Модуль источника на сайте – с 07.11.2026; до него у части заявок известен только переход внутри сайта.
      return c.startsWith('Вход не передан') && String(r.at) < '2026-11-07' ? 'Не записан: заявка до 07.11.2026' : c;
    })(),
    campaign: (entry.marks.match(/utm_campaign=(\S+)/) || [])[1] || '',
    items: r.items || [], category: r.category || (r.items?.[0]?.category ?? ''),
    history: r.history || [], comments: r.comments || [],
    extra: Object.entries(f).filter(([k, v]) => !STD.has(k) && v) as [string, string][],
  };
}

/** Выгрузка всех заявок, архив тоже (как у EV export_csv). Собирается в браузере после входа – открытых файлов нет. */
export function leadsCsv(rows: Lead[]): string {
  const q = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  // Канал – сразу после даты: владелец 14.12.2026 «мне очень важно понимать, с какого канала оно пришло» – правило для всех выгрузок.
  const head = ['номер', 'дата', 'канал', 'кампания', 'страница входа', 'метки', 'переход с', 'имя', 'телефон', 'почта', 'форма', 'что хотел', 'товары', 'сумма, $', 'страница заявки', 'этап', 'в архиве с', 'комментарии'];
  const body = rows.map((l) => [l.id, dtShort(l.createdAt), l.channel, l.campaign, l.landing, l.marks, l.referrer, l.name, l.phone, l.email ?? '', l.form, l.formDetail.join('; '), goods(l), sum(l) || '', l.page,
    STAGE_TITLE[l.stage], l.archivedAt ? dtShort(l.archivedAt) : '', l.comments.map((c) => c.text).join(' | ')].map(q).join(';'));
  return 'data:text/csv;charset=utf-8,' + encodeURIComponent('﻿' + [head.join(';'), ...body].join('\r\n'));
}

export type Action =
  | { action: 'stage'; id: string; stage: Stage | 'archive' | 'unarchive' }
  | { action: 'bulk'; ids: string[]; to: Stage | 'archive' | 'unarchive' }
  | { action: 'comment'; id: string; text: string }
  | { action: 'delete'; id: string };

/** Запись на сервер. Ответ – свежий список: доска рисуется тем, что реально сохранилось. */
export async function send(a: Action): Promise<{ ok: boolean; leads?: Lead[]; error?: string }> {
  try {
    const r = await fetch('/api/leads.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(a) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.ok) return { ok: false, error: d.error || `сервер ответил ${r.status}` };
    return { ok: true, leads: (d.leads || []).map(fromServer) };
  } catch {
    return { ok: false, error: 'нет связи с сервером' };
  }
}
