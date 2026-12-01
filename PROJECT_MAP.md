# Карта проекта – evolution-car-by

## Документация
- `AGENTS.md` – основная инструкция. Разделы: правила владельца для карточек (15.11), акция «Чёрная пятница» (01.12), карточки «Китай под заказ» (ветка `karty-kitay`), что где, стек, структура, запуск, что не доделано, ветка `preview` и техдолг, админка (MVP), конфигураторы, Google Ads, cookie и аналитика, кому приходят заявки, заявки в Битрикс24, где живёт сайт, правила, картинки webp, «Запомнить меня».
- `STYLE.md` – палитра и токены (Тильда → Figma → Zeekr). `docs/` – `sostoyanie.md`, `plan-evolution-car-by.md`, `google-ads.md`, `plan-blog-2026-11.csv`, `gen-plan-blog.py`, `dns/`, `marketing/`, `seo-migration/`.

## Страницы (`src/pages`)
- Главная и разделы: `index`, `about`, `contact`, `servis`, `portfolio`, `partneram`, `dlya-biznesa`, `dlya-taksoparkov`, `dostavka-i-rastamozhka`, `konfiguratory`, `rew`, `thank_page`, `404`.
- Динамические: `[city].astro` (города), `[direction].astro` (направления поставок), `[legal].astro` (юридические страницы).
- Каталог: `catalog/` – `lixiang`, `voyah`, `avatr`, `xiaomi`; отдельные карточки `lixiangl9.astro`, `su7-ultra.astro`, `su7-ultra-live.astro`.
- Блог: `blog/index`, `blog/[slug]`. Бренд: `logotip`, `hameleon`, `hameleon-logo`.
- Служебные: `sitemap.xml.ts`, `robots.txt.ts`, `llms.txt.ts`, `llms-full.txt.ts`, `feeds/google-ads.csv.ts`.
- Админка: `src/pages/admin/` (статическая, MVP). Версия v3 – только в ветке `preview` (`_v3.astro`, `sravnenie.astro`).

## Код
- `src/components/` – секции (акция «Чёрная пятница» – `v1/BlackFriday.astro`); `src/islands/` – интерактив; `src/layouts/`; `src/lib/`; `src/content/` – контент блога и карточек; `src/styles/`.
- `server/lead.php` – приёмник заявок на хостинге. `workers/` – воркеры. `analytics/` – аналитика. `admin/` – отдельная часть админки.

## Скрипты (`scripts/`)
- `gen-redirects.mjs` – карта 301 → `deploy/htaccess`; `gen-pereezd.mjs`; `karty/` – генераторы карточек моделей.
- Картинки: `v-webp.mjs`, `proverka-kartinok.mjs`, `shrifty-lokalno.mjs`. Админка: `admin-crypto.mjs`, `lock-admin.mjs`. Прочее: `check-phone.mjs`, `rebase-dist.mjs`.

## Выкладка (`deploy/`)
- `release.sh` – единственный правильный путь на боевой. Ещё: `htaccess`, `redirects.conf`, `push-redirects.sh`, `upload.sh`, `install.sh`, `nginx.conf`, `compose.yml`, `evolution-car.caddy`, `vypustit-ssl.py`, `otchety.sh`.
- Workflows: `.github/workflows/deploy.yml`, `preview-pages.yml`.

## Интеграции
- Заявки → приёмник на хостинге + Битрикс24 (вебхук; тему определяет `assignedFor()` по названию формы и адресу страницы). Google Ads – фид `feeds/google-ads.csv.ts`. Cookie и аналитика – по решению владельца 04.11.2026.
