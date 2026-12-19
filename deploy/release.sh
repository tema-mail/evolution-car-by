#!/bin/zsh
# Выкладка боевого сайта целиком: сборка → замок на кабинет → заливка.
#
#   zsh deploy/release.sh
#
# Почему скриптом, а не руками: 28.10.2026 кабинет ушёл на боевой открытым –
# в выкладке руками пропустили шаг scripts/lock-admin.mjs, и admin.evolutioncar.by
# отдавал все разделы без пароля. Здесь шаг пропустить нельзя: без учётных
# данных замок падает, и заливка не начинается.
#
# Правилась карта миграции – сначала пересобрать конфиг, он уйдёт при заливке:
#   node scripts/gen-redirects.mjs htaccess > deploy/htaccess
#   node scripts/gen-pereezd.mjs      (отчёт о переезде – в репо seo-razbory,
#                                      на боевом домене его не держим)
#
# С 03.11.2026 сайт на виртуальном хостинге hoster.by, не на VPS Beget.
# Кабинет там закрыт паролем Apache (admin/.htaccess + .htpasswd вне каталога
# сайта), а не замком на странице – поэтому scripts/lock-admin.mjs здесь не
# зовётся, а закрытость проверяется живым запросом после заливки.
set -euo pipefail
HERE="$(cd "$(dirname "$0")/.." && pwd)"
cd "$HERE"

export PATH="$HOME/.local/node/bin:$PATH"
# Без этого адреса sitemap и canonical уедут на зеркало tema-mail.github.io.
export PUBLIC_SITE_URL="${PUBLIC_SITE_URL:-https://evolutioncar.by}"

# Сверка с боевым. 03.12.2026 выкладка из копии, отставшей на 40+ коммитов,
# откатила сайт: пропали карточки, акция «Чёрная пятница» и правки других чатов
# (ветки prod, karty-kitay, chernaya-pyatnica живут параллельно). Каждая
# выкладка кладёт на сайт build-commit.txt; если коммита с боевого нет в
# собираемой версии – значит, мы затрём чужую работу, и заливки не будет.
# Сверка и проверки – через тот же сервер, что и заливка: 14.12.2026 hoster.by закрыл адрес claude-vps,
# заливка шла через DEPLOY_JUMP=firstvds-msk, а проверки по-прежнему ходили на claude-vps и молча
# пропускали сверку с боевым.
CHECK_HOST="${DEPLOY_JUMP:-claude-vps}"
echo "0/4 сверка с боевым (через $CHECK_HOST)"
if [[ "${DEPLOY_DIRECT:-}" == "1" ]]; then
  zhivoy=$(curl -s --max-time 20 "$PUBLIC_SITE_URL/build-commit.txt" 2>/dev/null || true)
else
  zhivoy=$(ssh -o ConnectTimeout=25 "$CHECK_HOST" "curl -s --max-time 20 '$PUBLIC_SITE_URL/build-commit.txt'" 2>/dev/null || true)
fi
zhivoy=$(print -r -- "$zhivoy" | head -1 | tr -dc '0-9a-f' | cut -c1-40)
if [[ ${#zhivoy} -eq 40 ]]; then
  git fetch -q --all 2>/dev/null || true
  git cat-file -e "$zhivoy^{commit}" 2>/dev/null \
    || { echo "   НЕ ВЫКЛАДЫВАЮ: на боевом коммит ${zhivoy:0:7}, его нет в этой копии – git fetch и встать на ветку с ним" >&2; exit 1; }
  git merge-base --is-ancestor "$zhivoy" HEAD \
    || { echo "   НЕ ВЫКЛАДЫВАЮ: на боевом ${zhivoy:0:7}, а в сборке его нет – затрём чужую работу. Ветки с ним: $(git branch -a --contains "$zhivoy" | tr -d ' *' | tr '\n' ' ')" >&2; exit 1; }
  echo "   на боевом ${zhivoy:0:7}, он входит в сборку"
else
  echo "   метки build-commit.txt на боевом нет – сверку пропускаю (после этой выкладки появится)"
fi

echo "1/4 сборка ($PUBLIC_SITE_URL)"
npm run build
git rev-parse HEAD > dist/build-commit.txt

echo "2/4 проверки перед заливкой"
fail() { echo "   НЕ ВЫКЛАДЫВАЮ: $1" >&2; exit 1; }

grep -q "<loc>$PUBLIC_SITE_URL/" dist/sitemap.xml \
  || fail "в карте сайта чужой домен"
[[ -f dist/admin/index.html ]] \
  || fail "в сборке нет кабинета"
[[ -f deploy/htaccess ]] \
  || fail "нет deploy/htaccess – собрать: node scripts/gen-redirects.mjs htaccess > deploy/htaccess"
pages=$(find dist -name index.html | wc -l | tr -d ' ')
[[ "$pages" -gt 400 ]] || fail "страниц всего $pages – похоже на неполную сборку"
python3 scripts/ssylki-razresheny.py dist \
  || fail "на сайте чужие ссылки – можно только госисточники (правило Артёма 18.12.2026)"
echo "   страниц: $pages, кабинет в сборке есть, домен в карте сайта свой"

echo "3/4 заливка"
zsh deploy/upload.sh

echo "4/4 проверка живого сайта"
# Проверяем снаружи, а не по коду ответа заливки: заливка может пройти, а сайт
# отдавать старое или кабинет оказаться открытым. С мака hoster.by не всегда
# доступен (Imunify), поэтому запросы идут с claude-vps.
check() {
  ssh -o ConnectTimeout=25 "$CHECK_HOST" \
    "curl -s -o /dev/null -w '%{http_code}' --max-time 20 '$1'" 2>/dev/null
}
main_code=$(check "https://evolutioncar.by/")
admin_code=$(check "https://admin.evolutioncar.by/")
echo "   главная: $main_code, кабинет без пароля: $admin_code"
[[ "$main_code" == "200" ]] || fail "главная отдаёт $main_code"
[[ "$admin_code" == "401" ]] || fail "кабинет отдаёт $admin_code вместо 401 – он открыт"

# Коды не видят чужой домен: зеркало в canonical и sitemap тоже отвечает 200.
SITE_HOST="https://evolutioncar.by"
page() {
  ssh -o ConnectTimeout=25 "$CHECK_HOST" "curl -s --max-time 25 '$1'" 2>/dev/null
}
proverit_domen() {  # главная и sitemap: только боевой домен
  local glavnaya="$1" karta="$2"
  [[ "$glavnaya" == *"rel=\"canonical\" href=\"$SITE_HOST/\""* ]] || { echo "canonical главной не на боевом домене"; return 1; }
  local vsego svoih
  vsego=$(print -r -- "$karta" | grep -c '<loc>' || true)
  svoih=$(print -r -- "$karta" | grep -c "<loc>$SITE_HOST/" || true)
  [[ "$vsego" -gt 0 && "$vsego" == "$svoih" ]] || { echo "в карте сайта своих адресов $svoih из $vsego"; return 1; }
}
oshibka=$(proverit_domen "$(page "$SITE_HOST/")" "$(page "$SITE_HOST/sitemap.xml")") || fail "$oshibka"
echo "   canonical главной и карта сайта на боевом домене"
echo "готово: сайт жив, кабинет закрыт"
