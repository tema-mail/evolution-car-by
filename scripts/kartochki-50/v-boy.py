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
from dannye4 import D as D4

# Топ-20 спроса Минска без Haval Jolion и без дублей (16)
TOP = ['gmc-terrain-2024', 'geely-emgrand', 'chevrolet-equinox-2024',
       'audi-a6', 'toyota-corolla', 'dongfeng-vigo', 'volkswagen-passat', 'bmw-x3-g45', 'hyundai-santa-fe-mx5',
       'nissan-qashqai', 'dongfeng-nammi-box', 'peugeot-5008', 'geely-cityray', 'nissan-rogue',
       'toyota-rav4-2025', 'peugeot-3008']
# Китай, топ-20 среди поколений 2023+ (сверх тех, что уже в TOP)
KITAY = ['dongfeng-mage', 'toyota-land-cruiser', 'smart-3', 'nissan-n7', 'zeekr-8x', 'smart-5',
         'voyah-courage', 'jetour-t2', 'byd-seagull']
# 18.12.2026, слово Артёма «выкладывай все и сразу в бой» – все отложенные, кроме трёх дублей Geely.
# Сюда же вошли спорные, о которых он знал: Haval Jolion (раньше исключал), новые поколения Audi Q5,
# Hyundai Palisade, VW Tiguan, Ford Mustang при прошлых с пробегом на сайте и Geely Atlas Pro
# (прошлое поколение Atlas, на сайте есть Geely Boyue).
VSE_18_12 = ['geely-atlas-pro', 'geely-okavango', 'geely-tugella', 'dongfeng-shine', 'haval-jolion', 'haval-m6',
             'changan-cs75-plus', 'changan-cs55-plus', 'toyota-camry', 'toyota-highlander', 'subaru-forester',
             'subaru-outback', 'mazda-cx-5', 'lexus-rx', 'hyundai-creta', 'kia-seltos', 'bmw-x6', 'porsche-cayenne',
             'porsche-macan', 'audi-q8', 'volkswagen-touareg', 'volkswagen-atlas',
             'mercedes-benz-e-class', 'mercedes-benz-gls', 'tesla-model-s', 'tesla-model-x', 'jeep-grand-cherokee',
             'jeep-compass', 'ford-bronco-sport', 'ford-edge', 'jeep-cherokee', 'dodge-charger', 'ford-mustang-s650',
             'audi-q5-2024', 'audi-q3', 'bmw-m5', 'mini-cooper', 'hyundai-palisade-2025', 'volkswagen-tiguan-3',
             'renault-duster']
# 18.12.2026, Артём: «все, кроме Шкоды, можно» – Skoda Superb и Kodiaq сняты с сайта, лежат в ozhidayut.json.
# 19.12.2026, Артём: «дорабатывай, выкладывай эти модели» – четыре из списка 50 по спросу, которых не было.
VOLNA4_19_12 = ['byd-e2', 'deepal-g318', 'leapmotor-c16', 'gac-gs8']
V_BOY = TOP + KITAY + VSE_18_12 + VOLNA4_19_12

# ПРАВИЛО АРТЁМА 11.12.2026: дубли не ставим. Если машина уже есть на сайте (та же машина, та же
# страна, тоже новая, а не с пробегом) – вторую карточку не делаем; под другое название можно
# статью, но не карточку. Здесь – новая карточка: та, что уже стоит на сайте.
# 11.12 три таких карточки ушли в бой и были сняты в тот же день.
DUBLI = {
    'geely-ex2': 'geely-xingyuan',      # EX2 – экспортное имя Xingyuan
    'geely-atlas': 'geely-boyue-l',     # новый Atlas – экспортное имя Boyue L
    'geely-ex5': 'geely-galaxy-e5',     # EX5 – экспортное имя Galaxy E5
}
zapret = [s for s in V_BOY if s in DUBLI]
if zapret:
    print('ДУБЛИ в V_BOY – на сайте эти машины уже есть:', {s: DUBLI[s] for s in zapret}); sys.exit(1)

HERE = os.path.dirname(__file__)
CARS = os.path.join(HERE, '..', '..', 'src/content/cars.json')
ZHDUT = os.path.join(HERE, 'ozhidayut.json')
novye = set(D1) | set(D2) | set(D3) | set(D4)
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
# Похожие по названию: одна модель в прежних и новых карточках – решает человек (поколение, пробег, страна).
import re
def klyuch(c):
    m = c['slug'][len(re.sub(r'[^a-z0-9]+', '-', c['brand'].lower()).strip('-')) + 1:]
    return c['brand'], re.sub(r'-(20\d\d|g\d\d|mx5|tm|nx4|s650|\d)$', '', m)
stare = {}
for c in osnova:
    stare.setdefault(klyuch(c), []).append(c['slug'])
for c in v_boy:
    if klyuch(c) in stare:
        print(f"ПОХОЖИЕ: {c['slug']} и уже стоящая {stare[klyuch(c)]} – проверь, не дубль ли")
net = [s for s in V_BOY if s not in vse]
if net:
    print('НЕТ карточки для:', net); sys.exit(1)
