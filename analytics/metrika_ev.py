"""Раздел «Метрика и каналы» кабинета evolutioncar.by – кодом эталона EV SIBIR без переписывания.

Артём 14.12.2026: «что это за метрика? У нас стандарт же есть, который мы делаем» – стандарт
(память feedback-metrika-v-kazhdom-lk, admin-builder etalony.md): раздел EV (evolutioncarservice.ru/admin/metrika),
перенос в другой стек – запуском кода эталона обёрткой, как ALEX KROWN (~/Sites/alex-krown/scripts/ak-metrika.py).

Сбор, периоды и разметка – модули EV (metrika, metrika_periods, metrika_report, metrika_view, metrika_view_ind,
gsc, ywm) как есть; здесь только подстановка: счётчик 98499004, цели сайта, домен, часовой пояс Минска –
и выкладка всех вкладок одним JSON (out/metrika-ev.json), который кабинет берёт через /api/report.php?name=metrika-ev.

Заявок с личными данными на машине сбора нет: базы заявок EV здесь нет, поэтому строку «Заявки прямо сейчас»
код EV не рисует, а «Заявки с форм» берёт из цели Метрики «Заявка отправлена». Все заявки из базы, по каналам –
блок «Целевые действия» над разделом (src/islands/admin/Actions.tsx, живые из кабинета).

Окружение:
  EV_SERVER   папка модулей EV                 (по умолчанию ~/Documents/ev-sibir/server)
  OUT_DIR     куда писать итог                  (по умолчанию analytics/out)
  SECRETS_DIR yandex-token и gsc-sa.json        (по умолчанию analytics/secrets)
Запуск – из deploy/otchety.sh (раз в сутки, launchd); руками:
  SSL_CERT_FILE=$(.venv/bin/python -c 'import certifi;print(certifi.where())') .venv/bin/python metrika_ev.py [--cached]
"""

from __future__ import annotations

import fcntl
import json
import os
import pathlib
import re
import sys

HERE = pathlib.Path(__file__).resolve().parent
OUT = pathlib.Path(os.environ.get("OUT_DIR", HERE / "out"))
SECRETS = pathlib.Path(os.environ.get("SECRETS_DIR", HERE / "secrets"))
EV = pathlib.Path(os.environ.get("EV_SERVER", "~/Documents/ev-sibir/server")).expanduser()
WORK = HERE / ".ev-work"  # кэш выгрузки EV; в git не идёт (.gitignore)
OUT_FILE = OUT / "metrika-ev.json"

COUNTER = 98499004
SITE = "https://evolutioncar.by"
TZ = "Europe/Minsk"
# Цели счётчика 98499004 (сайт шлёт reachGoal: src/lib/submit.ts, counter.ts) → роли целей эталона.
# Сверено с /management/v1/counter/98499004/goals 14.12.2026.
GOAL_IDS = {"lead": 675301683, "phone_click": 675301688, "messenger_click": 675301690}

WORK.mkdir(parents=True, exist_ok=True)
OUT.mkdir(parents=True, exist_ok=True)
LEAD_DB = WORK / "leads.db"
os.environ["LEAD_DB"] = str(LEAD_DB)
os.environ["METRIKA_REPORT_CACHE"] = str(WORK / "metrika_report.json")
os.environ.setdefault("GSC_SA", str(SECRETS / "gsc-sa.json"))
if not os.environ.get("YANDEX_METRIKA_TOKEN"):
    raw = (SECRETS / "yandex-token").read_text(encoding="utf-8").strip()
    os.environ["YANDEX_METRIKA_TOKEN"] = raw.split("=", 1)[-1].strip()
sys.path.insert(0, str(EV))

import gsc  # noqa: E402
import metrika  # noqa: E402
import metrika_periods  # noqa: E402
import metrika_report  # noqa: E402
import metrika_view  # noqa: E402
import ywm  # noqa: E402

metrika.COUNTER = COUNTER
gsc.SITE = "sc-domain:evolutioncar.by"
ywm.SITE = "evolutioncar.by"


def _counter_info() -> tuple[str, dict]:
    tz = metrika.api(f"/management/v1/counter/{COUNTER}").get("counter", {}).get("time_zone_name") or TZ
    return tz, dict(GOAL_IDS)


metrika.counter_info = _counter_info


