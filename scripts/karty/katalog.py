"""Новые модели «Китай под заказ» в каталог сайта – из карточек-прототипов tema-mail/razbory.

Модели набора, которых не было в каталоге (Li i6/i8/i9, Zeekr 001 FR/MIX…), получают позицию в src/content/cars.json
и плитку public/img/cars/<slug>.jpg (900×900, рендер конфигуратора на светлой студии). Цена под ключ – пустая
(«по запросу»): её даёт Evolution, сами не придумываем (решение 29.11.2026). Уже добавленные позиции не трогаются.

python3 scripts/karty/katalog.py --razbory <…/evolutioncar-kartochki-7db9e6b5> <образец> [<образец> …]
Затем образцы – в MAP в build.py и полная пересборка карточек.
"""
import argparse, io, json, os, re, urllib.request
from PIL import Image, ImageDraw, ImageFilter

SITE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BRAND = {'Li Auto': 'Lixiang', 'Lynk & Co': 'Lynk & Co'}  # как марка называется в каталоге сайта
PT = {'bev': 'ev', 'erev': 'hybrid', 'phev': 'hybrid'}
FUEL = {'bev': 'Электро', 'erev': 'Гибрид (EREV)', 'phev': 'Гибрид (PHEV)'}
ADJ = {'bev': 'Электрический', 'erev': 'Гибридный', 'phev': 'Гибридный'}


def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60).read()


def slugify(t):
    t = t.lower().replace('&', '-')
    return re.sub(r'-{2,}', '-', re.sub(r'[^a-z0-9]+', '-', t)).strip('-')


def plitka(src_url, dst):
    """рендер с прозрачным фоном -> 900×900 jpg: светлая студия, мягкая тень, машина 86 % ширины"""
    im = Image.open(io.BytesIO(get(src_url))) if src_url.startswith('http') else Image.open(src_url)
    if im.mode != 'RGBA':  # рендер со студией (Xiaomi) – вырезаем
        import sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tools'))
        from vyrezka import cut
        im = cut(im)
    im = im.convert('RGBA')
    im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox())
    W = 900
    bg = Image.new('RGB', (W, W))
    d = ImageDraw.Draw(bg)
    for y in range(W):  # студия: сверху светлее, к полу чуть темнее
        c = round(238 - 22 * (y / W) ** 1.4)
        d.line([(0, y), (W, y)], fill=(c, c, c + 2))
    k = W * .86 / im.width
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    x, bot = (W - im.width) // 2, round(W * .70)
    sh = Image.new('L', (W, W), 0)
    ImageDraw.Draw(sh).ellipse((x + im.width * .04, bot - 16, x + im.width * .96, bot + 14), fill=120)
    sh = sh.filter(ImageFilter.GaussianBlur(14))
    bg.paste((90, 90, 95), (0, 0), sh)
    bg.paste(im, (x, bot - im.height), im)
    bg.save(dst, 'JPEG', quality=86, optimize=True, progressive=True)


def pozicija(rs, razbory):
    s = open(f'{razbory}/{rs}/index.html', encoding='utf-8').read()
    C = json.loads(re.search(r'window\.CAR=(\{.*?\});?</script>', s).group(1))
    brand_src, model = C['name'].rsplit(' ', 1) if C['name'].count(' ') == 1 else (C['name'].split(' ')[0], C['name'].split(' ', 1)[1])
    if C['name'].startswith(('Li Auto', 'Lynk & Co')):
        brand_src = 'Li Auto' if C['name'].startswith('Li Auto') else 'Lynk & Co'
        model = C['name'][len(brand_src) + 1:]
    brand = BRAND.get(brand_src, brand_src)
    slug = slugify(brand) + '-' + slugify(model)
    year = re.search(r'"modelDate":\s*"(\d{4})"', s).group(1)
    body = re.search(r'"bodyType":\s*"([^"]+)"', s).group(1)
    seats = re.search(r'"vehicleSeatingCapacity":\s*"?(\d+)', s)
    nums = re.findall(r'<div><b>(.*?)</b><span>(.*?)</span></div>',
                      re.search(r'<div class="nums">(.*?)</div>\s*</div>', s, re.S).group(1))
    t = C['type']
    v = next((x for x in C['versions'] if x['id'] == C.get('cfgDef')), C['versions'][0])
    specs = [{'label': 'Год выпуска', 'value': year}, {'label': 'Состояние', 'value': 'Новый'},
             {'label': 'Тип топлива', 'value': FUEL[t]}, {'label': 'Кузов', 'value': body}]
    if seats: specs.append({'label': 'Мест', 'value': seats.group(1)})
    opis = [f'{ADJ[t]} {body.lower()}' + (f', {seats.group(1)} ' + ('места' if seats.group(1) in ('2', '3', '4') else 'мест') if seats and seats.group(1) != '5' else '')]
    for val, lab in nums:
        val = re.sub(r'<[^>]+>', '', val)
        if val.endswith('кВт'): specs.append({'label': 'Мощность', 'value': val}); opis.append(val)
        elif val.endswith(' с'): specs.append({'label': 'Разгон 0–100 км/ч', 'value': val}); opis.append(f'0–100 за {val}')
        elif val.endswith('км/ч'): specs.append({'label': 'Максимальная скорость', 'value': val})
        elif val.endswith('км'): specs.append({'label': 'Запас хода', 'value': f'до {val}, CLTC'}); opis.append(f'до {val} CLTC')
    if v['b'] and v['b'][0].get('l'): specs.append({'label': 'Батарея', 'value': v['b'][0]['l']})
    return C, {
        'slug': slug, 'brand': brand, 'title': f'{brand} {model}', 'country': 'china', 'countries': ['china'],
        'categories': ['Автомобили из Китая'], 'availability': 'on-order', 'powertrain': PT[t], 'year': year,
        'priceUsd': None, 'priceByn': None, 'photo': f'/img/cars/{slug}.jpg', 'description': ' · '.join(opis),
        'note': '', 'specs': specs,
    }, v['img']


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--razbory', required=True)
    ap.add_argument('models', nargs='+')
    a = ap.parse_args()
    f = f'{SITE}/src/content/cars.json'
    cars = json.load(open(f, encoding='utf-8'))
    have = {c['slug'] for c in cars}
    for rs in a.models:
        C, car, img = pozicija(rs, a.razbory)
        if car['slug'] in have:
            print('есть', car['slug']); continue
        plitka(img, f'{SITE}/public{car["photo"]}')
        cars.append(car); have.add(car['slug'])
        print('+', rs, '->', car['slug'], '|', car['description'])
    json.dump(cars, open(f, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    open(f, 'a', encoding='utf-8').write('\n')


if __name__ == '__main__':
    main()
