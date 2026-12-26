// Карточки со своим оформлением (не из scripts/karty/build.py): страница лежит в src/pages/catalog/<марка>/<модель>/,
// разметка и данные – src/content/osobye/<slug>.html и .json, стили и файлы – public/kartochki/<slug>/.
// Для них [model].astro страницу не строит. В каталог, фид и карту сайта они попадают из cars.json, как все.
export const OSOBYE = new Set<string>(['zeekr-001-batman-edition', 'geely-monjaro-plus']);
