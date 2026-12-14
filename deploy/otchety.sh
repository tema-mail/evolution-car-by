#!/bin/zsh
# Сбор отчётов кабинета и выкладка их на хостинг.
#
# Почему так, а не сбор прямо на хостинге: там нет ни Python с нужными
# библиотеками, ни ключей – и класть на общий хостинг токен Метрики и ключ
# Search Console незачем. Считаем на своей машине, на сервер уезжает только
# готовый json без секретов.
#
# Запуск: zsh deploy/otchety.sh [режим]   (по умолчанию daily – бесплатный)
#   daily – метрика, месяц запросов Google, позиции из уже собранного
#   serp  – ПЛАТНО: снимок выдачи Минска через XMLRiver (смета в выводе)
set -euo pipefail

HERE="$(cd "$(dirname "$0")/.." && pwd)"
MODE="${1:-daily}"
ENV_FILE="$HOME/.config/hoster-by/dostup.env"

[[ -f "$ENV_FILE" ]] || { echo "нет $ENV_FILE" >&2; exit 1; }
source "$ENV_FILE"
KEY="${DEPLOY_KEY:-$HOME/.ssh/hoster_by_ed25519}"

cd "$HERE/analytics"
[[ -d .venv ]] || { echo "нет .venv – python3 -m venv .venv && .venv/bin/pip install certifi cryptography" >&2; exit 1; }
# Своих корневых сертификатов у python на маке нет: без этого Метрика
# отвечает URLError, а не данными (найдено 08.11.2026).
export SSL_CERT_FILE="$(.venv/bin/python -c 'import certifi;print(certifi.where())')"

echo "собираю: $MODE"
if [[ "$MODE" == "serp" ]]; then
  .venv/bin/python collect.py serp --paid
  .venv/bin/python collect.py positions
else
  .venv/bin/python collect.py "$MODE"
fi
# «Метрика и каналы» – кодом эталона EV (Артём 14.12.2026: «у нас стандарт же есть»): out/metrika-ev.json.
# Сбой не валит остальные отчёты: прежний итог остаётся на хостинге, причина – в выводе и в last_error.
if [[ "$MODE" == "daily" || "$MODE" == "metrika" ]]; then
  .venv/bin/python metrika_ev.py || echo "Метрика (EV): сбор не удался – на хостинге остаётся прежний итог" >&2
fi

cd "$HERE"
echo "везу отчёты на хостинг"
SSH_CMD="ssh -J claude-vps -i $KEY -o ConnectTimeout=30"
[[ "${DEPLOY_DIRECT:-}" == "1" ]] && SSH_CMD="ssh -i $KEY -o ConnectTimeout=30"
# hoster.by через claude-vps иногда не отвечает («timed out during banner exchange», 14.12.2026),
# а частые соединения подряд его защита (Imunify) считает атакой и закрывает адрес claude-vps целиком –
# поэтому два соединения на запуск (заливка с mkdir внутри + одна проверка) и повтор через 5 минут.
# Сервер-прыжок: DEPLOY_JUMP, иначе claude-vps, а вторая попытка – через firstvds-msk
# (если hoster.by закрыл один адрес, второй обычно открыт).
JUMPS=("${DEPLOY_JUMP:-claude-vps}" firstvds-msk "${DEPLOY_JUMP:-claude-vps}")
for try in 1 2 3; do
  [[ "${DEPLOY_DIRECT:-}" == "1" ]] || SSH_CMD="ssh -J ${JUMPS[$try]} -i $KEY -o ConnectTimeout=30"
  echo "   попытка $try через ${JUMPS[$try]}"
  if rsync -az -e "$SSH_CMD" --rsync-path="mkdir -p ~/data/reports && rsync" \
       --include='*.json' --exclude='months/' --exclude='serp/' \
       "$HERE/analytics/out/" "$SSH_LOGIN@$SSH_HOST:~/data/reports/"; then
    break
  fi
  (( try == 3 )) && { echo "не довёз отчёты за 3 попытки" >&2; exit 1; }
  echo "   попытка $try не прошла, жду 5 минут"; sleep 300
done

echo "проверяю, что кабинет их видит"
eval "$SSH_CMD $SSH_LOGIN@$SSH_HOST 'for n in metrika metrika-ev positions; do test -r ~/data/reports/\$n.json && echo \"   \$n: есть\" || echo \"   \$n: НЕТ\"; done'"
echo "готово"
