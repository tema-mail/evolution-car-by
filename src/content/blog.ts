// Блог: модель статьи и реестр. Статьи лежат по файлу в content/blog/ –
// одна статья это 300–600 строк текста, и в общем файле они бы не читались.
//
// Структура статьи – по стандарту владельца (18.10.2026): справа содержание
// по H2 и призыв под ним, ответ на главный вопрос в первых предложениях (его
// забирают ИИ-ответы), FAQ, перелинковка не меньше пяти ссылок, разметка
// Article + FAQPage + BreadcrumbList. Дизайн – от этого сайта, не от образца.
//
// Текст статьи – блоками, а не готовым HTML: так вёрстка одна на все статьи,
// а в текст нельзя случайно внести разметку, которая поедет на телефоне.

/** Абзац, список, таблица, подзаголовок или врезка внутри раздела */
export type Block =
  | { t: 'p'; text: string }
  | { t: 'h3'; text: string }
  | { t: 'list'; items: string[] }
  | { t: 'ol'; items: string[] }
  | { t: 'table'; head: string[]; rows: string[][]; caption?: string }
  /** врезка: важное предупреждение или оговорка про цифры */
  | { t: 'note'; text: string }
  /** цифра с подписью – для «сколько стоит» и сроков */
  | { t: 'facts'; items: { value: string; label: string }[] }
  /**
   * Фотография внутри текста. Только официальные кадры марки или снимки
   * машин, которые мы реально привезли: выдуманных интерьеров и рендеров
   * «похожей машины» в статьях не ставим (правило владельца 08.11.2026).
   * Путь – всегда webp (правило 07.11.2026), ширину и высоту указываем,
   * иначе вёрстка прыгает при загрузке.
   */
  | { t: 'img'; src: string; alt: string; caption?: string; w: number; h: number }
  /**
   * Призыв посреди текста. Нужен, потому что один призыв в конце ловит
   * только дочитавших: человек, который нашёл свой ответ в середине,
   * уходит без заявки. Ведёт на подбор, каталог или расчёт – адрес свой
   * у каждого, иначе все кнопки ведут в одно место и мы не видим, какая
   * часть статьи продаёт.
   */
  | { t: 'cta'; title: string; text: string; button: string; href: string };

export interface Section {
  /** заголовок H2 – он же пункт содержания справа */
  h2: string;
  /** короткий якорь для ссылки из содержания */
  id: string;
  blocks: Block[];
}

export interface BlogArticle {
  /** адрес: /blog/<slug>/ – английскими словами, по правилу владельца */
  slug: string;
  /** H1 на странице */
  h1: string;
  /** title для поиска: тема + город, если он уместен */
  title: string;
  description: string;
  /** главный запрос статьи – один, чтобы не драться с услугами и каталогом */
  query: string;
  /** соседние запросы кластера (Wordstat) – в meta keywords и keywords разметки; нет – берётся query */
  keywords?: string;
  /** замеренный спрос: откуда и когда, либо «не замерен» – не выдумываем */
  demand: string;
  /** ответ на главный вопрос, 2–3 предложения: его забирают ИИ-ответы */
  answer: string;
  /** дата первой публикации, ISO */
  published: string;
  /** дата правки, если статью обновляли */
  updated?: string;
  /** сколько минут читать – считается из объёма текста, не руками */
  sections: Section[];
  faq: { q: string; a: string }[];
  /** перелинковка: каталог, услуги, другие статьи. Не меньше пяти */
  links: { label: string; href: string; note?: string }[];
  /** призыв: он и в колонке справа, и внизу текста */
  cta: { title: string; text: string; button: string };
  /** источники фактов – обязательны там, где есть цифры по закону и деньгам */
  sources?: { label: string; href: string; checked: string }[];
}

