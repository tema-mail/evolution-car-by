#!/usr/bin/env python3
"""Что из новых карточек идёт на сайт, а что ждёт.

Слово Артёма 11.12.2026: «делай на сайт топ 20 авто, только без Haval Jolion, и Китай топ 20 тоже».
Карточки из dannye.py, dannye2.py, dannye3.py, которых нет в списке V_BOY, переносятся из
src/content/cars.json в scripts/kartochki-50/ozhidayut.json – в сборку они не попадают.
Вернуть карточку: дописать slug в V_BOY и запустить снова (берёт её из ozhidayut.json).
Запуск из корня репо: python3 scripts/kartochki-50/v-boy.py
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from dannye import D as D1
from dannye2 import D as D2
from dannye3 import D as D3

# Топ-20 спроса Минска без Haval Jolion (19)
TOP = ['gmc-terrain-2024', 'geely-ex2', 'geely-atlas', 'geely-ex5', 'geely-emgrand', 'chevrolet-equinox-2024',
       'audi-a6', 'toyota-corolla', 'dongfeng-vigo', 'volkswagen-passat', 'bmw-x3-g45', 'hyundai-santa-fe-mx5',
       'nissan-qashqai', 'dongfeng-nammi-box', 'peugeot-5008', 'geely-cityray', 'nissan-rogue',
       'toyota-rav4-2025', 'peugeot-3008']
# Китай, топ-20 среди поколений 2023+ (сверх тех, что уже в TOP)
KITAY = ['dongfeng-mage', 'toyota-land-cruiser', 'smart-3', 'nissan-n7', 'zeekr-8x', 'smart-5',
         'voyah-courage', 'jetour-t2', 'byd-seagull']
V_BOY = TOP + KITAY

HERE = os.path.dirname(__file__)
CARS = os.path.join(HERE, '..', '..', 'src/content/cars.json')
ZHDUT = os.path.join(HERE, 'ozhidayut.json')
novye = set(D1) | set(D2) | set(D3)
assert set(V_BOY) <= novye, set(V_BOY) - novye

cars = json.load(open(CARS))
zhdut = json.load(open(ZHDUT)) if os.path.exists(ZHDUT) else []
vse = {c['slug']: c for c in zhdut}
vse.update({c['slug']: c for c in cars if c['slug'] in novye})
osnova = [c for c in cars if c['slug'] not in novye]
v_boy = [vse[s] for s in V_BOY if s in vse]
zhdut = [c for s, c in vse.items() if s not in V_BOY]
json.dump(osnova + v_boy, open(CARS, 'w'), ensure_ascii=False, indent=2)
json.dump(zhdut, open(ZHDUT, 'w'), ensure_ascii=False, indent=2)
print(f'в каталоге {len(osnova) + len(v_boy)}: прежних {len(osnova)}, новых на сайт {len(v_boy)}; ждут {len(zhdut)}')
net = [s for s in V_BOY if s not in vse]
if net:
    print('НЕТ карточки для:', net); sys.exit(1)
