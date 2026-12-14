// «Целевые действия» раздела «Метрика и каналы» – по эталону TEYES (admin.teyes-sibir.ru/metrika/#actions,
// seo_admin/ev/metrika_view_ind.py _actions) на данных Evolution, ПРЯМО СЕЙЧАС, без кэша Метрики:
// - заявки с форм – из базы кабинета (/api/leads.php), канал – тот же, что в разделе «Заявки»;
// - виджет Битрикс24, звонки, мессенджеры – свой счётчик сайта без cookie (/api/events.php?from&to),
//   канал у этих событий пишется с 14.12.2026.
// Владелец 14.12.2026: «в Метрике и каналах надо добавить целевые действия… разбивку по каналам по заявкам,
// как тут» (TEYES #actions); правила 28.10 и 08.11.2026 – целевое действие = любое обращение, заявки – живые из базы.
import { useEffect, useState } from 'preact/hooks';
import { type Lead, type PeriodKey, PERIOD_TITLE, dtShort, fromServer, inPeriod, minskDay, periodLabel, periodOf } from './leads-model';

type Kind = 'form' | 'b24' | 'phone' | 'msg';
type Split = Record<'b24' | 'phone' | 'msg', { channels: Record<string, number>; pages: Record<string, number> }>;
const TITLE: Record<Kind, string> = { form: 'Заявки с сайта', b24: 'Виджет Битрикс24', phone: 'Звонки', msg: 'Мессенджеры' };
const KINDS: Kind[] = ['form', 'b24', 'phone', 'msg'];
const nf = new Intl.NumberFormat('ru-RU');
const n = (v: number) => nf.format(v);
const pathOf = (p: string) => { try { return p.startsWith('http') ? new URL(p).pathname : p || '/'; } catch { return p || '/'; } };
const count = (xs: string[]) => { const m: Record<string, number> = {}; for (const x of xs) m[x] = (m[x] || 0) + 1; return m; };
const sorted = (m: Record<string, number>) => Object.entries(m).sort((a, b) => b[1] - a[1]);

function Table({ title, rows, col = 'Действий' }: { title: string; rows: [string, number][]; col?: string }) {
  if (!rows.length) return <p class="sub">{title}: пока не было.</p>;
  return (
    <div class="tablewrap"><table>
      <thead><tr><th>{title}</th><th>{col}</th></tr></thead>
      <tbody>{rows.map(([k, v]) => <tr><td>{k}</td><td>{n(v)}</td></tr>)}</tbody>
    </table></div>
  );
}

