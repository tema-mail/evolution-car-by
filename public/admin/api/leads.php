<?php
/**
 * Кабинет → «Заявки»: чтение и смена этапа.
 *
 * Почему файл лежит здесь, а не в /api/ основного домена: кабинет открыт на
 * поддомене admin.evolutioncar.by, и относительный путь из него ведёт сюда же,
 * в закрытый паролем каталог. Значит доступ проверяет сам Apache – паролем или
 * меткой «запомнить меня», – а скрипту не нужно ни токенов, ни заголовков.
 * Прежний кабинет брал логин с паролем из хранилища браузера, которое
 * заполнял замок со старого хостинга; замка нет с 03.11.2026, и заголовок
 * уходил пустым – отсюда вечное «Загружаем заявки…» (найдено 08.11.2026).
 *
 * Данные: тот же ~/data/leads.jsonl, куда пишет приёмник server/lead.php;
 * этапы, архив, комментарии и история – в lead-meta.json (leads-lib.php).
 *
 * GET   /api/leads.php                 – список, свежие сверху
 * PATCH /api/leads.php?id=<id>         – {"stage":"новая|в работе|выполнена|отказ|archive"} (прежний вид)
 * POST  /api/leads.php  JSON {"action":…}:
 *   stage   {id, stage}                – этап одной заявки; stage=archive – в архив
 *   bulk    {ids:[…], to}              – пачкой: этап, archive или unarchive (удаления пачкой нет)
 *   comment {id, text}                 – комментарий
 *   delete  {id}                       – удалить навсегда (кабинет спрашивает окном с архивом)
 * Пишущие запросы – только JSON и только со своего адреса: чужая страница
 * не отправит JSON без разрешения CORS, а его здесь нет.
 */
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

/**
 * Домашний каталог и хранилище – ровно те же, что у приёмника server/lead.php:
 * заявки пишет он, читаем их мы, и расходиться им нельзя. Отсюда до дома на
 * один уровень дальше, чем от приёмника: тот лежит в api/, а мы в admin/api/.
 */
function home(): string
{
    $byFile = dirname(__DIR__, 4);
    if (is_dir($byFile . '/www')) {
        return $byFile;
    }
    return getenv('HOME') ?: $byFile;
}

function dataDir(): string
{
    return home() . '/data';
}

require __DIR__ . '/leads-lib.php';

function reply(int $code, array $body): void
{
    http_response_code($code);
    echo json_encode($body, JSON_UNESCAPED_UNICODE);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$dir = dataDir();

if ($method === 'PATCH' || $method === 'POST') {
    $origin = (string) ($_SERVER['HTTP_ORIGIN'] ?? '');
    $ctype = (string) ($_SERVER['CONTENT_TYPE'] ?? '');
    if (($origin !== '' && $origin !== 'https://admin.evolutioncar.by') || stripos($ctype, 'application/json') !== 0) {
        reply(403, ['ok' => false, 'error' => 'запрос не из кабинета']);
    }
    $body = json_decode((string) file_get_contents('php://input'), true);
    if (!is_array($body)) {
        reply(400, ['ok' => false, 'error' => 'нужен JSON']);
    }
    $action = (string) ($body['action'] ?? 'stage');
    $id = (string) ($body['id'] ?? $_GET['id'] ?? '');
    try {
        if ($action === 'stage') {
            $stage = (string) ($body['stage'] ?? '');
            if (!lead_id_ok($id) || !in_array($stage, array_merge(LEAD_STAGES, [LEAD_ARCHIVE, LEAD_UNARCHIVE]), true)) {
                reply(400, ['ok' => false, 'error' => 'нужен номер заявки и этап из списка']);
            }
            if (!lead_exists($dir, $id)) {
                reply(404, ['ok' => false, 'error' => 'заявка не найдена']);
            }
            lead_apply($dir, [$id], $stage);
        } elseif ($action === 'bulk') {
            $ids = is_array($body['ids'] ?? null) ? array_slice($body['ids'], 0, 500) : [];
            $n = lead_apply($dir, $ids, (string) ($body['to'] ?? ''));
            reply(200, ['ok' => true, 'changed' => $n, 'leads' => lead_list($dir)]);
        } elseif ($action === 'comment') {
            if (!lead_comment($dir, $id, (string) ($body['text'] ?? ''))) {
                reply(400, ['ok' => false, 'error' => 'пустой комментарий или нет такой заявки']);
            }
        } elseif ($action === 'delete') {
            if (!lead_delete($dir, $id)) {
                reply(404, ['ok' => false, 'error' => 'заявка не найдена']);
            }
        } else {
            reply(400, ['ok' => false, 'error' => 'неизвестное действие']);
        }
    } catch (InvalidArgumentException $e) {
        reply(400, ['ok' => false, 'error' => $e->getMessage()]);
    } catch (Throwable $e) {
        error_log('[leads] ' . $e->getMessage());
        reply(500, ['ok' => false, 'error' => 'не удалось записать – попробуйте ещё раз']);
    }
    // В ответе – свежий список: кабинет перерисовывает доску тем, что реально сохранилось.
    reply(200, ['ok' => true, 'id' => $id, 'leads' => lead_list($dir)]);
}

$leads = lead_list($dir);

// Заодно отдаём состояние каналов: кабинет на поддомене, и запрос к
// /api/health основного домена из него упёрся бы в правила браузера о
// чужом домене. Читаем те же настройки, что и приёмник.
$env = @file_get_contents(home() . '/lead.env') ?: '';
$telegram = (bool) preg_match('/^TG_CHAT=\S+/m', (string) $env);
$crm = (bool) preg_match('/^B24_HOOK=\S+/m', (string) $env);

echo json_encode([
    'leads' => $leads,
    'count' => count($leads),
    'telegram' => $telegram,
    'crm' => $crm,
], JSON_UNESCAPED_UNICODE);