import { rastamozhkaElektromobilya } from './blog/rastamozhka-elektromobilya';
import { skolkoStoitPrivezti } from './blog/skolko-stoit-privezti-iz-kitaya';
import { kakProhoditPrigon } from './blog/kak-prohodit-prigon';
import { utilsborBelarus } from './blog/utilsbor-belarus';
import { zapasHodaZimoy } from './blog/zapas-hoda-zimoy';
import { lixiangL9Review } from './blog/lixiang-l9-review';
import { serviceChineseCarMinsk } from './blog/service-chinese-car-minsk';
import { bydHanVsTeslaModel3 } from './blog/byd-han-vs-tesla-model-3';
import { geelyPrefaceReview } from './blog/geely-preface-review';
import { chineseCarParts } from './blog/chinese-car-parts';
import { lixiangL9VsDenzaD9 } from './blog/lixiang-l9-vs-denza-d9';
import { geelyPrefaceVsHyundaiElantra } from './blog/geely-preface-vs-hyundai-elantra';
import { bydQinPlusReview } from './blog/byd-qin-plus-review';
import { hyundaiElantraReview } from './blog/hyundai-elantra-review';
import { geelyCoolrayReview } from './blog/geely-coolray-review';
import { voyahModeliICeny } from './blog/voyah-modeli-i-ceny';
import { voyahFreeReview } from './blog/voyah-free-review';
import { gacAionYReview } from './blog/gac-aion-y-review';
import { changanUniVReview } from './blog/changan-uni-v-review';
import { bydDolphinReview } from './blog/byd-dolphin-review';
import { rastamozhkaAvtoBelarus } from './blog/rastamozhka-avto-belarus';
import { belgeeX50IGeelyCoolray } from './blog/belgee-x50-i-geely-coolray';
import { kakPrignatAvtoIzKorei } from './blog/kak-prignat-avto-iz-korei';
import { kiaCarnivalPokoleniya } from './blog/kia-carnival-pokoleniya';
import { geelyMonjaroReview } from './blog/geely-monjaro-review';
import { zeekr009VsDenzaD9 } from './blog/zeekr-009-vs-denza-d9';
import { otkudaVygodneePrignatAvto } from './blog/otkuda-vygodnee-prignat-avto';
import { gdeZaryazhatElektromobilBelarus } from './blog/gde-zaryazhat-elektromobil-belarus';
import { skolkoZhdatAvtoIzKitaya } from './blog/skolko-zhdat-avto-iz-kitaya';
import { zaryadkaElektromobilyaDoma } from './blog/zaryadka-elektromobilya-doma';
import { lixiangL7IliL9 } from './blog/lixiang-l7-ili-l9';
import { batareyaElektromobilya } from './blog/batareya-elektromobilya';
import { masloGeely } from './blog/maslo-geely';
import { pervoeToPrignannoyMashiny } from './blog/pervoe-to-prignannoy-mashiny';
import { rashodElektromobilyaNa100Km } from './blog/rashod-elektromobilya-na-100-km';
import { bydSongPlusEvIliDmI } from './blog/byd-song-plus-ev-ili-dm-i';
import { changanQiyuanQ05Review } from './blog/changan-qiyuan-q05-review';
import { zeekr7xIzKitaya } from './blog/zeekr-7x-iz-kitaya';
import { posledovatelnyyGibrid } from './blog/posledovatelnyy-gibrid';
import { jetourDashing15Ili16 } from './blog/jetour-dashing-1-5-ili-1-6';
import { geelyBoyueLKomplektacii } from './blog/geely-boyue-l-komplektacii';
import { kiaSorentoDizel } from './blog/kia-sorento-dizel';
import { datchikDavleniyaVShinah } from './blog/datchik-davleniya-v-shinah';
import { teplovoyNasosVElektromobile } from './blog/teplovoy-nasos-v-elektromobile';
import { zapasHodaElektromobilya } from './blog/zapas-hoda-elektromobilya';
import { deepalS07VersiiICena } from './blog/deepal-s07-versii-i-cena';
import { hyundaiPalisadePokoleniya } from './blog/hyundai-palisade-pokoleniya';
import { rekuperaciyaVElektromobile } from './blog/rekuperaciya-v-elektromobile';
import { teslaModelYVersiiIZapasHoda } from './blog/tesla-model-y-versii-i-zapas-hoda';
import { zeekr001RestaylingIKomplektacii } from './blog/zeekr-001-restayling-i-komplektacii';
import { datchikiDavleniyaShinChevroletEquinox } from './blog/datchiki-davleniya-shin-chevrolet-equinox';
import { bydSeaLion050607 } from './blog/byd-sea-lion-05-06-07';
import { geelyGalaxyE5IEx5ZapasHoda } from './blog/geely-galaxy-e5-i-ex5-zapas-hoda';
import { bydTangPokoleniyaIVersii } from './blog/byd-tang-pokoleniya-i-versii';
import { bydSeal050607 } from './blog/byd-seal-05-06-07';
import { kiaMohaveIzKorei } from './blog/kia-mohave-iz-korei';
import { datchikDavleniyaVShinahBelgee } from './blog/datchik-davleniya-v-shinah-belgee';
import { xiaomiSu7IYu7 } from './blog/xiaomi-su7-i-yu7';
import { bydSongLDmIIliEv } from './blog/byd-song-l-dm-i-ili-ev';
import { zeekr9xVersiiICena } from './blog/zeekr-9x-versii-i-cena';
import { avatr07IliAvatr11 } from './blog/avatr-07-ili-avatr-11';
import { zeekrXVersiiIZapasHoda } from './blog/zeekr-x-versii-i-zapas-hoda';
import { geelyMonjaroPlusObzor } from './blog/geely-monjaro-plus-obzor';
import { zeekr001BatmanEditionObzor } from './blog/zeekr-001-batman-edition-obzor';
import { kakPropisatDatchikiDavleniyaVShinah } from './blog/kak-propisat-datchiki-davleniya-v-shinah';
import { leapmotorC11Review } from './blog/leapmotor-c11-review';
import { geelyAtlasIliMonjaro } from './blog/geely-atlas-ili-monjaro';
import { belgeeX70IGeelyBoyue } from './blog/belgee-x70-i-geely-boyue';
import { deepalS05IliS07 } from './blog/deepal-s05-ili-s07';
import { bydYuanUpVersiiIZapasHoda } from './blog/byd-yuan-up-versii-i-zapas-hoda';
import { copartIaaiBelarus } from './blog/copart-iaai-belarus';
import { prignatAvtoBezMoshennikov } from './blog/prignat-avto-bez-moshennikov';
import { encarZakazIzMinska } from './blog/encar-zakaz-iz-minska';
import { dokumentyDlyaUchetaPrignannogoAvto } from './blog/dokumenty-dlya-ucheta-prignannogo-avto';
import { prignatAvtoIzEvropy } from './blog/prignat-avto-iz-evropy';
import { geelyGalaxyModeli } from './blog/geely-galaxy-modeli';
import { teslaModel3VersiiHighland } from './blog/tesla-model-3-versii-highland';
import { geelyXingyueLIliMonjaro } from './blog/geely-xingyue-l-ili-monjaro';
import { havalJolionIliGeelyCoolray } from './blog/haval-jolion-ili-geely-coolray';
import { bydHanLEvIliDm } from './blog/byd-han-l-ev-ili-dm';
import { elektromobilIzBelarusi } from './blog/elektromobil-iz-belarusi';
import { avtoIzEvropyCherezBelarus } from './blog/avto-iz-evropy-cherez-belarus';
import { tamozhennyyBrokerAvtoIzBelarusi } from './blog/tamozhennyy-broker-avto-iz-belarusi';
import { rastamozhennayaMashinaVBelarusi } from './blog/rastamozhennaya-mashina-v-belarusi';
import { nadoLiRastamozhivatAvtoIzBelarusi } from './blog/nado-li-rastamozhivat-avto-iz-belarusi';
import { lgotnyyUtilsbor } from './blog/lgotnyy-utilsbor';
import { postanovkaNaUchetAvtoIzBelarusi } from './blog/postanovka-na-uchet-avto-iz-belarusi';
import { utilsborNaAvtoIzBelarusi } from './blog/utilsbor-na-avto-iz-belarusi';
import { prignatMashinuIzBelarusi } from './blog/prignat-mashinu-iz-belarusi';
import { avtoIzKirgiziiIKazahstana } from './blog/avto-iz-kirgizii-i-kazahstana';
import { skolkoStoitMashinaIzBelarusi } from './blog/skolko-stoit-mashina-iz-belarusi';
import { kupitNovuyuMashinuVBelarusi } from './blog/kupit-novuyu-mashinu-v-belarusi';
import { kupitMashinuVBelarusiDlyaRossii } from './blog/kupit-mashinu-v-belarusi-dlya-rossii';
import { sbktsIEptsAvtoIzBelarusi } from './blog/sbkts-i-epts-avto-iz-belarusi';
import { rastamozhkaAvtoIzBelarusiVRossiyu } from './blog/rastamozhka-avto-iz-belarusi-v-rossiyu';
import { kupitAvtoSProbegomVBelarusi } from './blog/kupit-avto-s-probegom-v-belarusi';
import { belorusskieNomeraVRossii } from './blog/belorusskie-nomera-v-rossii';
import { belgeeVRossii } from './blog/belgee-v-rossii';
import { vnzhBelarusiDlyaRossiyan } from './blog/vnzh-belarusi-dlya-rossiyan';
import { lgotnayaRastamozhkaUkaz140 } from './blog/lgotnaya-rastamozhka-ukaz-140';
import { rastamozhkaAvtoIzEvropy } from './blog/rastamozhka-avto-iz-evropy';
import { rastamozhkaAvtoIzSsha } from './blog/rastamozhka-avto-iz-ssha';
import { prohodnoyVozrastAvto } from './blog/prohodnoy-vozrast-avto';
import { rastamozhkaAvto2027 } from './blog/rastamozhka-avto-2027';
import { avtosalonGuanchzhou2026 } from './blog/avtosalon-guanchzhou-2026';
import { novyeKitayskieAvtomobili2027 } from './blog/novye-kitayskie-avtomobili-2027';
import { voyahTaishanGibridIliElektro } from './blog/voyah-taishan-gibrid-ili-elektro';
import { zeekr8xGibridIliElektro } from './blog/zeekr-8x-gibrid-ili-elektro';
import { zeekr009VersiiGrandGlory } from './blog/zeekr-009-versii-grand-glory';
import { lynkCo900Ili900l } from './blog/lynk-co-900-ili-900l';
import { geelyGalaxyM8IliM7 } from './blog/geely-galaxy-m8-ili-m7';
import { deepalL072027 } from './blog/deepal-l07-2027';
import { tank4002027Versii } from './blog/tank-400-2027-versii';
import { weyV9xGibridIliElektro } from './blog/wey-v9x-gibrid-ili-elektro';
import { audiQ9IzKitaya } from './blog/audi-q9-iz-kitaya';
import { avatrT09 } from './blog/avatr-t09';