export default function Actions() {
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [split, setSplit] = useState<Split | null>(null);
  const [err, setErr] = useState('');
  const [pk, setPk] = useState<PeriodKey>('d30');
  const [own, setOwn] = useState({ from: '', to: '' });
  const period = periodOf(pk, new Date(), own);

  useEffect(() => {
    fetch('/api/leads.php', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`заявки: сервер ответил ${r.status}`))))
      .then((d) => setLeads((d.leads || []).map(fromServer)))
      .catch((e) => { setErr(String(e.message || e)); setLeads([]); });
  }, []);
  useEffect(() => {
    setSplit(null);
    const q = new URLSearchParams({ from: period.from || '2020-01-01', ...(period.to ? { to: period.to } : {}) });
    fetch(`/api/events.php?${q}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`счётчик: сервер ответил ${r.status}`))))
      .then((d) => setSplit(d.split || { b24: { channels: {}, pages: {} }, phone: { channels: {}, pages: {} }, msg: { channels: {}, pages: {} } }))
      .catch((e) => setErr(String(e.message || e)));
  }, [period.from, period.to]);

  const forms = (leads || []).filter((l) => inPeriod(l, period));
  const cnt: Record<Kind, number> = {
    form: forms.length,
    b24: split ? Object.values(split.b24.channels).reduce((s, v) => s + v, 0) : 0,
    phone: split ? Object.values(split.phone.channels).reduce((s, v) => s + v, 0) : 0,
    msg: split ? Object.values(split.msg.channels).reduce((s, v) => s + v, 0) : 0,
  };
  const total = KINDS.reduce((s, k) => s + cnt[k], 0);

  // Каналы × виды действий: строка канала – заявки с сайта, виджет, звонки, мессенджеры, всего.
  const byCh: Record<Kind, Record<string, number>> = {
    form: count(forms.map((l) => l.channel)),
    b24: split?.b24.channels || {}, phone: split?.phone.channels || {}, msg: split?.msg.channels || {},
  };
  const chans = [...new Set(KINDS.flatMap((k) => Object.keys(byCh[k])))]
    .map((c) => ({ c, v: KINDS.map((k) => byCh[k][c] || 0) }))
    .map((x) => ({ ...x, all: x.v.reduce((s, v) => s + v, 0) }))
    .sort((a, b) => b.all - a.all);

  // «Прямо сейчас» – независимо от выбранного периода (правило 08.11.2026).
  const today = minskDay(new Date());
  const all = leads || [];
  const live = {
    today: all.filter((l) => minskDay(l.createdAt) === today).length,
    yesterday: all.filter((l) => minskDay(l.createdAt) === periodOf('yesterday').from).length,
    week: all.filter((l) => inPeriod(l, periodOf('d7'))).length,
    last: all.reduce((m, l) => (l.createdAt > m ? l.createdAt : m), ''),
  };

  return (
    <section class="panel acts" id="actions">
      <h2>Целевые действия</h2>
      {leads && all.length > 0 && (
        <p class="acts-live"><b>Заявки с сайта, прямо сейчас:</b> сегодня {n(live.today)} · вчера {n(live.yesterday)} · за 7 дней {n(live.week)} · всего {n(all.length)}{live.last ? ` · последняя ${dtShort(live.last)}` : ''}</p>
      )}
      <div class="controls">
        <span class="lbl">Период:</span>
        <div class="seg" role="group" aria-label="Период целевых действий">
          {(['today', 'yesterday', 'd7', 'd30', 'month', 'prev', 'all', 'custom'] as PeriodKey[]).map((k) => (
            <button type="button" aria-pressed={pk === k} onClick={() => {
              if (k === 'custom' && !own.from && !own.to) { const p = periodOf(pk === 'all' ? 'd30' : pk); setOwn({ from: p.from, to: p.to }); }
              setPk(k);
            }}>{PERIOD_TITLE[k]}</button>
          ))}
        </div>
        {pk === 'custom' && <span class="acts-dates">
          <input type="date" aria-label="С какого дня" value={own.from} max={today} onInput={(e) => setOwn({ ...own, from: (e.target as HTMLInputElement).value })} />
          <span class="meta">–</span>
          <input type="date" aria-label="По какой день" value={own.to} max={today} onInput={(e) => setOwn({ ...own, to: (e.target as HTMLInputElement).value })} />
        </span>}
        <span class="meta">{periodLabel(period)}</span>
      </div>
      {err && <p class="err" role="alert">Не всё загрузилось: {err}.</p>}

      <div class="kpis acts-kpis" aria-label="Целевые действия за период">
        <div class="kpi kpi--main"><span class="kpi__label">Целевые действия</span><span class="kpi__value">{leads && split ? n(total) : '…'}</span></div>
        {KINDS.map((k) => <div class="kpi"><span class="kpi__label">{TITLE[k]}</span><span class="kpi__value">{(k === 'form' ? leads : split) ? n(cnt[k]) : '…'}</span></div>)}
      </div>
      <p class="sub">Заявки с сайта – из базы кабинета, прямо сейчас (канал – как в разделе «Заявки»). Виджет Битрикс24, звонки
        (нажали на номер) и мессенджеры (Telegram, WhatsApp, Viber) – наш счётчик сайта: считает всех, без cookie. Канал у них
        пишется с 14.12.2026, раньше – «Канал не записан». Метрика ниже видит только согласившихся на cookie, поэтому её цифры меньше.</p>

      <h3 class="acts-h">Каналы: откуда пришли те, кто обратился</h3>
      {chans.length ? (
        <div class="tablewrap"><table>
          <thead><tr><th>Канал</th>{KINDS.map((k) => <th>{TITLE[k]}</th>)}<th>Всего</th></tr></thead>
          <tbody>{chans.map((x) => <tr><td>{x.c}</td>{x.v.map((v) => <td>{v ? n(v) : '–'}</td>)}<td><b>{n(x.all)}</b></td></tr>)}</tbody>
        </table></div>
      ) : <p class="sub">{leads && split ? 'За этот период обращений не было.' : 'Считаю…'}</p>}

      <details class="acts-d">
        <summary>{TITLE.form} – {n(cnt.form)}</summary>
        <p class="sub">Каждая заявка с форм и конфигураторов сайта, архив тоже. Канал – по метке входа, без неё – по сайту, с которого пришли.</p>
        <Table title="Откуда пришли" rows={sorted(byCh.form)} col="Заявок" />
        <Table title="Кампания" rows={sorted(count(forms.filter((l) => l.campaign).map((l) => l.campaign)))} col="Заявок" />
        <Table title="Страница формы" rows={sorted(count(forms.map((l) => pathOf(l.page))))} col="Заявок" />
      </details>
      {(['b24', 'phone', 'msg'] as const).map((k) => (
        <details class="acts-d">
          <summary>{TITLE[k]} – {split ? n(cnt[k]) : '…'}</summary>
          <p class="sub">{k === 'b24' ? 'Отправленные формы виджета Битрикс24: имя и телефон уходят прямо в CRM Битрикса, здесь – факт, канал и страница.'
            : k === 'phone' ? 'Нажатие на номер телефона в шапке, подвале и на страницах.' : 'Переход в Telegram, WhatsApp или Viber по кнопкам сайта.'}</p>
          <Table title="Откуда пришли" rows={sorted(split?.[k].channels || {})} />
          <Table title="Страница" rows={sorted(split?.[k].pages || {})} />
        </details>
      ))}
    </section>
  );
}
