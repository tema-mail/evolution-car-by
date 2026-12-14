import { useEffect, useState } from 'preact/hooks';
import LeadCard from './LeadCard';
import { type Action, type Lead, type PeriodKey, type Stage, PERIOD_TITLE, STAGES, STAGE_TITLE, dtShort, fromServer, goods, inPeriod, leadsCsv, minskDay, periodLabel, periodOf, send, sum, usd } from './leads-model';

/* «Заявки» – перенос раздела EV (admin.py list_page/board_page, admin_bulk.py; в TEYES – seo_admin/ev/leads_view.py)
   на стек кабинета Evolution: остров Preact + public/admin/api/leads.php (данные – leads-lib.php).
   Доска с перетаскиванием, список и архив с галочками и массовой сменой этапа, карточка по EV.
   Канал заявки – на доске, в списке, в архиве и в выгрузке (владелец 14.12.2026: «мне очень важно понимать,
   с какого канала оно пришло»). Кнопки – в чёрном цвете шапки кабинета, не в зелёном EV (правило 11.12.2026).
   Вход – тот же пароль кабинета (Apache), второй формы входа нет. */

type View = 'board' | 'list' | 'archive';
const readHash = (): { view: View; open: string } => {
  const h = new URLSearchParams(location.hash.slice(1));
  const v = h.get('view');
  return { view: v === 'list' || v === 'archive' ? v : 'board', open: h.get('lead') || '' };
};

const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

function Board({ rows, onOpen, onDrop }: { rows: Lead[]; onOpen: (id: string) => void; onDrop: (id: string, s: Stage) => void }) {
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  return (
    <div class="lb">
      {STAGES.map((stg) => {
        const col = rows.filter((l) => l.stage === stg);
        return (
          <section class={`lb-col${over === stg ? ' is-over' : ''}`} onDragOver={(e) => { e.preventDefault(); setOver(stg); }} onDragLeave={() => setOver(null)}
            onDrop={(e) => { e.preventDefault(); if (drag) onDrop(drag, stg); setDrag(null); setOver(null); }}>
            <h2>{STAGE_TITLE[stg]}<span>{col.length}</span></h2>
            {col.map((l) => (
              <a class={`lb-card${drag === l.id ? ' is-drag' : ''}`} href={`#lead=${l.id}`} draggable
                onDragStart={(e) => { e.dataTransfer?.setData('text/plain', l.id); setDrag(l.id); }} onDragEnd={() => setDrag(null)}
                onClick={(e) => { e.preventDefault(); onOpen(l.id); }}>
                <b>{l.name}</b>
                <span class="lb-ph">{l.phone || 'без телефона'}</span>
                <span class="lb-tags">
                  <span class="lb-tag lb-tag--ch" title={l.channel}>{cut(l.channel, 30)}</span>
                  <span class="lb-tag" title={l.form}>{cut(l.form, 34)}</span>
                  {l.items.length > 0 && <span class="lb-tag" title={goods(l)}>{cut(goods(l), 34)}{sum(l) > 0 && ` · ${usd(sum(l))}`}</span>}
                </span>
                <span class="lb-meta">{dtShort(l.createdAt)} · {l.page || '–'} · № {l.id}</span>
              </a>
            ))}
            {!col.length && <p class="lb-empty">пусто</p>}
          </section>
        );
      })}
    </div>
  );
}

function Rows({ rows, archive, sel, setSel, onOpen }: {
  rows: Lead[]; archive: boolean; sel: Set<string>; setSel: (s: Set<string>) => void; onOpen: (id: string) => void;
}) {
  const allOn = rows.length > 0 && rows.every((l) => sel.has(l.id));
  const some = rows.some((l) => sel.has(l.id));
  const toggle = (id: string) => { const n = new Set(sel); n.has(id) ? n.delete(id) : n.add(id); setSel(n); };
  return (
    <div class={`ll${archive ? ' ll--arch' : ''}`}>
      <div class="ll-row ll-head">
        <span><input type="checkbox" title="Выбрать все" checked={allOn} ref={(el) => { if (el) el.indeterminate = some && !allOn; }}
          onChange={() => setSel(allOn ? new Set() : new Set(rows.map((l) => l.id)))} /></span>
        <span>Когда</span><span>Имя</span><span>Телефон</span><span>Канал</span>{archive ? <><span>Этап</span><span>В архиве с</span></> : <><span>Форма</span><span>Этап</span></>}
      </div>
      {rows.map((l) => (
        <div class="ll-row">
          {/* галочка вне ссылки: клик по ней выбирает, а не открывает заявку (правило 04.11.2026) */}
          <span><input type="checkbox" checked={sel.has(l.id)} onChange={() => toggle(l.id)} /></span>
          <a href={`#lead=${l.id}`} onClick={(e) => { e.preventDefault(); onOpen(l.id); }} class="ll-link">
            <span>{dtShort(l.createdAt)}</span>
            <span>{l.name}</span>
            <span class="ll-ph">{l.phone || '–'}</span>
            <span class="ll-ch" title={l.channel}>{l.channel}</span>
            {archive
              ? <><span><i class="ll-st">{STAGE_TITLE[l.stage]}</i></span><span>{dtShort(l.archivedAt)}</span></>
              : <><span class="ll-form" title={l.form}>{l.form}</span><span><i class={`ll-st${l.stage === 'новая' ? ' ll-st--new' : ''}`}>{STAGE_TITLE[l.stage]}</i></span></>}
          </a>
        </div>
      ))}
      {!rows.length && <p class="lb-empty" style="padding:20px">{archive ? 'В архиве пусто' : 'Заявок пока нет'}</p>}
    </div>
  );
}

