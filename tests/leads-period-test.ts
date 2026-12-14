// Период заявок: node --experimental-strip-types tests/leads-period-test.ts
import { periodOf, inPeriod, periodLabel, minskDay } from '../src/islands/admin/leads-model.ts';
let bad = 0, n = 0;
const eq = (name: string, a: unknown, b: unknown) => { n++; const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) bad++; console.log(ok ? 'ok ' : 'FAIL', name, ok ? '' : `${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`); };
const now = new Date('2026-12-14T10:00:00+03:00');
const L = (at: string) => ({ createdAt: at } as any);
eq('сегодня', periodOf('today', now), { key: 'today', from: '2026-12-14', to: '2026-12-14' });
eq('вчера', periodOf('yesterday', now), { key: 'yesterday', from: '2026-12-13', to: '2026-12-13' });
eq('7 дней', periodOf('d7', now), { key: 'd7', from: '2026-12-08', to: '2026-12-14' });
eq('30 дней', periodOf('d30', now), { key: 'd30', from: '2026-11-15', to: '2026-12-14' });
eq('этот месяц', periodOf('month', now), { key: 'month', from: '2026-12-01', to: '2026-12-14' });
eq('прошлый месяц', periodOf('prev', now), { key: 'prev', from: '2026-11-01', to: '2026-11-30' });
eq('прошлый месяц в январе', periodOf('prev', new Date('2027-01-05T12:00:00+03:00')), { key: 'prev', from: '2026-12-01', to: '2026-12-31' });
eq('свои даты наоборот', periodOf('custom', now, { from: '2026-12-10', to: '2026-12-01' }), { key: 'custom', from: '2026-12-01', to: '2026-12-10' });
eq('свои даты только от', periodOf('custom', now, { from: '2026-12-10', to: '' }), { key: 'custom', from: '2026-12-10', to: '' });
eq('всё время', periodOf('all', now), { key: 'all', from: '', to: '' });
// Заявка 23:30 по Минску 30.11 = 20:30 UTC – это ноябрь, не декабрь.
eq('день по Минску', minskDay('2026-11-30T20:30:00Z'), '2026-11-30');
eq('00:10 Минска – новый день', minskDay('2026-11-30T21:10:00Z'), '2026-12-01');
const dec = periodOf('month', now);
eq('граница: 30.11 23:30 Минск не в декабре', inPeriod(L('2026-11-30T20:30:00Z'), dec), false);
eq('граница: 01.12 00:10 Минск в декабре', inPeriod(L('2026-11-30T21:10:00Z'), dec), true);
eq('граница: сегодня 23:59 в периоде', inPeriod(L('2026-12-14T23:59:00+03:00'), dec), true);
eq('без границ – всё', inPeriod(L('2020-01-01T00:00:00Z'), periodOf('all', now)), true);
eq('подпись диапазона', periodLabel(dec), '01.12.2026–14.12.2026');
eq('подпись дня', periodLabel(periodOf('today', now)), '14.12.2026');
eq('подпись от', periodLabel({ key: 'custom', from: '2026-12-10', to: '' }), 'с 10.12.2026');
eq('подпись всё время', periodLabel(periodOf('all', now)), 'всё время');
console.log(`${n - bad}/${n}`); process.exit(bad ? 1 : 0);
