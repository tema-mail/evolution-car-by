/**
 * Цены Evolution Car для калькулятора привоза под модели (Артём 19.12.2026:
 * таможенный калькулятор – отдельно, как у всех; «наш калькулятор по привозу,
 * где мы уже цены все закладываем, – это другой»). Таможенный калькулятор
 * (src/lib/customs.ts, /customs-calculator/) эти цифры не показывает.
 */

/** Декларант, СВХ и ЭПТС одной суммой, BYN. Фиксированная цена, назвал Артём 19.12.2026 */
export const CLEARANCE_BYN = 980;

/** Подбор автомобиля, BYN: обычная цена и по акции (сроки акции – blackFriday в content/popups.ts) */
export const SELECTION_BYN = { base: 1500, promo: 10 };

/** Доставка до Минска по направлениям, $. null – заказчик ещё не дал цифру */
export const DELIVERY_USD: Record<string, number | null> = {
  china: null,
  korea: null,
  usa: null,
  europa: null,
  japan: null,
};
