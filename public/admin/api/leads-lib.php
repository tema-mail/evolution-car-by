<?php
/**
 * Заявки кабинета: этапы, архив, комментарии, история и удаление – перенос
 * хранилища EV (admin.py fetch_leads … delete_lead, admin_bulk.apply_bulk,
 * admin_lead.same_phone; в TEYES – seo_admin/ev/leads_store.py) на PHP хостинга.
 *
 * Сами заявки пишет приёмник server/lead.php строкой в ~/data/leads.jsonl.
 * Всё, что делает с заявкой владелец, лежит рядом в ~/data/lead-meta.json:
 *   { "<id>": { stage, archived_at, updated_at, history:[{at,text}], comments:[{at,text}] } }
 * Файл заявок меняет только удаление – под той же блокировкой flock, что берёт
 * приёмник при дописывании (FILE_APPEND | LOCK_EX), поэтому новая заявка,
 * пришедшая в момент удаления, не теряется.
 *
 * Правила владельца для всех ЛК: архив – шестой пункт статуса, выбор любого
 * этапа выводит из архива (03–04.11.2026); удаление – только внутри заявки,
 * через окно с предложением архива, пачкой не удаляем (27.10.2026).
 * Совместим с PHP 7.4: на хостинге веб и консоль могут быть разных версий.
 */
declare(strict_types=1);

const LEAD_STAGES = ['новая', 'в работе', 'выполнена', 'отказ'];
const LEAD_STAGE_NAMES = ['новая' => 'Новые', 'в работе' => 'В работе', 'выполнена' => 'Выполнена', 'отказ' => 'Отказ'];
const LEAD_ARCHIVE = 'archive';
const LEAD_UNARCHIVE = 'unarchive';

/** Номер заявки приёмника: EC-ГГММДД-NNNN. Всё прочее в файлы не пускаем. */
function lead_id_ok(string $id): bool
{
    return (bool) preg_match('/^EC-\d{6}-\d{4}$/', $id);
}

function lead_now(): string
{
    return (new DateTimeImmutable('now', new DateTimeZone('Europe/Minsk')))->format('c');
}

/** Читает и меняет файл под исключительной блокировкой; $fn получает содержимое, возвращает новое или null (не писать). */
function lead_locked(string $path, callable $fn)
{
    $fh = @fopen($path, 'c+');
    if (!$fh) {
        throw new RuntimeException('не открыть ' . basename($path));
    }
    try {
        flock($fh, LOCK_EX);
        $raw = stream_get_contents($fh);
        $result = $fn($raw === false ? '' : $raw);
        if (is_array($result) && array_key_exists('write', $result) && $result['write'] !== null) {
            ftruncate($fh, 0);
            rewind($fh);
            fwrite($fh, $result['write']);
            fflush($fh);
        }
        return is_array($result) ? ($result['ret'] ?? null) : null;
    } finally {
        flock($fh, LOCK_UN);
        fclose($fh);
    }
}

/** Мета заявок. Прежний stages.json (только этап) подхватываем один раз – доска не сбрасывается. */
function lead_meta_read(string $dir): array
{
    $raw = @file_get_contents($dir . '/lead-meta.json');
    $meta = $raw === false ? null : json_decode($raw, true);
    if (is_array($meta)) {
        return $meta;
    }
    $old = json_decode((string) @file_get_contents($dir . '/stages.json'), true);
    $meta = [];
    foreach (is_array($old) ? $old : [] as $id => $s) {
        if (is_array($s) && in_array($s['stage'] ?? '', LEAD_STAGES, true)) {
            $meta[$id] = ['stage' => $s['stage'], 'updated_at' => (string) ($s['at'] ?? '')];
        }
    }
    return $meta;
}

/** Правка меты под блокировкой: $fn(array &$meta) возвращает результат действия. */
function lead_meta_change(string $dir, callable $fn)
{
    return lead_locked($dir . '/lead-meta.json', function (string $raw) use ($dir, $fn) {
        $meta = json_decode($raw, true);
        if (!is_array($meta)) {
            $meta = lead_meta_read($dir);   // первый запуск: перенос stages.json
        }
        $ret = $fn($meta);
        return ['write' => json_encode($meta, JSON_UNESCAPED_UNICODE), 'ret' => $ret];
    });
}