/** Заявки из виджета Битрикс24 – уходят прямо в CRM Битрикса, мимо приёмника; свой счётчик ловит время и страницу
    (владелец 03.12.2026: «чтобы в админке отражались, подписать, что это виджет Битрикс»). */
function B24Widget() {
  const [d, setD] = useState<{ n: number; list: { at: string; page: string }[] } | null>(null);
  useEffect(() => {
    fetch('/api/events.php?days=30', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => j && setD({ n: j.total?.b24 ?? 0, list: Array.isArray(j.b24) ? j.b24 : [] }))
      .catch(() => { /* лента вспомогательная – без неё доска работает */ });
  }, []);
  if (!d) return null;
  return (
    <details class="demo-note lb-b24">
      <summary><b>Виджет Битрикс24: {d.n}</b> за 30 дней · имя и телефон – в CRM Битрикс24, сюда приходят время и страница</summary>
      {d.list.length ? (
        <ul>{d.list.slice(0, 20).map((x) => <li>{dtShort(x.at)} · <a href={`https://evolutioncar.by${x.page}`} target="_blank" rel="noopener">{x.page}</a></li>)}</ul>
      ) : <p>За 30 дней заявок через виджет не было. Счёт ведётся с 03.12.2026.</p>}
    </details>
  );
}

