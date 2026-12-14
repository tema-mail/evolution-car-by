#!/bin/zsh
# Раз в сутки: свежий отчёт «Метрика и каналы» (+ месяц Google и позиции из собранного) в кабинет
# admin.evolutioncar.by. Владелец 14.12.2026: «поставь там по скрипту обновление данных раз в сутки» –
# до этого отчёт собирался руками и на хостинге висел от 08.11.2026. Правило кабинетов 08.11.2026:
# сбор аналитики не реже раза в сутки.
#
# Запускает launchd (com.artem.evcar-otchety, ~/Library/LaunchAgents) – мак спал, задача пройдёт при пробуждении.
# Режим daily бесплатный: платного XMLRiver тут нет. Сбой – авария Еве и Артёму, одна в день; прошло после
# сбоя – «починено».
set -u
HERE="$(cd "$(dirname "$0")/.." && pwd)"
FLAG="$HOME/Library/Logs/evcar-otchety.sboy"
export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
echo "=== $(date '+%F %T') сбор отчётов кабинета"
if zsh "$HERE/deploy/otchety.sh" daily; then
  if [[ -f "$FLAG" ]]; then
    rm -f "$FLAG"
    ~/.claude/shablony/avariya.sh "Evolution Car BY" "починено: ежедневный отчёт «Метрика и каналы» снова собирается" "launchd com.artem.evcar-otchety"
  fi
  echo "=== готово $(date '+%T')"
else
  rc=$?
  if [[ "$(cat "$FLAG" 2>/dev/null)" != "$(date +%F)" ]]; then
    date +%F > "$FLAG"
    ~/.claude/shablony/avariya.sh "Evolution Car BY" "ежедневный отчёт «Метрика и каналы» не собрался (код $rc), в кабинете вчерашние цифры" "лог ~/Library/Logs/evcar-otchety.log, чинит чат Evolution BY"
  fi
  exit $rc
fi
