import sys; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from tablica_modeli import R
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.worksheet.datavalidation import DataValidation
D=sys.argv[1]
wb=Workbook(); ws=wb.active; ws.title='Модели'
ws.append(['Откуда','Марка','Модель','Поколение вышло','Спрос в Минске, в месяц','Сегмент','Карточка','Пометка','Добавляем? (да/нет)','Комментарий'])
for c in ws[1]: c.font=Font(bold=True); c.fill=PatternFill('solid',fgColor='FFE9D6'); c.alignment=Alignment(wrap_text=True,vertical='top')
for reg,rows in R.items():
    for b,m,y,s,seg,k,p in sorted(rows,key=lambda r:(r[0].lower(),r[1].lower())):
        ws.append([reg,b,m,int(y),s,seg,k,p,'',''])
dv=DataValidation(type='list',formula1='"да,нет"',allow_blank=True); ws.add_data_validation(dv); dv.add(f'I2:I{ws.max_row}')
for col,w in zip('ABCDEFGHIJ',[13,26,26,11,14,11,10,40,14,30]): ws.column_dimensions[col].width=w
ws.freeze_panes='A2'; ws.auto_filter.ref=ws.dimensions
wb.save(f'{D}/modeli-evolution-car.xlsx')
L=['# Модели для каталога Evolution Car: что добавляем','',
'Новые модели, которые можно добавить в каталог под заказ. Отметьте по каждой: добавляем или нет. Удобнее всего в Excel – в колонке «Добавляем?» есть выбор «да / нет»: [скачать таблицу](modeli-evolution-car.xlsx).','',
'- **Спрос** – сколько раз в месяц модель ищут в Минске (Яндекс, декабрь 2026).',
'- **Откуда** – с какого рынка везём: Китай, Корея (в том числе BMW, Mercedes-Benz, Audi, Toyota, Lexus, Cadillac с корейского рынка), США и Европа.',
'- **Поколение** – когда вышло нынешнее поколение. По всем моделям в таблице есть машины 2023 года выпуска и новее.',
'- **Сегмент** – цена новой машины в стране выпуска, без доставки и растаможки: дешёвый – до 25 тыс. $, средний – 25–50 тыс. $, дорогой – от 50 тыс. $.',
'- **Карточка «готова»** – страница уже сделана и ждёт выкладки.','']
n=0
for reg,rows in R.items():
    rows=sorted(rows,key=lambda r:(r[0].lower(),r[1].lower())); n+=len(rows)
    L+=[f'## {reg} – {len(rows)}','','| Марка | Модель | Поколение | Спрос | Сегмент | Карточка | Пометка | Добавляем? |','|---|---|---|---|---|---|---|---|']
    prev=None
    for b,m,y,s,seg,k,p in rows:
        sp=f'{s:,}'.replace(',',' ')
        L.append(f"| {'**'+b+'**' if b!=prev else ''} | {m} | {y} | {sp} | {seg} | {k} | {p} |  |"); prev=b
    L.append('')
open(f'{D}/stranitsa.md','w').write('\n'.join(L))
print('моделей',n)
