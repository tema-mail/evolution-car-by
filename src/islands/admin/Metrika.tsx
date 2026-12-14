// «Метрика и каналы» кабинета Evolution Car – раздел эталона EV SIBIR один в один (Артём 14.12.2026: «у нас стандарт
// же есть»; память feedback-metrika-v-kazhdom-lk, admin-builder etalony.md). Разметку всех вкладок рисует код EV
// (analytics/metrika_ev.py поверх ~/Documents/ev-sibir/server) раз в сутки; кабинет берёт готовое через
// /api/report.php?name=metrika-ev тем же входом, что весь кабинет. Всё из API Метрики экранировано там (metrika_view, E()).
// Над разделом – «Целевые действия» из базы заявок и своего счётчика (Actions.tsx, ставит metrika.astro): живые, без суточного сбора.
// Открывается сразу: последний итог лежит в браузере, с сервером сверяемся в фоне (правило 11.12.2026).
import { useEffect, useRef, useState } from 'preact/hooks';

const API = '/api/report.php?name=metrika-ev';
const CACHE = 'evby_metrika_ev';
type Live = { fetched_at?: string; last_error?: string | null; errors?: string[]; views: Record<string, string> };

const keyOf = (q: URLSearchParams) =>
  q.get('v') === 'cmp' || (!q.get('v') && q.get('c')) ? 'cmp:' + (q.get('c') || 'yoy') : 'ind:' + (q.get('p') || 'month');

const cached = (): Live | null => {
  try { return JSON.parse(localStorage.getItem(CACHE) || 'null'); } catch { return null; }
};

export default function Metrika() {
  const [data, setData] = useState<Live | null>(cached);
  const [note, setNote] = useState('');
  const [view, setView] = useState(() => keyOf(new URLSearchParams(location.search)));
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(API, { cache: 'no-store' });
        if (res.status === 401) return setNote('Вход в кабинет устарел – нажмите «Выйти» и войдите снова.');
        if (res.status === 404) return setNote('Отчёт Метрики ещё не собран: он собирается раз в сутки, в 07:30 по Минску.');
        if (!res.ok) return setNote(`Сервер ответил ${res.status}. Показаны сохранённые цифры.`);
        const d: Live = await res.json();
        if (!d.views || !Object.keys(d.views).length) return setNote('Отчёт Метрики пустой – причина в журнале сбора.');
        try { localStorage.setItem(CACHE, JSON.stringify(d)); } catch { /* место в браузере кончилось – не страшно */ }
        setNote('');
        setData(d);
      } catch {
        setNote('Сервер не ответил. Показаны сохранённые цифры.');
      }
    })();
  }, []);

  // вкладки EV – ссылки /admin/metrika?…; переключаем без перезагрузки, адрес в строке меняем
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.('a');
      const href = a?.getAttribute('href') || '';
      if (href.startsWith('/admin/metrika')) {
        e.preventDefault();
        const q = new URLSearchParams(href.split('?')[1] || '');
        const k = keyOf(q);
        if (data?.views[k]) { setView(k); history.replaceState(null, '', '?' + q.toString()); }
      } else if (href.startsWith('#')) {
        const t = el.querySelector(href);
        if (t) { e.preventDefault(); t.scrollIntoView({ behavior: 'smooth' }); }
      }
    };
    el.addEventListener('click', onClick);
    return () => el.removeEventListener('click', onClick);
  }, [data]);

  const html = data ? data.views[view] || data.views['ind:month'] || '' : '';
  return (
    <>
      {note && <p class={`mk-note${data ? '' : ' mk-note--solo'}`}>{note}</p>}
      {data?.last_error && <p class="mk-note">Последнее обновление не удалось: {data.last_error}. Показаны прежние цифры.</p>}
      {/* разметка – из кода EV, всё из API там экранировано */}
      <div ref={box} class="mk-host" dangerouslySetInnerHTML={{ __html: html }} />
      {!data && !note && <p class="mk-note mk-note--solo">Загружаю Метрику…</p>}
    </>
  );
}
