#!/bin/zsh
# Заливка собранного сайта на виртуальный хостинг hoster.by.
#
# Было до 03.11.2026: VPS Beget, релизы каталогами и симлинк current. Хостинг
# сменился (Beget упал 02.11, домен переключён на hoster.by), и схема другая –
# сайт лежит одним каталогом ~/www/evolutioncar.by, релизов нет.
#
# Что НЕ трогаем при заливке, хотя оно лежит в том же каталоге:
#   /api/        – приёмник заявок server/lead.php, его в сборке нет. Слэш в
#                  начале обязателен: без него rsync исключал ЛЮБОЙ каталог с
#                  таким именем, и кабинетный admin/api/ на сервер не уезжал –
#                  заявки в кабинете отвечали 404 (найдено 08.11.2026);
#   .htaccess    – корневой из deploy/htaccess и admin/.htaccess с паролем
#                  кабинета. Оба кладутся отдельными командами, не из dist;
#   .well-known/ – проверки выпуска сертификата.
# Исключённое rsync не удаляет даже с --delete, поэтому заливка их не сносит.
#
# Соединение идёт через claude-vps: Imunify на хостинге банит адрес за частые
# запросы, и прямой ssh с мака отваливается. Если прямое соединение доступно,
# можно задать DEPLOY_DIRECT=1 и пойти без прыжка.
set -euo pipefail

HERE="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="$HOME/.config/hoster-by/dostup.env"

[[ -f "$ENV_FILE" ]] || { echo "нет $ENV_FILE – где доступы к хостингу?" >&2; exit 1; }
source "$ENV_FILE"
: "${SSH_LOGIN:?нет SSH_LOGIN в dostup.env}"
: "${SSH_HOST:?нет SSH_HOST в dostup.env}"

KEY="${DEPLOY_KEY:-$HOME/.ssh/hoster_by_ed25519}"
[[ -f "$KEY" ]] || { echo "нет ключа $KEY" >&2; exit 1; }
[[ -d "$HERE/dist" ]] || { echo "нет $HERE/dist – сначала npm run build" >&2; exit 1; }

# Сборка без PUBLIC_SITE_URL ушла на бой (найдено 05.11.2026): canonical, sitemap,
# robots и разметка 457 файлов вели на зеркало tema-mail.github.io. Проверка здесь,
# а не только в release.sh, потому что заливка запускается и сама по себе.
# Исключение (28.11.2026): рендеры конфигураторов на карточках «Китай под заказ»
# (/kartochki/, /catalog/<марка>/<модель>/) берутся с tema-mail.github.io/<модель>-konfigurator/ –
# это картинки, не адрес сайта; ~9 000 файлов на хостинг не везём. Любое другое упоминание зеркала ловится.
if chuzhie=$(grep -rhoE 'tema-mail\.github\.io/?[A-Za-z0-9._-]*|xn--80agnajes3a' "$HERE/dist" 2>/dev/null \
    | grep -vE '^tema-mail\.github\.io/[a-z0-9-]+-konfigurator$'); then
  echo "НЕ ЗАЛИВАЮ: в сборке чужой домен, упоминаний: $(echo "$chuzhie" | wc -l | tr -d ' ') ($(echo "$chuzhie" | sort -u | head -3 | tr '\n' ' ')). Собирать через zsh deploy/release.sh" >&2
  exit 1
fi

# Вес картинок. Найдено 07.11.2026: PageSpeed дал 31 балл на телефоне, потому
# что картинки при переносе с Тильды приехали в PNG в полном размере – 4,5 МБ
# на одной главной. Та же ошибка сидела и на втором сайте, значит ловить её
# должен шаг выкладки, а не вопрос владельца.
if ! node "$HERE/scripts/proverka-kartinok.mjs" "$HERE/dist"; then
  echo "НЕ ЗАЛИВАЮ: см. список выше. Собирать через zsh deploy/release.sh" >&2
  exit 1
fi

REMOTE="$SSH_LOGIN@$SSH_HOST"
ROOT="www/evolutioncar.by"

# Прыжок на хостинг. Imunify на hoster.by банит адрес за частые запросы, и
# прямой ssh с мака отваливается – поэтому идём через промежуточный сервер.
# Серверов два: если claude-vps лежит (так было 10.11.2026, и выкладка встала
# на сутки), пробуем firstvds-msk. DEPLOY_DIRECT=1 – идти напрямую, когда бана нет.
pick_jump() {
  for host in claude-vps firstvds-msk; do
    if ssh -o ConnectTimeout=12 -o BatchMode=yes "$host" true 2>/dev/null; then
      echo "$host"
      return 0
    fi
  done
  return 1
}

