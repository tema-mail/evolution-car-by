<?php
/**
 * Кабинет → цифры одной страницы (остров PageStats).
 *
 * Свой счётчик сайта (src/lib/counter.ts) шлёт события в /api/ev, приёмник
 * server/lead.php пишет их построчно в ~/data/events.jsonl. Читать их было
 * нечем: кабинет просил /api/admin/events у Node-сервера со старого хостинга,
 * и в карточке каждой страницы висело «Считаю…» (найдено 08.11.2026).
 *
 * Лежит внутри закрытого каталога кабинета – доступ проверяет Apache.
 *
 * GET /api/admin/events?days=30 → {days, total, actions, intents, cr, done, pages:[…], b24:[{at, page}]}
 * GET …?from=2026-12-01&to=2026-12-14 – период по дню Минска, границы включительно (вместо days);
 *   в ответе ещё split: {phone|msg|form|b24: {channels:{канал:n}, pages:{путь:n}}} – для блока
 *   «Целевые действия» раздела «Метрика и каналы» (владелец 14.12.2026, эталон TEYES /metrika/#actions).
 *   Канал пишет счётчик с 14.12.2026; у событий раньше его нет – «Канал не записан (событие до записи канала)».
 */
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

const KINDS = ['in', 'pv', 'phone', 'msg', 'open', 'quiz', 'form', 'b24'];
/** Целевое действие: человек позвонил, написал или отправил заявку. */
const ACTIONS = ['phone', 'msg', 'form', 'b24'];
/** Намерение: нажал кнопку заявки или начал квиз. */
const INTENTS = ['open', 'quiz'];

function home(): string
{
    $byFile = dirname(__DIR__, 4);
    if (is_dir($byFile . '/www')) {
        return $byFile;
    }
    return getenv('HOME') ?: $byFile;
}

$days = (int) ($_GET['days'] ?? 30);
if ($days < 1 || $days > 1825) {
    $days = 30;
}
$since = (new DateTimeImmutable('now', new DateTimeZone('UTC')))->modify("-{$days} days");
$until = null;
// Период датами: день Минска (UTC+3 круглый год), как в разделе «Заявки».
$minsk = new DateTimeZone('Europe/Minsk');
$day = static fn(string $v): ?DateTimeImmutable =>
    preg_match('/^\d{4}-\d{2}-\d{2}$/', $v) ? (DateTimeImmutable::createFromFormat('!Y-m-d', $v, $minsk) ?: null) : null;
$from = $day((string) ($_GET['from'] ?? ''));
$to = $day((string) ($_GET['to'] ?? ''));
if (isset($_GET['from']) || isset($_GET['to'])) {
    $since = $from ?? new DateTimeImmutable('2000-01-01', $minsk);
    $until = $to ? $to->modify('+1 day') : null;            // «по 14.12» = до начала 15.12
    $days = (int) ceil((($until ?? new DateTimeImmutable('now', $minsk))->getTimestamp() - $since->getTimestamp()) / 86400);
}

$file = home() . '/data/events.jsonl';
$empty = ['days' => $days, 'total' => array_fill_keys(KINDS, 0), 'actions' => 0,
          'intents' => 0, 'cr' => 0.0, 'done' => 0, 'pages' => [],
          'split' => array_fill_keys(ACTIONS, ['channels' => [], 'pages' => []])];
if (!is_readable($file)) {
    echo json_encode($empty + ['note' => 'событий ещё нет'], JSON_UNESCAPED_UNICODE);
    exit;
}

$total = array_fill_keys(KINDS, 0);
$pages = [];
// Заявки из виджета Битрикс24 поштучно – для ленты в разделе «Заявки».
// Имени и телефона тут нет: они уходят прямо в CRM Битрикса, а наш счётчик
// знает только время и страницу.
$b24 = [];
$split = array_fill_keys(ACTIONS, ['channels' => [], 'pages' => []]);
$handle = fopen($file, 'rb');
if ($handle === false) {
    http_response_code(500);
    echo json_encode(['error' => 'не читается журнал событий'], JSON_UNESCAPED_UNICODE);
    exit;
}
// Построчно: журнал растёт и целиком в память его класть незачем.
while (($line = fgets($handle)) !== false) {
    $row = json_decode($line, true);
    if (!is_array($row)) { continue; }
    $kind = (string) ($row['k'] ?? '');
    if (!in_array($kind, KINDS, true)) { continue; }
    try {
        $at = new DateTimeImmutable((string) ($row['at'] ?? ''));
        if ($at < $since || ($until !== null && $at >= $until)) { continue; }
    } catch (Exception $e) {
        continue;                                  // строка без даты в счёт не идёт
    }
    $page = (string) ($row['p'] ?? '/');
    if (!isset($pages[$page])) {
        $pages[$page] = ['page' => $page] + array_fill_keys(KINDS, 0) + ['actions' => 0];
    }
    $pages[$page][$kind]++;
    $total[$kind]++;
    if ($kind === 'b24') {
        $b24[] = ['at' => (string) $row['at'], 'page' => $page];
        if (count($b24) > 50) { array_shift($b24); }
    }
    if (in_array($kind, ACTIONS, true)) {
        $pages[$page]['actions']++;
        $ch = trim((string) ($row['c'] ?? ''));
        $ch = $ch !== '' ? mb_substr($ch, 0, 60) : 'Канал не записан (событие до записи канала)';
        $split[$kind]['channels'][$ch] = ($split[$kind]['channels'][$ch] ?? 0) + 1;
        $split[$kind]['pages'][$page] = ($split[$kind]['pages'][$page] ?? 0) + 1;
    }
}
fclose($handle);

$actions = array_sum(array_map(static fn(string $k): int => $total[$k], ACTIONS));
$intents = array_sum(array_map(static fn(string $k): int => $total[$k], INTENTS));
$done = $total['form'] + $total['b24'];

// Сверху страницы, где больше всего действий, при равенстве – где больше просмотров.
$list = array_values($pages);
usort($list, static fn(array $a, array $b): int => [$b['actions'], $b['pv']] <=> [$a['actions'], $a['pv']]);

echo json_encode([
    'days' => $days,
    'total' => $total,
    'actions' => $actions,
    'intents' => $intents,
    'cr' => $total['pv'] > 0 ? round($actions / $total['pv'] * 100, 2) : 0.0,
    'done' => $done,
    'pages' => $list,
    'b24' => array_reverse($b24),                  // свежие сверху, не больше 50
    'split' => array_map(static function (array $x): array {
        arsort($x['channels']);
        arsort($x['pages']);
        return ['channels' => (object) $x['channels'], 'pages' => (object) array_slice($x['pages'], 0, 30, true)];
    }, $split),
], JSON_UNESCAPED_UNICODE);
