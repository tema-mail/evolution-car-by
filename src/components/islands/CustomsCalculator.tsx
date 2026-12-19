import { useEffect, useMemo, useState } from 'preact/hooks';
import LeadForm from './LeadForm';
import {
  AGE_LABELS,
  CURRENCIES,
  DIRECTIONS,
  ENGINE_LABELS,
  RATES_CHECKED,
  SELECTION_BYN,
  TURNKEY,
  customsTotalByn,
  ageGroup,
  calcCustoms,
  convert,
  monthsSince,
  nearBoundary,
  parseNbrb,
  type Engine,
  type Rates,
} from '../../lib/customs';
import { blackFriday, blackFridayOn } from '../../content/popups';

export interface CalcPreset {
  car?: string;
  brand?: string;
  direction?: string;
  engine?: Engine;
  cc?: number;
  price?: number;
  currency?: string;
  year?: number;
  month?: number;
}

interface Props {
  /** Курсы НБРБ на день сборки – пока не пришли свежие из api.nbrb.by */
  rates: Rates;
  ratesDate: string;
  preset?: CalcPreset;
  /** compact – блок в карточке модели: без выбора направления */
  compact?: boolean;
  source?: string;
}

const fmt = (n: number) => Math.round(n).toLocaleString('ru-RU').replace(/,/g, ' ');
const MONTHS = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

