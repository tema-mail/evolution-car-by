<?php
/**
 * Проверка public/admin/api/leads-lib.php на временной папке.
 * Запуск (PHP есть на хостинге, на маке – нет):
 *   php tests/leads-lib-test.php public/admin/api/leads-lib.php
 * Код выхода 0 – все проверки прошли.
 */
declare(strict_types=1);

require $argv[1] ?? __DIR__ . '/../public/admin/api/leads-lib.php';

$dir = sys_get_temp_dir() . '/leads-test-' . getmypid();
@mkdir($dir);
$fail = 0;
function ok(bool $cond, string $what): void
{
    global $fail;
    echo ($cond ? 'PASS ' : 'FAIL ') . $what . "\n";
    if (!$cond) { $fail++; }
}
$lead = function (string $id, string $phone) {
    return json_encode(['id' => $id, 'at' => '2026-12-14T10:00:00+00:00', 'form' => 'Пять шагов',
        'fields' => ['Name' => 'Анна', 'Phone' => $phone, 'Page' => '/'], 'items' => [], 'ip' => '1.2.3.4'],
        JSON_UNESCAPED_UNICODE) . "\n";
};
file_put_contents("$dir/leads.jsonl", $lead('EC-261214-0001', '+375 29 111-11-11') . "битая строка\n"
    . $lead('EC-261214-0002', '+375 29 222-22-22') . $lead('EC-261214-0003', '+375 29 111-11-11'));
file_put_contents("$dir/stages.json", json_encode(['EC-261214-0002' => ['stage' => 'в работе', 'at' => 'x']], JSON_UNESCAPED_UNICODE));

$l = lead_list($dir);
ok(count($l) === 3, 'битая строка пропущена, заявок 3');
ok($l[0]['id'] === 'EC-261214-0003', 'свежие сверху');
ok(!isset($l[0]['ip']), 'адрес клиента не отдаётся');
ok($l[1]['stage'] === 'в работе', 'этап из прежнего stages.json подхвачен');

ok(lead_apply($dir, ['EC-261214-0001'], 'выполнена') === 1, 'этап сменился');
ok(lead_apply($dir, ['EC-261214-0001'], 'выполнена') === 0, 'тот же этап второй раз – без записи');
ok(lead_apply($dir, ['EC-261214-0001', 'EC-261214-0003', '../x', 'EC-999999-0000'], 'archive') === 2, 'архив пачкой, чужие номера отброшены');
$by = array_column(lead_list($dir), null, 'id');
ok($by['EC-261214-0001']['archived_at'] !== '' && $by['EC-261214-0001']['stage'] === 'выполнена', 'в архиве этап сохранён');
ok($by['EC-261214-0002']['stage'] === 'в работе', 'перенос stages.json не потерялся после первой записи');
ok(lead_apply($dir, ['EC-261214-0003'], 'отказ') === 1, 'этап у заявки в архиве');
$by = array_column(lead_list($dir), null, 'id');
ok($by['EC-261214-0003']['archived_at'] === '', 'этап выводит из архива');
ok(end($by['EC-261214-0003']['history'])['text'] === 'Архив → Отказ', 'история: Архив → Отказ');
ok(lead_apply($dir, ['EC-261214-0001'], 'unarchive') === 1, 'возврат из архива');
$threw = false;
try { lead_apply($dir, ['EC-261214-0001'], 'удалить'); } catch (InvalidArgumentException $e) { $threw = true; }
ok($threw, 'неизвестное действие – отказ (удаления пачкой нет)');

ok(lead_comment($dir, 'EC-261214-0002', "  Перезвонить\nв пятницу "), 'комментарий записан');
ok(!lead_comment($dir, 'EC-261214-0002', '   '), 'пустой комментарий – нет');
ok(!lead_comment($dir, 'EC-261214-0009', 'x'), 'комментарий к несуществующей – нет');
$by = array_column(lead_list($dir), null, 'id');
ok($by['EC-261214-0002']['comments'][0]['text'] === "Перезвонить\nв пятницу", 'текст комментария без пробелов по краям');

ok(lead_delete($dir, 'EC-261214-0002'), 'удаление');
ok(!lead_delete($dir, 'EC-261214-0002'), 'повторное удаление – нечего');
$raw = file_get_contents("$dir/leads.jsonl");
ok(strpos($raw, 'EC-261214-0002') === false && strpos($raw, 'битая строка') !== false, 'удалена одна строка, чужие не тронуты');
ok(!isset(lead_meta_read($dir)['EC-261214-0002']), 'мета удалённой снята');
file_put_contents("$dir/leads.jsonl", $lead('EC-261214-0004', '+375 29 444-44-44'), FILE_APPEND | LOCK_EX);
ok(count(lead_list($dir)) === 3, 'дописывание приёмником после удаления работает');

array_map('unlink', glob("$dir/*"));
rmdir($dir);
echo $fail ? "ПРОВАЛОВ: $fail\n" : "ВСЕ ПРОВЕРКИ ПРОШЛИ\n";
exit($fail ? 1 : 0);