export default function Leads({ sample }: { sample: any[] }) {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [load, setLoad] = useState<'loading' | 'ok' | 'error'>('loading');
  const [loadErr, setLoadErr] = useState('');
  const [tg, setTg] = useState<boolean | null>(null);
  const [example, setExample] = useState(false);
  const [{ view, open }, setRoute] = useState<{ view: View; open: string }>({ view: 'board', open: '' });
  const [q, setQ] = useState('');
  const [ch, setCh] = useState('');
  // Период – на доске, в списке, в архиве и в выгрузке CSV (владелец 14.12.2026).
  const [pk, setPk] = useState<PeriodKey>('all');
  const [own, setOwn] = useState({ from: '', to: '' });
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    const on = () => { setRoute(readHash()); setSel(new Set()); };
    on();
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  useEffect(() => {
    fetch('/api/leads.php', { cache: 'no-store' })
      .then(async (r) => {
        if (r.status === 401) throw new Error('сервер не принял вход кабинета');
        if (!r.ok) throw new Error(`сервер заявок ответил ${r.status}`);
        const d = await r.json();
        const list = (d.leads || []).map(fromServer);
        setTg(typeof d.telegram === 'boolean' ? d.telegram : null);
        setLeads(list); setLoad('ok'); setExample(!list.length);
      })
      .catch((e) => { setLoad('error'); setLoadErr(String(e.message || e)); setExample(true); });
  }, []);

  const go = (h: string) => { location.hash = h; };
  const data = example ? sample.map(fromServer) : leads;
  const act = async (a: Action): Promise<boolean> => {
    if (example) { setErr('Это пример – на нём действия не сохраняются'); return false; }
    setBusy(true); setErr('');
    const r = await send(a);
    setBusy(false);
    if (!r.ok) { setErr(`Не сохранилось: ${r.error}. Проверьте связь и попробуйте ещё раз`); return false; }
    setLeads(r.leads || []);
    return true;
  };

  if (load === 'loading') return <p class="muted" style="padding:28px">Загружаем заявки…</p>;

  const period = periodOf(pk, new Date(), own);
  const inP = data.filter((l) => inPeriod(l, period));
  const needle = q.trim().toLowerCase();
  const match = (l: Lead) => inPeriod(l, period) && (!ch || l.channel === ch) && (!needle || [l.id, l.name, l.phone, l.form, goods(l), l.channel, l.campaign].join(' ').toLowerCase().includes(needle));
  const active = data.filter((l) => !l.archivedAt);
  const archived = data.filter((l) => l.archivedAt).sort((a, b) => b.archivedAt.localeCompare(a.archivedAt));
  const channels = [...new Set(data.map((l) => l.channel))].sort();
  const card = open ? data.find((l) => l.id === open) : null;
  const shown = (view === 'archive' ? archived : active).filter(match);
  const picked = shown.filter((l) => sel.has(l.id)).map((l) => l.id);
  const bulk = async (to: Stage | 'archive' | 'unarchive') => { if (await act({ action: 'bulk', ids: picked, to })) setSel(new Set()); };

  return (
    <div>
      <B24Widget />
      {(load === 'error' || !leads.length) && (
        <p class="demo-note">
          {load === 'error' ? `Заявки с сервера не загрузились: ${loadErr}. `
            : `Заявок с сайта пока нет – они появятся здесь сразу после первой заявки${tg ? ' (и придут в Telegram)' : ''}. `}
          {example && 'Ниже – пример доски.'}
          <button class="btn" style="margin-left:auto" onClick={() => setExample(!example)}>{example ? 'Скрыть пример' : 'Показать пример'}</button>
        </p>
      )}
      <div class="tools">
        <h1>Заявки {example && <span class="chip">пример</span>}</h1>
        <span class="seg">
          <button class={view === 'board' && !card ? 'on' : ''} onClick={() => go('view=board')}>Доска</button>
          <button class={view === 'list' && !card ? 'on' : ''} onClick={() => go('view=list')}>Списком</button>
          <button class={view === 'archive' && !card ? 'on' : ''} onClick={() => go('view=archive')}>Архив{archived.length ? ` · ${archived.length}` : ''}</button>
        </span>
        {!card && <>
          <input type="search" placeholder="Имя, телефон, канал, №" value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} />
          <select value={ch} onChange={(e) => setCh((e.target as HTMLSelectElement).value)} aria-label="Канал">
            <option value="">Все каналы</option>{channels.map((c) => <option value={c}>{c} · {inP.filter((l) => l.channel === c).length}</option>)}
          </select>
        </>}
        <select class="lb-period" value={pk} onChange={(e) => {
          const k = (e.target as HTMLSelectElement).value as PeriodKey;
          // «Свои даты» открываются с текущего выбора, чтобы не начинать с пустых полей.
          if (k === 'custom' && !own.from && !own.to) { const p = periodOf(pk === 'all' ? 'd30' : pk); setOwn({ from: p.from, to: p.to }); }
          setPk(k);
        }} aria-label="Период">
          {(Object.keys(PERIOD_TITLE) as PeriodKey[]).map((k) => <option value={k}>{PERIOD_TITLE[k]}</option>)}
        </select>
        {pk === 'custom' && <span class="lb-dates">
          <input type="date" aria-label="С какого дня" value={own.from} max={minskDay(new Date())} onInput={(e) => setOwn({ ...own, from: (e.target as HTMLInputElement).value })} />
          <span class="muted">–</span>
          <input type="date" aria-label="По какой день" value={own.to} max={minskDay(new Date())} onInput={(e) => setOwn({ ...own, to: (e.target as HTMLInputElement).value })} />
        </span>}
        <a class={'btn' + (load === 'ok' && !leads.filter((l) => inPeriod(l, period)).length ? ' is-off' : '')}
          href={leadsCsv(leads.filter((l) => inPeriod(l, period)))}
          download={`Evolution Car – заявки с каналами, ${periodLabel(period)}.csv`}
          title={`Все заявки за ${periodLabel(period)}, архив тоже, без учёта поиска и канала`}>⇩ CSV за период</a>
      </div>
      {pk !== 'all' && !card && <p class="lb-hint">За {periodLabel(period)}: {inP.length === 0 ? 'заявок нет' : `заявок ${inP.length} из ${data.length}`}{inP.length > 0 && inP.some((l) => l.archivedAt) ? `, из них в архиве ${inP.filter((l) => l.archivedAt).length}` : ''}. <button class="lb-link" onClick={() => setPk('all')}>Показать за всё время</button></p>}
      {err && <p class="demo-note lb-err">{err}</p>}

      {open && !card && <p class="demo-note">Заявка № {open} не найдена – возможно, её удалили. <a href="#view=board">К доске</a></p>}
      {card ? (
        <LeadCard lead={card} all={data} busy={busy} act={act} onOpen={(id) => go(`lead=${id}`)} onBack={(v) => go(`view=${v}`)} />
      ) : view === 'board' ? (
        <Board rows={shown} onOpen={(id) => go(`lead=${id}`)} onDrop={(id, s) => act({ action: 'stage', id, stage: s })} />
      ) : (
        <>
          {view === 'archive' && <p class="lb-hint">Заявки из архива не видны на доске и в списке, но остаются в базе и в выгрузке CSV. Вернуть пачкой – галочками; по одной или удалить навсегда – внутри заявки.</p>}
          {picked.length > 0 && (
            <div class="lb-bulk">
              <span class="lb-bulk__n">{picked.length === 1 ? 'Выбрана 1 заявка' : `Выбрано заявок: ${picked.length}`}</span>
              <span class="muted">Этап:</span>
              {STAGES.map((s) => <button disabled={busy} onClick={() => bulk(s)}>{STAGE_TITLE[s]}</button>)}
              {view === 'archive'
                ? <button class="lb-bulk__arch" disabled={busy} onClick={() => bulk('unarchive')}>Вернуть на доску</button>
                : <button class="lb-bulk__arch" disabled={busy} onClick={() => bulk('archive')}>В архив</button>}
              <button class="btn ghost" onClick={() => setSel(new Set())}>Снять выбор</button>
            </div>
          )}
          <Rows rows={shown} archive={view === 'archive'} sel={sel} setSel={setSel} onOpen={(id) => go(`lead=${id}`)} />
        </>
      )}
    </div>
  );
}