export default function CustomsCalculator({ rates: initRates, ratesDate: initDate, preset = {}, compact = false, source = 'Калькулятор растаможки' }: Props) {
  const now = new Date();
  const [rates, setRates] = useState<Rates>(initRates);
  const [ratesDate, setRatesDate] = useState(initDate);
  const [direction, setDirection] = useState(preset.direction ?? 'china');
  const [currency, setCurrency] = useState(preset.currency ?? DIRECTIONS.find((d) => d.code === (preset.direction ?? 'china'))!.currency);
  const [price, setPrice] = useState(preset.price ? preset.price.toLocaleString('ru-RU').replace(/\s/g, ' ') : '');
  const [engine, setEngine] = useState<Engine>(preset.engine ?? 'petrol');
  const [cc, setCc] = useState(preset.cc ? String(preset.cc) : '');
  const [year, setYear] = useState(preset.year ?? now.getFullYear());
  const [month, setMonth] = useState(preset.month ?? Math.max(1, now.getMonth()));
  const [benefit, setBenefit] = useState(false);
  const [showLead, setShowLead] = useState(false);

  // Свежие курсы НБРБ: дневные + месячные (вона в дневных не публикуется)
  useEffect(() => {
    Promise.all(
      ['https://api.nbrb.by/exrates/rates?periodicity=0', 'https://api.nbrb.by/exrates/rates?periodicity=1'].map((u) =>
        fetch(u).then((r) => (r.ok ? r.json() : [])).catch(() => []),
      ),
    ).then(([daily, monthly]) => {
      const fresh = { ...parseNbrb(monthly), ...parseNbrb(daily) };
      if (fresh.EUR && fresh.USD) {
        setRates({ ...initRates, ...fresh });
        const d = (daily[0]?.Date ?? '').slice(0, 10).split('-').reverse().join('.');
        if (d) setRatesDate(d);
      }
    });
  }, []);

  const pickDirection = (code: string) => {
    setDirection(code);
    setCurrency(DIRECTIONS.find((d) => d.code === code)!.currency);
  };

  const months = monthsSince(year, month, now);
  const age = ageGroup(Math.max(0, months));
  const priceNum = Number(price.replace(/\s/g, '').replace(',', '.')) || 0;
  const ccNum = Number(cc) || 0;
  const needCc = engine !== 'electric' && engine !== 'erev';
  const ready = priceNum > 0 && (!needCc || ccNum > 0) && months >= 0 && Boolean(rates[currency] || currency === 'BYN');

  const promo = blackFridayOn(now.getTime());
  const res = useMemo(() => {
    if (!ready) return null;
    const priceEur = convert(priceNum, currency, 'EUR', rates);
    const c = calcCustoms({ engine, priceEur, cc: ccNum, age, benefit140: benefit });
    const eurByn = rates.EUR;
    const customsByn = customsTotalByn(c, eurByn);
    const carByn = priceEur * eurByn;
    const selectionByn = promo ? SELECTION_BYN.promo : SELECTION_BYN.base;
    const turnkeyUsd = TURNKEY.delivery[direction];
    const subtotalByn = carByn + customsByn + selectionByn;
    const totalByn = subtotalByn + (turnkeyUsd ?? 0) * rates.USD;
    return { c, priceEur, eurByn, customsByn, carByn, selectionByn, subtotalByn, turnkeyUsd, totalByn };
  }, [ready, priceNum, currency, engine, ccNum, age, benefit, direction, rates, promo]);

  const usd = (byn: number) => fmt(byn / rates.USD);
  const years = Array.from({ length: 12 }, (_, i) => now.getFullYear() - i);
  const dir = DIRECTIONS.find((d) => d.code === direction);
  const dirLabel = dir?.label ?? '';

  const summary = res
    ? [
        preset.car,
        !compact && dirLabel,
        ENGINE_LABELS[engine],
        needCc && `${ccNum} см³`,
        `${MONTHS[month - 1]} ${year}`,
        `${fmt(priceNum)} ${currency}`,
        benefit && 'льгота 140',
        `растаможка ≈ ${fmt(res.customsByn)} BYN`,
      ]
        .filter(Boolean)
        .join(' · ')
    : preset.car;

  return (
    <div class={`cc${compact ? ' cc--compact' : ''}`}>
      <div class="cc__form">
        {!compact && (
          <fieldset class="cc__field">
            <legend class="cc__label">Откуда везём</legend>
            <div class="cc__chips">
              {DIRECTIONS.map((d) => (
                <button type="button" class={`cc__chip${d.code === direction ? ' is-active' : ''}`} onClick={() => pickDirection(d.code)}>
                  {d.label}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        <label class="cc__field">
          <span class="cc__label">Цена машины у продавца</span>
          <span class="cc__row">
            <input
              class="cc__input"
              inputMode="decimal"
              placeholder="например, 150 000"
              value={price}
              onInput={(e) => {
                const el = e.target as HTMLInputElement;
                const digits = el.value.replace(/[^\d]/g, '').slice(0, 12);
                const pretty = digits ? Number(digits).toLocaleString('ru-RU').replace(/\s/g, ' ') : '';
                el.value = pretty;
                setPrice(pretty);
              }}
            />
            <select class="cc__select cc__select--cur" aria-label="Валюта" value={currency} onChange={(e) => setCurrency((e.target as HTMLSelectElement).value)}>
              {CURRENCIES.map((c) => (
                <option value={c.code}>{c.label}</option>
              ))}
            </select>
          </span>
          {currency !== 'EUR' && priceNum > 0 && rates[currency] && (
            <span class="cc__hint">≈ {fmt(convert(priceNum, currency, 'EUR', rates))} € по курсу НБРБ</span>
          )}
        </label>

        <label class="cc__field">
          <span class="cc__label">Двигатель</span>
          <select class="cc__select" value={engine} onChange={(e) => setEngine((e.target as HTMLSelectElement).value as Engine)}>
            {(Object.keys(ENGINE_LABELS) as Engine[]).map((k) => (
              <option value={k}>{ENGINE_LABELS[k]}</option>
            ))}
          </select>
          {engine === 'erev' && <span class="cc__hint">Lixiang, Zeekr 9X, Voyah Free и др.: колёса крутит только электромотор. Считаются не по объёму, а как товар: 15 % + НДС 20 %.</span>}
        </label>

        {needCc && (
          <label class="cc__field">
            <span class="cc__label">Объём двигателя, см³</span>
            <input class="cc__input" inputMode="numeric" placeholder="например, 1998" value={cc} onInput={(e) => setCc((e.target as HTMLInputElement).value.replace(/\D/g, ''))} />
          </label>
        )}

        <fieldset class="cc__field">
          <legend class="cc__label">Дата выпуска</legend>
          <span class="cc__row">
            <select class="cc__select" aria-label="Месяц выпуска" value={month} onChange={(e) => setMonth(Number((e.target as HTMLSelectElement).value))}>
              {MONTHS.map((m, i) => (
                <option value={i + 1}>{m}</option>
              ))}
            </select>
            <select class="cc__select" aria-label="Год выпуска" value={year} onChange={(e) => setYear(Number((e.target as HTMLSelectElement).value))}>
              {years.map((y) => (
                <option value={y}>{y}</option>
              ))}
            </select>
          </span>
          <span class="cc__hint">
            {months < 0 ? 'Дата ещё не наступила' : `Возраст для таможни: ${AGE_LABELS[age]}`}
            {months >= 0 && nearBoundary(months) && ' – на границе группы, проверим дату производства по VIN'}
          </span>
        </fieldset>

        <label class="cc__check">
          <input type="checkbox" checked={benefit} onChange={(e) => setBenefit((e.target as HTMLInputElement).checked)} />
          <span>
            Льгота 50 % по указу № 140
            <span class="cc__hint">многодетные семьи, инвалиды I–II группы, родители детей-инвалидов</span>
          </span>
        </label>
      </div>

      <div class="cc__result" aria-live="polite">
        {!res ? (
          <p class="cc__empty">Введите цену{needCc ? ' и объём' : ''} – посчитаем растаможку сразу.</p>
        ) : (
          <>
            <p class="cc__total-label">Растаможка</p>
            <p class="cc__total">
              {fmt(res.customsByn)} BYN <span>≈ {usd(res.customsByn)} $</span>
            </p>
            <ul class="cc__lines">
              <li>
                <span>{engine === 'electric' || engine === 'erev' ? 'Пошлина 15 %' : 'Единый платёж'}</span>
                <b>{fmt(res.c.dutyEur)} €</b>
              </li>
              {res.c.vatEur > 0 && (
                <li>
                  <span>НДС 20 %</span>
                  <b>{fmt(res.c.vatEur)} €</b>
                </li>
              )}
              {res.c.benefitEur < 0 && (
                <li class="is-benefit">
                  <span>Льгота по указу № 140</span>
                  <b>−{fmt(-res.c.benefitEur)} €</b>
                </li>
              )}
              <li>
                <span>Утилизационный сбор</span>
                <b>{res.c.utilByn.toLocaleString('ru-RU')} BYN</b>
              </li>
              <li>
                <span>Таможенный сбор</span>
                <b>{res.c.feeByn} BYN</b>
              </li>
              <li>
                <span>Декларант, СВХ, ЭПТС</span>
                <b>{res.c.clearanceByn} BYN</b>
              </li>
            </ul>
            <p class="cc__method">Как считали: {res.c.method}. Курс НБРБ на {ratesDate}: 1 € = {res.eurByn.toFixed(4)} BYN.</p>

            <div class="cc__turnkey">
              <p>
                <span>Подбор Evolution Car</span>
                <b>
                  {res.selectionByn} BYN{promo && <s class="cc__old"> {SELECTION_BYN.base}</s>}
                </b>
              </p>
              {promo && <p class="cc__promo">Акция: подбор за {SELECTION_BYN.promo} BYN при договоре до {blackFriday.to.slice(8, 10)}.{blackFriday.to.slice(5, 7)}</p>}
              <p>
                <span>Машина, растаможка и подбор</span>
                <b>{fmt(res.subtotalByn)} BYN ≈ {usd(res.subtotalByn)} $</b>
              </p>
              {res.turnkeyUsd != null ? (
                <p class="cc__turnkey-total">
                  <span>Под ключ в Минске с доставкой и оформлением</span>
                  <b>{fmt(res.totalByn)} BYN ≈ {usd(res.totalByn)} $</b>
                </p>
              ) : (
                <p class="cc__hint">
                  Доставку {compact ? '' : `${dir?.from ?? ''} `}до Минска назовём в расчёте – цена под ключ фиксируется в договоре до оплаты.
                </p>
              )}
            </div>

            {engine === 'electric' && (
              <p class="cc__note">Беспошлинная квота на электромобили на 2026 год исчерпана 5 сентября – считаем с пошлиной 15 %. Если ЕЭК откроет квоту на 2027 год, выйдет дешевле.</p>
            )}

            {!showLead ? (
              <button type="button" class="btn btn--block cc__cta" onClick={() => setShowLead(true)}>
                Получить точный расчёт под ключ
              </button>
            ) : (
              <div class="cc__lead">
                <p class="cc__lead-title">Пришлём смету по строкам в мессенджер</p>
                <LeadForm namePlaceholder="Ваше имя" phonePlaceholder="Телефон" cta="Отправить расчёт" success="Расчёт у менеджера – свяжемся в рабочее время." source={source} car={summary} brand={preset.brand} />
              </div>
            )}
          </>
        )}
        <p class="cc__disclaimer">Ставки сверены {RATES_CHECKED}. Точную сумму назначает таможня при оформлении.</p>
      </div>
    </div>
  );
}