/** Порядок в хабе: сверху свежие */
export const articles: BlogArticle[] = [
  avtosalonGuanchzhou2026,
  novyeKitayskieAvtomobili2027,
  voyahTaishanGibridIliElektro,
  zeekr8xGibridIliElektro,
  zeekr009VersiiGrandGlory,
  lynkCo900Ili900l,
  geelyGalaxyM8IliM7,
  deepalL072027,
  tank4002027Versii,
  weyV9xGibridIliElektro,
  audiQ9IzKitaya,
  avatrT09,
  geelyMonjaroPlusObzor,
  zeekr001BatmanEditionObzor,
  lgotnayaRastamozhkaUkaz140,
  rastamozhkaAvtoIzEvropy,
  rastamozhkaAvtoIzSsha,
  prohodnoyVozrastAvto,
  rastamozhkaAvto2027,
  vnzhBelarusiDlyaRossiyan,
  belgeeVRossii,
  belorusskieNomeraVRossii,
  kupitAvtoSProbegomVBelarusi,
  rastamozhkaAvtoIzBelarusiVRossiyu,
  sbktsIEptsAvtoIzBelarusi,
  kupitMashinuVBelarusiDlyaRossii,
  kupitNovuyuMashinuVBelarusi,
  skolkoStoitMashinaIzBelarusi,
  avtoIzKirgiziiIKazahstana,
  prignatMashinuIzBelarusi,
  utilsborNaAvtoIzBelarusi,
  postanovkaNaUchetAvtoIzBelarusi,
  lgotnyyUtilsbor,
  nadoLiRastamozhivatAvtoIzBelarusi,
  rastamozhennayaMashinaVBelarusi,
  tamozhennyyBrokerAvtoIzBelarusi,
  avtoIzEvropyCherezBelarus,
  elektromobilIzBelarusi,
  bydHanLEvIliDm,
  havalJolionIliGeelyCoolray,
  geelyXingyueLIliMonjaro,
  teslaModel3VersiiHighland,
  geelyGalaxyModeli,
  prignatAvtoIzEvropy,
  dokumentyDlyaUchetaPrignannogoAvto,
  encarZakazIzMinska,
  prignatAvtoBezMoshennikov,
  copartIaaiBelarus,
  bydYuanUpVersiiIZapasHoda,
  deepalS05IliS07,
  belgeeX70IGeelyBoyue,
  geelyAtlasIliMonjaro,
  leapmotorC11Review,
  kakPropisatDatchikiDavleniyaVShinah,
  zeekrXVersiiIZapasHoda,
  avatr07IliAvatr11,
  zeekr9xVersiiICena,
  bydSongLDmIIliEv,
  xiaomiSu7IYu7,
  datchikDavleniyaVShinahBelgee,
  kiaMohaveIzKorei,
  bydSeal050607,
  bydTangPokoleniyaIVersii,
  geelyGalaxyE5IEx5ZapasHoda,
  bydSeaLion050607,
  datchikiDavleniyaShinChevroletEquinox,
  zeekr001RestaylingIKomplektacii,
  teslaModelYVersiiIZapasHoda,
  rekuperaciyaVElektromobile,
  hyundaiPalisadePokoleniya,
  deepalS07VersiiICena,
  zapasHodaElektromobilya,
  teplovoyNasosVElektromobile,
  datchikDavleniyaVShinah,
  kiaSorentoDizel,
  geelyBoyueLKomplektacii,
  jetourDashing15Ili16,
  posledovatelnyyGibrid,
  zeekr7xIzKitaya,
  changanQiyuanQ05Review,
  bydSongPlusEvIliDmI,
  lixiangL7IliL9,
  batareyaElektromobilya,
  rashodElektromobilyaNa100Km,
  masloGeely,
  pervoeToPrignannoyMashiny,
  otkudaVygodneePrignatAvto,
  skolkoZhdatAvtoIzKitaya,
  gdeZaryazhatElektromobilBelarus,
  zaryadkaElektromobilyaDoma,
  zeekr009VsDenzaD9,
  rastamozhkaAvtoBelarus,
  kakPrignatAvtoIzKorei,
  belgeeX50IGeelyCoolray,
  geelyMonjaroReview,
  kiaCarnivalPokoleniya,
  voyahModeliICeny,
  voyahFreeReview,
  gacAionYReview,
  changanUniVReview,
  bydDolphinReview,
  lixiangL9VsDenzaD9,
  geelyPrefaceVsHyundaiElantra,
  bydQinPlusReview,
  hyundaiElantraReview,
  geelyCoolrayReview,
  lixiangL9Review,
  geelyPrefaceReview,
  bydHanVsTeslaModel3,
  serviceChineseCarMinsk,
  chineseCarParts,
  rastamozhkaElektromobilya,
  skolkoStoitPrivezti,
  utilsborBelarus,
  kakProhoditPrigon,
  zapasHodaZimoy,
];