/** Все заявки с метой, свежие сверху. Битая строка не рушит список. */
function lead_list(string $dir): array
{
    $file = $dir . '/leads.jsonl';
    if (!is_readable($file)) {
        return [];
    }
    $meta = lead_meta_read($dir);
    $out = [];
    foreach (file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $line) {
        $row = json_decode($line, true);
        if (!is_array($row) || !isset($row['id'])) {
            continue;
        }
        $m = $meta[(string) $row['id']] ?? [];
        unset($row['ip']);                       // адрес клиента кабинету не нужен
        $row['stage'] = in_array($m['stage'] ?? '', LEAD_STAGES, true) ? $m['stage'] : 'новая';
        $row['archived_at'] = (string) ($m['archived_at'] ?? '');
        $row['updated_at'] = (string) ($m['updated_at'] ?? '');
        $row['history'] = array_values($m['history'] ?? []);
        $row['comments'] = array_values($m['comments'] ?? []);
        $out[] = $row;
    }
    return array_reverse($out);
}

function lead_exists(string $dir, string $id): bool
{
    foreach (lead_list($dir) as $r) {
        if ($r['id'] === $id) {
            return true;
        }
    }
    return false;
}

/**
 * Этап, архив или возврат – одной заявке или пачке. Возвращает, сколько заявок изменено.
 * Этап снимает архив: иначе заявка «переходит» в колонку, но остаётся невидимой.
 */
function lead_apply(string $dir, array $ids, string $action): int
{
    if (!in_array($action, array_merge(LEAD_STAGES, [LEAD_ARCHIVE, LEAD_UNARCHIVE]), true)) {
        throw new InvalidArgumentException('неизвестное действие');
    }
    $known = array_column(lead_list($dir), 'id');
    $clean = array_values(array_unique(array_filter(array_map('strval', $ids), function ($id) use ($known) {
        return lead_id_ok($id) && in_array($id, $known, true);
    })));
    if (!$clean) {
        return 0;
    }
    $now = lead_now();
    return lead_meta_change($dir, function (array &$meta) use ($clean, $action, $now) {
        $n = 0;
        foreach ($clean as $id) {
            $m = $meta[$id] ?? [];
            $stage = $m['stage'] ?? 'новая';
            $arch = (string) ($m['archived_at'] ?? '');
            if ($action === LEAD_ARCHIVE) {
                if ($arch !== '') { continue; }
                $m['archived_at'] = $now;
                $text = 'в архив';
            } elseif ($action === LEAD_UNARCHIVE) {
                if ($arch === '') { continue; }
                $m['archived_at'] = '';
                $text = 'из архива на доску';
            } else {
                if ($stage === $action && $arch === '') { continue; }
                $text = ($arch !== '' ? 'Архив' : LEAD_STAGE_NAMES[$stage]) . ' → ' . LEAD_STAGE_NAMES[$action];
                $m['stage'] = $action;
                $m['archived_at'] = '';
            }
            $m['updated_at'] = $now;
            $m['history'] = array_slice(array_merge($m['history'] ?? [], [['at' => $now, 'text' => $text]]), -100);
            $meta[$id] = $m;
            $n++;
        }
        return $n;
    });
}

function lead_comment(string $dir, string $id, string $text): bool
{
    $text = trim(preg_replace('/[^\P{C}\n]+/u', '', $text) ?? '');
    if (!lead_id_ok($id) || $text === '' || !lead_exists($dir, $id)) {
        return false;
    }
    $text = mb_substr($text, 0, 2000);
    $now = lead_now();
    return (bool) lead_meta_change($dir, function (array &$meta) use ($id, $text, $now) {
        $m = $meta[$id] ?? [];
        $m['comments'] = array_slice(array_merge($m['comments'] ?? [], [['at' => $now, 'text' => $text]]), -200);
        $m['updated_at'] = $now;
        $meta[$id] = $m;
        return true;
    });
}

/** Удаление навсегда: строка из leads.jsonl и мета (комментарии, история). */
function lead_delete(string $dir, string $id): bool
{
    if (!lead_id_ok($id)) {
        return false;
    }
    $removed = lead_locked($dir . '/leads.jsonl', function (string $raw) use ($id) {
        $keep = [];
        $gone = false;
        foreach (preg_split('/\r?\n/', $raw) as $line) {
            if ($line === '') { continue; }
            $row = json_decode($line, true);
            if (is_array($row) && (string) ($row['id'] ?? '') === $id) {
                $gone = true;
                continue;
            }
            $keep[] = $line;                     // битые строки не трогаем – они не наши
        }
        return ['write' => $gone ? ($keep ? implode("\n", $keep) . "\n" : '') : null, 'ret' => $gone];
    });
    if ($removed) {
        lead_meta_change($dir, function (array &$meta) use ($id) {
            unset($meta[$id]);
            return true;
        });
    }
    return (bool) $removed;
}
