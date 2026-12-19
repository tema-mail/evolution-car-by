/**
 * Расчёт растаможки легкового авто физлицом в Беларуси.
 *
 * Чистый модуль без DOM: им пользуются калькулятор /customs-calculator/,
 * блоки «под ключ» в карточках моделей и тесты (customs.test.ts).
 *
 * Источники ставок (сверено 19.12.2026):
 * - единый таможенный платёж (ЕТП) для физлиц – решение Совета ЕЭК № 107,
 *   страница ГТК «Ввоз товаров для личного пользования с уплатой платежей»;
 * - электромобиль и последовательный гибрид – пошлина 15 % после исчерпания
 *   квоты (ГТК, 05.09.2026), НДС 20 %; электромобиль до 5 лет от НДС
 *   освобождён, последовательный гибрид – нет (с 01.01.2026);
 * - утилизационный сбор – постановление Совмина № 195 от 23.04.2026;
 * - таможенный сбор – указ № 443;
 * - возврат 50 % пошлин и налогов – указ № 140 в ред. указа № 188.
 * Логику и числа сверяли с открытыми калькуляторами в топе Яндекса
 * (60 контрольных расчётов совпали по ДВС и гибридам).
 */

export type Engine = 'petrol' | 'diesel' | 'hybrid' | 'erev' | 'electric';

export const ENGINE_LABELS: Record<Engine, string> = {
  petrol: 'Бензин',
  diesel: 'Дизель',
  hybrid: 'Гибрид или plug-in (PHEV)',
  erev: 'Последовательный гибрид (EREV)',
  electric: 'Электромобиль',
};

export const RATES_CHECKED = '19.12.2026';

/** Утилизационный сбор физлица, BYN: до 3 лет включительно и старше */
export const UTIL_BYN = { upTo3: 624.92, over3: 1282.02 };
/** Таможенный сбор за оформление, BYN */
export const FEE_BYN = 120;
/**
 * Декларант, СВХ и ЭПТС одной суммой, BYN. Фиксированная цена Evolution Car,
 * её назвал Артём 19.12.2026. Не госплатёж, но человек платит её вместе
 * с таможней, поэтому входит в итог растаможки – как у конкурентов.
 */
export const CLEARANCE_BYN = 980;
/** Подбор автомобиля Evolution Car, BYN: обычная цена и по акции (сроки – blackFriday в content/popups.ts) */
export const SELECTION_BYN = { base: 1500, promo: 10 };
/** Пошлина и НДС для электромобилей и последовательных гибридов */
export const EV_DUTY = 0.15;
export const VAT = 0.2;

/** До 3 лет: процент от стоимости, но не меньше € за 1 см³ */
const NEW_TIERS: Array<{ upToEur: number; pct: number; minPerCc: number }> = [
  { upToEur: 8500, pct: 0.54, minPerCc: 2.5 },
  { upToEur: 16700, pct: 0.48, minPerCc: 3.5 },
  { upToEur: 42300, pct: 0.48, minPerCc: 5.5 },
  { upToEur: 84500, pct: 0.48, minPerCc: 7.5 },
  { upToEur: 169000, pct: 0.48, minPerCc: 15 },
  { upToEur: Infinity, pct: 0.48, minPerCc: 20 },
];

/** Старше 3 лет: € за 1 см³ по объёму; [до объёма, 3–5 лет, старше 5] */
const CC_TIERS: Array<[number, number, number]> = [
  [1000, 1.5, 3],
  [1500, 1.7, 3.2],
  [1800, 2.5, 3.5],
  [2300, 2.7, 4.8],
  [3000, 3, 5],
  [Infinity, 3.6, 5.7],
];

export const NEW_TIERS_TABLE = NEW_TIERS;
export const CC_TIERS_TABLE = CC_TIERS;

export type AgeGroup = 'upTo3' | '3to5' | 'over5';

export const AGE_LABELS: Record<AgeGroup, string> = {
  upTo3: 'до 3 лет',
  '3to5': 'от 3 до 5 лет',
  over5: 'старше 5 лет',
};

/** Полных месяцев от даты выпуска до даты оформления */
export function monthsSince(year: number, month: number, on: Date): number {
  return (on.getFullYear() - year) * 12 + (on.getMonth() + 1 - month);
}

/**
 * Возрастная группа по дате выпуска. «До 3 лет включительно» – не больше
 * 36 месяцев, «от 3 до 5» – не больше 60. Возраст считают от даты
 * производства, а не от первой регистрации.
 */
export function ageGroup(months: number): AgeGroup {
  if (months <= 36) return 'upTo3';
  if (months <= 60) return '3to5';
  return 'over5';
}

/** Ближе месяца к границе группы – группу надо проверить по VIN */
export function nearBoundary(months: number): boolean {
  return [36, 60].some((b) => Math.abs(months - b) <= 1);
}

export interface CustomsInput {
  engine: Engine;
  /** Таможенная стоимость, € */
  priceEur: number;
  /** Объём двигателя, см³ (у электромобиля не нужен) */
  cc: number;
  age: AgeGroup;
  /** Льгота по указу № 140: возврат 50 % пошлин и налогов */
  benefit140: boolean;
}