def no_leads_db(path: pathlib.Path) -> None:
    """Базы заявок на машине сбора нет (личных данных здесь не держим). Без файла код EV считает «Заявки с форм»
    по цели Метрики (leads_from_db и forms_db отвечают None), строку «Заявки прямо сейчас» не рисует,
    свой счётчик считает незапущенным. Пустая база дала бы «формы 0» – поэтому файла не должно быть вовсе."""
    path.unlink(missing_ok=True)


# Тексты эталона, которые у Evolution Car BY неверны
FIXES = [
    # заявки здесь – цель Метрики, а не база сайта (базу показывает блок «Целевые действия» выше)
    ("Заявки с форм – все, из базы сайта.", "Заявки с форм – цель Метрики «Заявка отправлена». Все заявки из базы – в блоке «Целевые действия» выше."),
    ("Все заявки из базы сайта – форма записи и окно скидки.", "Цель Метрики «Заявка отправлена» – формы, квиз, конфигуратор и карточка машины."),
]


def render(cache: dict) -> dict:
    views = {}
    for key, *_ in metrika_periods.PERIODS:
        views[f"ind:{key}"] = metrika_view.render(cache, {"v": "ind", "p": key}, SITE)
    for key, *_ in metrika_report.MODES:
        views[f"cmp:{key}"] = metrika_view.render(cache, {"v": "cmp", "c": key}, SITE)
    for k, html in views.items():
        # обёртка <main> и скрипт кнопки – страницы EV; у нас раздел живёт внутри каркаса кабинета со своим скриптом
        html = html.replace(metrika_view.SCRIPT, "").replace("<main>", "", 1).replace("</main>", "", 1)
        # «· N мин назад» EV считает при каждом показе; у нас разметка собирается заранее – оставляем дату
        html = re.sub(r"(Данные на [0-9.]+, [0-9:]+) · [^<]+", r"\1", html)
        # ссылки на страницы сайта – на evolutioncar.by: кабинет живёт на поддомене admin.
        html = re.sub(r'href="(/(?!admin/)[^"]*)"', lambda m: f'href="{SITE}{m.group(1)}"', html)
        for a, b in FIXES:
            html = html.replace(a, b)
        # над разделом стоит блок «Целевые действия» из базы заявок и своего счётчика (Actions.tsx, id="actions") –
        # разбор EV считает по целям Метрики, так и подписываем, и id у него свой, чтобы ссылки не путались
        html = html.replace('id="actions"', 'id="actions-metrika"').replace('href="#actions"', 'href="#actions-metrika"')
        html = html.replace("#actions:target", "#actions-metrika:target")
        html = re.sub(r"<h2([^>]*)>Целевые действия</h2>", r"<h2\1>Целевые действия по Метрике</h2>", html)
        # «Обновить» EV собирает на своём сервере; у нас сбор идёт на машине сбора раз в сутки – кнопку убираем
        html = re.sub(r'<form class="mk-refresh".*?</form>',
                      '<span class="mk-muted">обновляется сам раз в сутки, в 07:30 по Минску</span>', html, flags=re.S)
        views[k] = html
    return views


def main() -> int:
    with open(WORK / ".lock", "w") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            print("сбор уже идёт – второй не запускаю")
            return 0
        no_leads_db(LEAD_DB)
        try:
            cache = metrika_report.load_cache() if "--cached" in sys.argv else metrika_report.refresh()
        except metrika.MetrikaError as e:
            cache = metrika_report.load_cache() or {}  # прежние цифры остаются, причина – в last_error
            print("сбой обновления:", e)
        if not cache.get("periods"):
            print("данных нет – итог не пишу, прежний остаётся")
            return 1
        out = {"fetched_at": cache.get("fetched_at"), "last_error": cache.get("last_error"),
               "errors": cache.get("errors") or [], "views": render(cache)}
        tmp = OUT_FILE.with_suffix(".tmp")
        tmp.write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
        tmp.chmod(0o644)
        tmp.replace(OUT_FILE)
    for key in ("week", "month", "quarter", "year"):
        p = (cache.get("periods") or {}).get(key) or {}
        s = p.get("summary") or {}
        print(f"{key}: {p.get('date1')}…{p.get('date2')} визиты {s.get('visits')}, посетители {s.get('users')}, "
              f"действия {s.get('actions')}")
    print(f"обновлено {cache.get('fetched_at')}; вкладок {len(out['views'])}")
    for e in out["errors"]:
        print("  ошибка:", e)
    return 0


if __name__ == "__main__":
    sys.exit(main())
