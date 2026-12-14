<?php
/**
 * Проверка public/admin/api/events.php: период датами Минска и разбивка действий по каналам и страницам.
 * Запуск (PHP есть на хостинге): php tests/events-test.php public/admin/api/events.php
 * Собирает временную папку вида HOME/www/…/admin/api + HOME/data/events.jsonl и вызывает events.php в отдельном php.
 */
declare(strict_types=1);
$src = realpath($argv[1] ?? __DIR__ . '/../public/admin/api/events.php');
$T = sys_get_temp_dir() . '/ev-test-' . getmypid();
@mkdir("$T/www/site/admin/api", 0777, true);
@mkdir("$T/data", 0777, true);
copy($src, "$T/www/site/admin/api/events.php");
$rows = [
    ['at' => '2026-11-30T20:30:00+00:00', 'k' => 'phone', 'p' => '/a/'],                       // 30.11 23:30 Минск, без канала
    ['at' => '2026-11-30T21:10:00+00:00', 'k' => 'phone', 'p' => '/a/', 'c' => 'Google реклама'], // 01.12 00:10 Минск
    ['at' => '2026-12-05T10:00:00+00:00', 'k' => 'msg', 'p' => '/b/', 'c' => 'Яндекс поиск'],
    ['at' => '2026-12-05T11:00:00+00:00', 'k' => 'b24', 'p' => '/b/', 'c' => 'Google реклама'],
    ['at' => '2026-12-05T11:00:00+00:00', 'k' => 'pv', 'p' => '/b/', 'c' => 'Google реклама'],
    ['at' => '2026-12-14T20:59:00+00:00', 'k' => 'form', 'p' => '/c/', 'c' => 'Прямой заход'],   // 14.12 23:59 Минск
    ['at' => '2026-12-14T21:01:00+00:00', 'k' => 'form', 'p' => '/c/', 'c' => 'Прямой заход'],   // 15.12 00:01 – вне
];
file_put_contents("$T/data/events.jsonl", implode("\n", array_map('json_encode', $rows)) . "\n");
function run(string $T, string $q): array {
    $code = '$_GET=[];parse_str(' . var_export($q, true) . ',$_GET);include ' . var_export("$T/www/site/admin/api/events.php", true) . ';';
    $out = shell_exec('php -r ' . escapeshellarg($code));
    return json_decode((string) $out, true) ?? ['raw' => $out];
}
$n = 0; $bad = 0;
$eq = function (string $name, $a, $b) use (&$n, &$bad) { $n++; $ok = $a === $b; if (!$ok) $bad++; echo ($ok ? 'ok   ' : 'FAIL ') . $name . ($ok ? '' : ' ' . json_encode($a, JSON_UNESCAPED_UNICODE) . ' ≠ ' . json_encode($b, JSON_UNESCAPED_UNICODE)) . "\n"; };
$d = run($T, 'from=2026-12-01&to=2026-12-14');
$eq('декабрь: звонков 1 (23:30 30.11 не в счёт)', $d['total']['phone'], 1);
$eq('декабрь: формы до 23:59 14.12, без 00:01 15.12', $d['total']['form'], 1);
$eq('декабрь: действий 4', $d['actions'], 4);
$eq('канал звонка', $d['split']['phone']['channels'], ['Google реклама' => 1]);
$eq('канал виджета', $d['split']['b24']['channels'], ['Google реклама' => 1]);
$eq('страница мессенджера', $d['split']['msg']['pages'], ['/b/' => 1]);
$eq('просмотр не действие', isset($d['split']['pv']), false);
$d = run($T, 'from=2026-11-30&to=2026-11-30');
$eq('30.11: звонок без канала', $d['split']['phone']['channels'], ['Канал не записан (событие до записи канала)' => 1]);
$d = run($T, 'from=2026-12-15');
$eq('только «с»: форма 15.12', $d['total']['form'], 1);
$d = run($T, 'days=3650');
$eq('старый вызов days – все события', $d['total']['phone'] + $d['total']['form'], 4);
$eq('старый вызов – есть b24 лента', count($d['b24']), 1);
$d = run($T, 'from=плохо&to=2026-12-01');
$eq('кривая дата «с» – без нижней границы', $d['total']['phone'], 2);
array_map('unlink', glob("$T/data/*") ?: []); unlink("$T/www/site/admin/api/events.php");
foreach (["$T/www/site/admin/api", "$T/www/site/admin", "$T/www/site", "$T/www", "$T/data", $T] as $dir) { @rmdir($dir); }
echo ($n - $bad) . "/$n\n";
exit($bad ? 1 : 0);