export interface CustomsResult {
  /** Как считали – для строки под итогом */
  method: string;
  /** Пошлина (ЕТП или 15 %), € */
  dutyEur: number;
  /** НДС, € */
  vatEur: number;
  /** Скидка по указу № 140, € (отрицательная или 0) */
  benefitEur: number;
  /** Пошлины и налоги к оплате, € */
  paymentsEur: number;
  utilByn: number;
  feeByn: number;
  /** Декларант, СВХ, ЭПТС, BYN */
  clearanceByn: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function etp(priceEur: number, cc: number, age: AgeGroup): { eur: number; method: string } {
  if (age === 'upTo3') {
    const t = NEW_TIERS.find((x) => priceEur <= x.upToEur)!;
    const byPct = priceEur * t.pct;
    const byCc = cc * t.minPerCc;
    return byCc > byPct
      ? { eur: byCc, method: `${String(t.minPerCc).replace('.', ',')} € за 1 см³ (минимум выше ${Math.round(t.pct * 100)} % от стоимости)` }
      : { eur: byPct, method: `${Math.round(t.pct * 100)} % от стоимости` };
  }
  const row = CC_TIERS.find((x) => cc <= x[0])!;
  const perCc = age === '3to5' ? row[1] : row[2];
  return { eur: cc * perCc, method: `${String(perCc).replace('.', ',')} € за 1 см³` };
}

export function calcCustoms(i: CustomsInput): CustomsResult {
  let dutyEur = 0;
  let vatEur = 0;
  let method = '';
  if (i.engine === 'electric' || i.engine === 'erev') {
    dutyEur = i.priceEur * EV_DUTY;
    // Электромобиль до 5 лет от НДС освобождён, последовательный гибрид – нет
    const noVat = i.engine === 'electric' && i.age !== 'over5';
    vatEur = noVat ? 0 : (i.priceEur + dutyEur) * VAT;
    method = noVat ? 'пошлина 15 %, НДС 0 % (электромобиль до 5 лет)' : 'пошлина 15 % + НДС 20 %';
  } else {
    const r = etp(i.priceEur, i.cc, i.age);
    dutyEur = r.eur;
    method = `единый платёж: ${r.method}`;
  }
  const gross = dutyEur + vatEur;
  const benefitEur = i.benefit140 ? -gross / 2 : 0;
  return {
    method,
    dutyEur: round2(dutyEur),
    vatEur: round2(vatEur),
    benefitEur: round2(benefitEur),
    paymentsEur: round2(gross + benefitEur),
    utilByn: i.age === 'upTo3' ? UTIL_BYN.upTo3 : UTIL_BYN.over3,
    feeByn: FEE_BYN,
    clearanceByn: CLEARANCE_BYN,
  };
}

/** Курсы НБРБ: сколько BYN за 1 единицу валюты */
export type Rates = Record<string, number>;

export const CURRENCIES: Array<{ code: string; label: string }> = [
  { code: 'USD', label: '$ доллар' },
  { code: 'EUR', label: '€ евро' },
  { code: 'CNY', label: '¥ юань' },
  { code: 'KRW', label: '₩ вона' },
  { code: 'JPY', label: '¥ иена' },
  { code: 'BYN', label: 'BYN' },
];

export function toByn(amount: number, cur: string, rates: Rates): number {
  if (cur === 'BYN') return amount;
  const r = rates[cur];
  if (!r) throw new Error(`нет курса ${cur}`);
  return amount * r;
}

export function convert(amount: number, from: string, to: string, rates: Rates): number {
  const byn = toByn(amount, from, rates);
  return to === 'BYN' ? byn : byn / rates[to];
}

/** Ответ api.nbrb.by/exrates/rates → курсы за 1 единицу */
export function parseNbrb(list: Array<{ Cur_Abbreviation: string; Cur_Scale: number; Cur_OfficialRate: number }>): Rates {
  const out: Rates = {};
  for (const x of list) out[x.Cur_Abbreviation] = x.Cur_OfficialRate / x.Cur_Scale;
  return out;
}

/**
 * Стоимость доставки до Минска по направлениям, $. Пока заказчик не дал
 * цифры, тут null – и калькулятор показывает машину, таможню и подбор,
 * а доставку обещает назвать в расчёте менеджера.
 */
export const TURNKEY: { delivery: Record<string, number | null> } = {
  delivery: { china: null, korea: null, usa: null, europa: null, japan: null },
};

/** Растаможка к оплате, BYN: платежи по курсу € + утильсбор + таможенный сбор + декларант/СВХ/ЭПТС */
export function customsTotalByn(c: CustomsResult, eurByn: number): number {
  return c.paymentsEur * eurByn + c.utilByn + c.feeByn + c.clearanceByn;
}

export const DIRECTIONS: Array<{ code: string; label: string; from: string; currency: string }> = [
  { code: 'china', label: 'Китай', from: 'из Китая', currency: 'CNY' },
  { code: 'korea', label: 'Корея', from: 'из Кореи', currency: 'KRW' },
  { code: 'usa', label: 'США', from: 'из США', currency: 'USD' },
  { code: 'europa', label: 'Европа', from: 'из Европы', currency: 'EUR' },
  { code: 'japan', label: 'Япония', from: 'из Японии', currency: 'JPY' },
];
