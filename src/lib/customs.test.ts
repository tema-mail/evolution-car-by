// Проверка расчёта растаможки: node --test src/lib/customs.test.ts
// Ожидаемые суммы по ДВС и последовательным гибридам – 19.12.2026 с открытого
// калькулятора в топе Яндекса (autocom.by/calc, 60 расчётов). Электромобиль и
// утильсбор – по ГТК и постановлению № 195 (тот калькулятор их не обновил).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ageGroup, calcCustoms, convert, customsTotalByn, monthsSince, nearBoundary, parseNbrb, type AgeGroup, type Engine } from './customs.ts';

const AGES: Record<string, AgeGroup> = { 'less-3': 'upTo3', 'between-3-5': '3to5', 'more-5': 'over5' };

// [возраст, цена €, объём, тип, итог пошлин € без льготы]
const ETALON: Array<[string, number, number, Engine, number]> = [
  ['less-3', 7000, 1600, 'petrol', 4000],
  ['less-3', 20000, 1598, 'petrol', 9600],
  ['less-3', 60000, 1500, 'petrol', 28800],
  ['less-3', 100000, 2000, 'petrol', 48000],
  ['less-3', 200000, 3000, 'petrol', 96000],
  ['between-3-5', 7000, 1600, 'petrol', 4000],
  ['between-3-5', 20000, 1598, 'petrol', 3995],
  ['between-3-5', 60000, 1500, 'petrol', 2550],
  ['between-3-5', 100000, 2000, 'petrol', 5400],
  ['between-3-5', 200000, 3000, 'petrol', 9000],
  ['more-5', 7000, 1600, 'petrol', 5600],
  ['more-5', 20000, 1598, 'petrol', 5593],
  ['more-5', 60000, 1500, 'petrol', 4800],
  ['more-5', 100000, 2000, 'petrol', 9600],
  ['more-5', 200000, 3000, 'petrol', 15000],
  ['less-3', 7000, 1600, 'erev', 2660],
  ['less-3', 20000, 1598, 'erev', 7600],
  ['less-3', 60000, 1500, 'erev', 22800],
  ['between-3-5', 100000, 2000, 'erev', 38000],
  ['more-5', 200000, 3000, 'erev', 76000],
];

for (const [age, price, cc, engine, want] of ETALON) {
  test(`${engine} ${age} ${price} € ${cc} см³ = ${want} €`, () => {
    const r = calcCustoms({ engine, priceEur: price, cc, age: AGES[age], benefit140: false });
    assert.equal(Math.round(r.paymentsEur), want);
    const half = calcCustoms({ engine, priceEur: price, cc, age: AGES[age], benefit140: true });
    assert.ok(Math.abs(half.paymentsEur - want / 2) <= 1, `льгота 140: ${half.paymentsEur}`);
  });
}

test('дизель и гибрид PHEV считаются как бензин', () => {
  for (const engine of ['diesel', 'hybrid'] as Engine[]) {
    assert.equal(calcCustoms({ engine, priceEur: 20000, cc: 1598, age: '3to5', benefit140: false }).paymentsEur, 3995);
  }
});

test('электромобиль: 15 %, НДС 0 до 5 лет и 20 % старше', () => {
  const young = calcCustoms({ engine: 'electric', priceEur: 25000, cc: 0, age: '3to5', benefit140: false });
  assert.equal(young.dutyEur, 3750);
  assert.equal(young.vatEur, 0);
  const old = calcCustoms({ engine: 'electric', priceEur: 25000, cc: 0, age: 'over5', benefit140: false });
  assert.equal(old.vatEur, (25000 + 3750) * 0.2);
});

test('утильсбор и таможенный сбор', () => {
  assert.equal(calcCustoms({ engine: 'petrol', priceEur: 1, cc: 1, age: 'upTo3', benefit140: false }).utilByn, 624.92);
  const r = calcCustoms({ engine: 'petrol', priceEur: 1, cc: 1, age: 'over5', benefit140: true });
  assert.equal(r.utilByn, 1282.02);
  assert.equal(r.feeByn, 120);
  assert.equal(r.clearanceByn, 980);
});

test('границы стоимости и объёма включительно', () => {
  assert.equal(calcCustoms({ engine: 'petrol', priceEur: 8500, cc: 1000, age: 'upTo3', benefit140: false }).dutyEur, 4590);
  assert.equal(calcCustoms({ engine: 'petrol', priceEur: 1, cc: 1500, age: '3to5', benefit140: false }).dutyEur, 2550);
  assert.equal(calcCustoms({ engine: 'petrol', priceEur: 1, cc: 1501, age: '3to5', benefit140: false }).dutyEur, 3752.5);
});

test('возраст по дате выпуска', () => {
  const on = new Date(2026, 11, 19);
  assert.equal(ageGroup(monthsSince(2023, 12, on)), 'upTo3'); // 36 мес
  assert.equal(ageGroup(monthsSince(2023, 11, on)), '3to5'); // 37 мес
  assert.equal(ageGroup(monthsSince(2021, 12, on)), '3to5'); // 60 мес
  assert.equal(ageGroup(monthsSince(2021, 11, on)), 'over5');
  assert.ok(nearBoundary(monthsSince(2023, 12, on)));
  assert.ok(!nearBoundary(monthsSince(2025, 1, on)));
});

test('курсы НБРБ с учётом масштаба и пересчёт', () => {
  const rates = parseNbrb([
    { Cur_Abbreviation: 'EUR', Cur_Scale: 1, Cur_OfficialRate: 3.2553 },
    { Cur_Abbreviation: 'CNY', Cur_Scale: 10, Cur_OfficialRate: 4.5408 },
    { Cur_Abbreviation: 'KRW', Cur_Scale: 1000, Cur_OfficialRate: 2.2698 },
  ]);
  assert.equal(rates.CNY, 0.45408);
  assert.ok(Math.abs(convert(100000, 'CNY', 'EUR', rates) - 13948.95) < 0.01);
  assert.ok(Math.abs(convert(30_000_000, 'KRW', 'EUR', rates) - 20917.89) < 0.01);
});

test('пример VoltMotors 19.12: Zeekr 8X PHEV 2.0, 2026 – пошлина 37 179 BYN сходится только с льготой 140', () => {
  // Обратный счёт: 37 179 BYN / 3,2553 = 11 421 € = 24 % от ~47 588 € (≈ 47 600 $)
  const eur = 3.2553;
  const withBenefit = calcCustoms({ engine: 'hybrid', priceEur: 47588, cc: 1991, age: 'upTo3', benefit140: true });
  assert.ok(Math.abs(withBenefit.paymentsEur * eur - 37179) < 5);
  const noBenefit = calcCustoms({ engine: 'hybrid', priceEur: 47588, cc: 1991, age: 'upTo3', benefit140: false });
  assert.ok(Math.abs(noBenefit.paymentsEur * eur - 74358) < 10);
  // итог растаможки: платёж + 624,92 + 120 + 980
  assert.ok(Math.abs(customsTotalByn(withBenefit, eur) - (37179 + 624.92 + 120 + 980)) < 5);
});