if [[ "${DEPLOY_DIRECT:-}" == "1" ]]; then
  SSH_CMD="ssh -i $KEY -o ConnectTimeout=30"
else
  JUMP="${DEPLOY_JUMP:-$(pick_jump || true)}"
  if [[ -z "$JUMP" ]]; then
    echo "НЕ ЗАЛИВАЮ: ни claude-vps, ни firstvds-msk не отвечают, а напрямую хостинг" >&2
    echo "не пускает (Imunify). Поднимите любой из серверов или задайте DEPLOY_JUMP." >&2
    exit 1
  fi
  echo "   иду через $JUMP"
  SSH_CMD="ssh -J $JUMP -i $KEY -o ConnectTimeout=30"
fi

echo "заливаю сайт на $SSH_HOST"
# /ec-receipts.php – сверка заявок с Битриксом для дашборда аналитика (оба сайта,
# библиотека ~/ec-delivery/ вне каталога сайта). В сборке его нет, поэтому без
# исключения --delete сносил его при каждой выкладке (19.12.2026 снесла выкладка
# калькулятора). Кладётся отдельной командой ниже, из server/ec-receipts.php.
rsync -az --delete -e "$SSH_CMD" \
  --exclude='/api/' --exclude='/ec-receipts.php' --exclude='.htaccess' --exclude='.well-known/' \
  --exclude='/admin/_astro' --exclude='/admin/favicon-32.png' \
  "$HERE/dist/" "$REMOTE:~/$ROOT/"

# Конфиг веб-сервера генерируется из карты миграции и лежит в репозитории
# отдельно: в dist его класть нельзя, иначе карта всех старых адресов утечёт
# наружу по /.htaccess. Права строго 644 – при 600 Apache отдаёт 403.
if [[ -f "$HERE/deploy/htaccess" ]]; then
  echo "кладу конфиг веб-сервера"
  rsync -az -e "$SSH_CMD" "$HERE/deploy/htaccess" "$REMOTE:~/$ROOT/.htaccess"
  eval "$SSH_CMD $REMOTE 'chmod 644 ~/$ROOT/.htaccess'"
fi

# Кабинет открыт на поддомене admin.evolutioncar.by, а это символическая
# ссылка на подкаталог admin/. Значит /_astro/… с поддомена ищется ВНУТРИ
# admin/, где его нет, и скрипты отдавали 404: страницы приходили, а экраны
# не оживали – бесконечное «Загружаем заявки…» (найдено 08.11.2026).
# Лечится ссылками на общие файлы сайта; дублировать их заливкой незачем.
# В rsync они исключены выше, иначе --delete сносил бы их при каждой выкладке.
echo "проверяю ссылки на общие файлы кабинета"
eval "$SSH_CMD $REMOTE 'cd ~/$ROOT/admin && ln -sfn ../_astro _astro && ln -sfn ../favicon-32.png favicon-32.png && ls -ld _astro | cut -c1-20'"

# Приёмник заявок на PHP: Node на виртуальном хостинге нет, server/lead.mjs
# здесь не работает. Заливаем только если файл изменился – у него рядом лежит
# error_log, который сносить не нужно.
if [[ -f "$HERE/server/lead.php" ]]; then
  echo "кладу приёмник заявок"
  rsync -az -e "$SSH_CMD" "$HERE/server/lead.php" "$REMOTE:~/$ROOT/api/lead.php"
fi

# Приёмник отдаёт заявки в Битрикс через общую очередь аналитика ~/ec-delivery/
# (delivery.php, receipts.php, ключ проверки подписи, очередь) – она лежит вне
# сайтов и заливкой не трогается. Без неё новый lead.php не отправит заявку в CRM,
# поэтому проверяем до заливки сверки.
if [[ -f "$HERE/server/ec-receipts.php" ]]; then
  eval "$SSH_CMD $REMOTE 'test -f ~/ec-delivery/delivery.php && test -f ~/ec-delivery/receipts.php'" \
    || { echo "ВНИМАНИЕ: на хостинге нет ~/ec-delivery/ – заявки не уйдут в Битрикс, звать аналитика" >&2; exit 1; }
  echo "кладу сверку заявок с Битриксом"
  rsync -az -e "$SSH_CMD" "$HERE/server/ec-receipts.php" "$REMOTE:~/$ROOT/ec-receipts.php"
  eval "$SSH_CMD $REMOTE 'chmod 644 ~/$ROOT/ec-receipts.php'"
fi

echo "готово"