export const bySlug = (slug: string) => articles.find((a) => a.slug === slug);

/** Минуты чтения: 180 слов в минуту по русскому тексту, минимум 2 */
export function readingTime(a: BlogArticle): number {
  const text = [
    a.answer,
    ...a.sections.flatMap((s) => [
      s.h2,
      ...s.blocks.flatMap((b) => {
        if (b.t === 'p' || b.t === 'h3' || b.t === 'note') return [b.text];
        if (b.t === 'list' || b.t === 'ol') return b.items;
        if (b.t === 'table') return [...b.head, ...b.rows.flat()];
        if (b.t === 'facts') return b.items.flatMap((i) => [i.value, i.label]);
        return [];
      }),
    ]),
    ...a.faq.flatMap((f) => [f.q, f.a]),
  ].join(' ');
  return Math.max(2, Math.round(text.split(/\s+/).length / 180));
}

export const blogHub = {
  h1: 'Блог Evolution Car',
  title: 'Блог о привозе автомобилей в Беларусь – Evolution Car',
  description:
    'Как привезти автомобиль из Китая, Кореи, США и Европы в Беларусь: растаможка, ' +
    'утилизационный сбор, сроки, выбор модели и жизнь с машиной в Минске.',
  lead:
    'Разбираем то, о чём спрашивают чаще всего: сколько стоит привезти машину вместе ' +
    'с таможней, что изменилось в правилах, как проходит привоз по дням и чего ждать ' +
    'от китайского автомобиля зимой в Беларуси.',
} as const;
