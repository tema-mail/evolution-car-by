#!/usr/bin/env python3
"""Внешние ссылки на сайте – только госисточники (правило Артёма 18.12.2026).

«Не должно быть никаких ссылок на статьях, только если государственные какие-то источники для подтверждения.
Только если мне отдельно надо будет что-то – я напишу, чтобы ставил ссылки».

Разрешены: госсайты (РБ, РФ-нет, США .gov, Корея go.kr, ЕС europa.eu, ведомства), а также свои каналы компании
(мессенджеры, соцсети, карты с отзывами) и студия-разработчик в подвале. Всё остальное – брак: сайты марок,
СМИ, площадки, конкуренты, базы, маркетплейсы.

С 19.12.2026 ловит и то, что ссылкой не оформлено: адрес сайта текстом («geely.com», «customer.malankabn.by/map»)
и приписки СМИ и баз («по данным CarNewsChina», «Wikipedia», «За рулём», «EV Database») – это тоже ссылка на источник.
Цифры в статье оставляем, источник не называем; госисточники можно.

  python3 scripts/ssylki-razresheny.py dist   – проверка собранного сайта (код 1 – есть чужие ссылки)
Вызывается из deploy/release.sh перед заливкой.
"""
import os, re, sys

GOS = [r'(^|\.)gov(\.[a-z]{2})?$', r'(^|\.)gov\.by$', r'(^|\.)go\.kr$', r'(^|\.)korea\.kr$', r'(^|\.)government\.by$',
       r'(^|\.)pravo\.by$', r'(^|\.)etalonline\.by$', r'(^|\.)nbrb\.by$', r'(^|\.)belta\.by$', r'(^|\.)europa\.eu$',
       r'(^|\.)president\.gov\.by$',
       # серия «из Беларуси в Россию» (19.12.2026): Правительство России и Евразийская экономическая комиссия
       r'^government\.ru$', r'(^|\.)eec\.eaeunion\.org$', r'^eaeunion\.org$']
SVOI = [r'(^|\.)evolutioncar\.by$', r'^t\.me$', r'(^|\.)instagram\.com$', r'(^|\.)tiktok\.com$', r'(^|\.)youtube\.com$',
        r'^wa\.me$', r'^viber\.click$', r'(^|\.)yandex\.(by|ru)$', r'(^|\.)deford-studio\.ru$', r'(^|\.)max\.ru$']
SLUZH = [r'(^|\.)schema\.org$', r'(^|\.)w3\.org$', r'(^|\.)google\.com$']  # google.com – политика Метрики/GA в /policy/

# Названия СМИ, баз и площадок, на которые ссылались статьи до 19.12.2026. Encar не здесь: это услуга компании.
SMI = (r'CarNewsChina|CnEVPost|Wikipedia|Википеди|Gasgoo|IT Home|China EV Home|Autonews|Kolesa\.ru|Колёса\.ру|myfin|Myfin|'
       r'EV Database|\bSMM\b|Autocar|paultan|zeekrlife|CleanTechnica|InsideEVs|ifeng|electrive|TheChargePort|AutoBuzz|'
       r'Sohu|Yallamotor|PCauto|\bADAC\b|Autohome|Dongchedi|\bDrom\b|За рулём|km77|Recurrent|Carscoops|BloombergNEF|'
       r'\bIEA\b|ZDNet|Toutiao|Журнал «Колёса»|журнал «Колёса»')
DOMEN_TEKSTOM = r'(?<![@\w.-])((?:[a-z0-9-]+\.)+(?:com|ru|net|cn|org|io|eu|de|kr|by|info|uk|jp))\b(?!@|\.\w)'


def domen(u):
    return re.sub(r'^https?://(www\.)?', '', u).split('/')[0].split(':')[0].lower()


def gos(u):
    return any(re.search(p, domen(u)) for p in GOS)


def razreshen(u):
    d = domen(u)
    return any(re.search(p, d) for p in GOS + SVOI + SLUZH)


def adresa(t):
    """Что видит человек и поисковик: ссылки <a href>, адреса в тексте, источники в данных конфигуратора."""
    out = re.findall(r'<a\b[^>]*\bhref="(https?://[^"]+)"', t)
    for m in re.finditer(r'window\.CAR=(\{.*?\});?</script>', t, re.S):
        if '"sources"' in m.group(1):
            out += re.findall(r'https?://[^"\s]+', m.group(1)[m.group(1).index('"sources"'):])
    vid = re.sub(r'<(script|style)\b.*?</\1>', ' ', t, flags=re.S | re.I)
    vid = re.sub(r'<[^>]+>', ' ', vid)
    out += re.findall(r'https?://[^\s"\'<>)]+', vid)
    out += ['http://' + d for d in re.findall(DOMEN_TEKSTOM, re.sub(r'https?://\S+', ' ', vid))]
    return [u.rstrip('.,;:!?»') for u in out]


def pripiski(t):
    """Названия СМИ и баз в видимом тексте страницы."""
    vid = re.sub(r'<(script|style)\b.*?</\1>', ' ', t, flags=re.S | re.I)
    vid = re.sub(r'<[^>]+>', ' ', vid)
    return re.findall(SMI, vid)


def proverit(papka):
    plohie = {}
    for root, _, fs in os.walk(papka):
        if os.path.relpath(root, papka).split(os.sep)[0] == 'admin':
            continue  # кабинет за паролем
        for f in fs:
            if not f.endswith(('.html', '.txt')) or f == 'robots.txt':
                continue
            p = os.path.join(root, f)
            txt = open(p, encoding='utf-8', errors='ignore').read()
            for u in adresa(txt):
                if not razreshen(u):
                    plohie.setdefault(domen(u), set()).add(os.path.relpath(p, papka))
            for s in pripiski(txt):
                plohie.setdefault('приписка «' + s + '»', set()).add(os.path.relpath(p, papka))
    return plohie


if __name__ == '__main__':
    papka = sys.argv[1] if len(sys.argv) > 1 else 'dist'
    pl = proverit(papka)
    if pl:
        print(f'ЧУЖИЕ ССЫЛКИ на сайте ({len(pl)} доменов) – можно только госисточники:')
        for d, fs in sorted(pl.items()):
            print(f'  {d}: {len(fs)} стр., например {sorted(fs)[0]}')
        sys.exit(1)
    print('чужих ссылок нет')
