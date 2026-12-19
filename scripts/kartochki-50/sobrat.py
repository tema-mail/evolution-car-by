#!/usr/bin/env python3
"""Собирает 50 карточек в src/content/cars.json.

Тексты и класс – dannye.py, характеристики – harakteristiki.json (по-русски,
сведены руками из manifest-*.json: только официальные сайты марок).
Повторный запуск заменяет карточки с теми же slug, остальное не трогает.
Запуск из корня репо: python3 scripts/kartochki-50/sobrat.py
Волны 2–4 (dannye2.py … dannye4.py): python3 scripts/kartochki-50/sobrat.py volna2 | volna3 | volna4
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from dannye import D, STRANY, KATEGORII, DRUGOE

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
CARS = os.path.join(ROOT, 'src/content/cars.json')
# Волны: имя → (модуль с D, файл характеристик). Без аргумента – первые 46 карточек.
VOLNY = {'volna2': ('dannye2', 'harakteristiki2.json'), 'volna3': ('dannye3', 'harakteristiki3.json'),
         'volna4': ('dannye4', 'harakteristiki4.json')}
VOLNA = sys.argv[1] if len(sys.argv) > 1 else ''
HAR_FILE = 'harakteristiki.json'
if VOLNA:
    modul, HAR_FILE = VOLNY[VOLNA]
    D = __import__(modul).D
HAR = json.load(open(os.path.join(os.path.dirname(__file__), HAR_FILE)))

def strany_tekst(cs):
    names = [STRANY[c] for c in cs]
    return names[0] if len(names) == 1 else ', '.join(names[:-1]) + ' и ' + names[-1]

def kartochka(slug):
    brand, title, cs, pt, klass, kuzov, pro = D[slug]
    h = HAR.get(slug, {})
    tekst = (f'{pro} Evolution Car возит автомобили из {strany_tekst(cs)} '
             f'и привезёт ту машину, которую хотите, – оставьте заявку.')
    specs = [{'label': 'Класс', 'value': klass}, {'label': 'Кузов', 'value': h.get('Кузов') or kuzov}]
    for label in ['Год выпуска', 'Тип двигателя', 'Объём двигателя', 'Мощность', 'Батарея',
                  'Запас хода', 'Коробка передач', 'Привод', 'Мест']:
        if h.get(label):
            specs.append({'label': label, 'value': h[label]})
    drugoe = h.get('Другое название') or DRUGOE.get(slug)
    if drugoe:
        specs.append({'label': 'Другое название', 'value': drugoe})
    return {
        'slug': slug, 'brand': brand, 'title': title, 'country': cs[0],
        'categories': [KATEGORII[c] for c in cs], 'availability': 'on-order',
        'powertrain': h.get('_powertrain') or pt, 'year': h.get('Год выпуска', ''),
        'priceUsd': None, 'priceByn': None, 'photo': f'/img/cars/{slug}.webp',
        'description': tekst, 'note': '', 'specs': specs, 'countries': cs,
    }

cars = json.load(open(CARS))
novye = {s: kartochka(s) for s in D}
cars = [c for c in cars if c['slug'] not in novye] + list(novye.values())
json.dump(cars, open(CARS, 'w'), ensure_ascii=False, indent=2)
print(f'карточек всего {len(cars)}, новых {len(novye)}')
