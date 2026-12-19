#!/usr/bin/env python3
"""Внешние ссылки на сайте – только госисточники (правило Артёма 18.12.2026).

«Не должно быть никаких ссылок на статьях, только если государственные какие-то источники для подтверждения.
Только если мне отдельно надо будет что-то – я напишу, чтобы ставил ссылки».

Разрешены: госсайты (РБ, РФ-нет, США .gov, Корея go.kr, ЕС europa.eu, ведомства), а также свои каналы компании
(мессенджеры, соцсети, карты с отзывами) и студия-разработчик в подвале. Всё остальное – брак: сайты марок,
СМИ, площадки, конкуренты, базы, маркетплейсы.

  python3 scripts/ssylki-razresheny.py dist   – проверка собранного сайта (код 1 – есть чужие ссылки)
Вызывается из deploy/release.sh перед заливкой.
"""
import os, re, sys

GOS = [r'(^|\.)gov(\.[a-z]{2})?$', r'(^|\.)gov\.by$', r'(^|\.)go\.kr$', r'(^|\.)korea\.kr$', r'(^|\.)government\.by$',
       r'(^|\.)pravo\.by$', r'(^|\.)etalonline\.by$', r'(^|\.)nbrb\.by$', r'(^|\.)belta\.by$', r'(^|\.)europa\.eu$',
       r'(^|\.)president\.gov\.by$']
SVOI = [r'(^|\.)evolutioncar\.by$', r'^t\.me$', r'(^|\.)instagram\.com$', r'(^|\.)tiktok\.com$', r'(^|\.)youtube\.com$',
        r'^wa\.me$', r'^viber\.click$', r'(^|\.)yandex\.(by|ru)$', r'(^|\.)deford-studio\.ru$', r'(^|\.)max\.ru$']
SLUZH = [r'(^|\.)schema\.org$', r'(^|\.)w3\.org$']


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
    return [u.rstrip('.,;:!?»') for u in out]


def proverit(papka):
    plohie = {}
    for root, _, fs in os.walk(papka):
        if os.path.relpath(root, papka).split(os.sep)[0] == 'admin':
            continue  # кабинет за паролем
        for f in fs:
            if not f.endswith(('.html', '.txt')) or f == 'robots.txt':
                continue
            p = os.path.join(root, f)
            for u in adresa(open(p, encoding='utf-8', errors='ignore').read()):
                if not razreshen(u):
                    plohie.setdefault(domen(u), set()).add(os.path.relpath(p, papka))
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
