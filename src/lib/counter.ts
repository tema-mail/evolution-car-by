/**
 * Свой счётчик целевых действий. Нужен потому, что Яндекс.Метрика видит
 * только тех, кто согласился на cookie, и занижает цифры (владелец 28.10.2026:
 * «по факту от и до всё считаем независимо от куки и метрики»).
 *
 * Что считаем:
 *   in    – вход на сайт (первая страница за сессию вкладки)
 *   pv    – просмотр страницы
 *   phone – нажали на номер телефона
 *   msg   – нажали на мессенджер (Telegram, WhatsApp, Viber)
 *   form  – отправлена наша форма
 *   b24   – отправлена форма в виджете Битрикс24 (тоже форма, владелец 28.10.2026)
 *
 * Человека не опознаём: ни cookie, ни идентификатора, ни профиля –
 * только факт действия и адрес страницы. Поэтому согласие не требуется.
 */
export type EventKind =
  | 'in'      // вход на сайт
  | 'pv'      // просмотр страницы
  | 'phone'   // нажали на номер
  | 'msg'     // нажали на мессенджер
  | 'open'    // открыли окно заявки – намерение, ещё не заявка
  | 'quiz'    // начали квиз
  | 'form'    // отправили нашу форму
  | 'b24';    // отправили форму в виджете Битрикс24

const ENDPOINT = '/api/ev';

/**
 * Цели Яндекс.Метрики под те же действия. Метрика считает только тех,
 * кто согласился на cookie, поэтому источник правды – свой счётчик,
 * а Метрика нужна, чтобы сравнивать и видеть разницу.
 */
const YM_GOAL: Partial<Record<EventKind, string>> = {
  phone: 'klik_telefon',
  msg: 'klik_messenger',
  form: 'zayavka',
  b24: 'zayavka',
};
const MESSENGERS = /^(https?:)?\/\/(t\.me|telegram\.me|web\.telegram\.org|wa\.me|api\.whatsapp\.com|web\.whatsapp\.com|viber\.com|invite\.viber\.com)/i;

/** Отправка «вдогонку»: не задерживает переход по ссылке и не роняет страницу. */
export function track(kind: EventKind, page = location.pathname): void {
  // В Метрику шлём параллельно: если человек не дал согласия, счётчика
  // просто нет, и это ожидаемо – свой счётчик посчитает его всё равно.
  const goal = YM_GOAL[kind];
  if (goal) {
    try {
      (window as unknown as { ym?: (...a: unknown[]) => void }).ym?.(98499004, 'reachGoal', goal);
    } catch {
      /* Метрика не обязана быть на странице */
    }
  }
  try {
    // Канал входа (то же название, что в заявке: «Google реклама», «Яндекс поиск»…) – из памяти
    // атрибуции сайта. Это не человек, а источник: без него у звонков и мессенджеров не видно,
    // с какого канала они пришли (владелец 14.12.2026: «разбивку по каналам, как в TEYES #actions»).
    let c = '';
    try { c = String((JSON.parse(localStorage.getItem('lead_attribution') || 'null') || {}).channel || '').slice(0, 60); } catch { c = ''; }
    const body = JSON.stringify({ k: kind, p: page.slice(0, 300), r: document.referrer.slice(0, 200), c });
    if (navigator.sendBeacon) {
      navigator.sendBeacon(ENDPOINT, new Blob([body], { type: 'application/json' }));
      return;
    }
    void fetch(ENDPOINT, { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'application/json' } });
  } catch {
    /* счётчик никогда не ломает страницу */
  }
}

export function initCounter(): void {
  try {
    const KEY = 'ec_seen';
    const first = !sessionStorage.getItem(KEY);
    if (first) {
      sessionStorage.setItem(KEY, '1');
      track('in');
    }
  } catch {
    track('in');
  }
  track('pv');

  // Телефон и мессенджеры: ловим на всплытии, чтобы поймать и клик по вложенной иконке.
  document.addEventListener(
    'click',
    (e) => {
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a) return;
      const href = a.getAttribute('href') || '';
      if (href.startsWith('tel:')) track('phone');
      else if (MESSENGERS.test(href)) track('msg');
    },
    true,
  );

  // Нажали кнопку заявки: само намерение, ещё до заполнения формы.
  // Владелец 28.10.2026: «когда только нажимается, тоже не собирается».
  document.addEventListener(
    'click',
    (e) => {
      const el = (e.target as Element | null)?.closest?.('[data-open]') as HTMLElement | null;
      if (el?.dataset.open === 'lead') track('open');
      else if (el?.dataset.open === 'quiz') track('quiz');
    },
    true,
  );

  // Форма в виджете Битрикс24: виджет шлёт своё событие при успешной отправке.
  // Нынешний виджет шлёт «b24:form:send:success» (пространство «b24:form» +
  // событие «send:success» в коде app.bundle Битрикса), старый – «onCrmFormSubmit».
  // До 03.12.2026 здесь ждали «b24:form:submit:success» – такого события нет,
  // и ни одна заявка из виджета не считалась ни у нас, ни в Метрике.
  for (const name of ['b24:form:send:success', 'onCrmFormSubmit']) {
    window.addEventListener(name, () => track('b24'));
  }
}
