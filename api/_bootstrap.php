<?php
/* =============================================================================
   Base comum de todos os endpoints da API.

   Todo endpoint começa com:   require __DIR__ . '/_bootstrap.php';

   Formato das respostas (JSON):
       sucesso → { "ok": true,  "mensagem": "...", "dados": {...} }
       erro    → { "ok": false, "erro": "..." }  com o status HTTP adequado
   ============================================================================= */

declare(strict_types=1);

require __DIR__ . '/config.php';
require __DIR__ . '/_funcoes.php';

date_default_timezone_set(FUSO_HORARIO);
ini_set('display_errors', '0');

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

/* Sessão PHP: o cookie não é acessível por JavaScript (httponly) e não é
   enviado por formulários de outros sites (SameSite=Lax). */
session_name('CORPUS_SESSAO');
session_set_cookie_params([
    'lifetime' => 0,
    'path'     => '/',
    'httponly' => true,
    'samesite' => 'Lax',
    'secure'   => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
]);
session_start();

/* Qualquer exceção não tratada vira um 500 genérico. O detalhe vai para o
   log do Apache, nunca para o navegador. */
set_exception_handler(function (Throwable $e): void {
    error_log('[Corpus] ' . $e);
    http_response_code(500);
    echo json_encode(['ok' => false, 'erro' => 'Erro interno no servidor.'], JSON_UNESCAPED_UNICODE);
});

/* -----------------------------------------------------------------------------
   Banco de dados
   -------------------------------------------------------------------------- */
function db(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', DB_HOST, DB_PORT, DB_NAME);
        $pdo = new PDO($dsn, DB_USER, DB_PASS, [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,   // prepared statements reais (contra SQL injection)
        ]);
        $pdo->exec("SET time_zone = '" . date('P') . "'");
    }
    return $pdo;
}

/* -----------------------------------------------------------------------------
   Respostas
   -------------------------------------------------------------------------- */
function responder(mixed $dados = null, string $mensagem = '', int $status = 200): never
{
    http_response_code($status);
    echo json_encode(
        ['ok' => true, 'mensagem' => $mensagem, 'dados' => $dados],
        JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION
    );
    exit;
}

function falhar(string $erro, int $status = 400, array $extra = []): never
{
    http_response_code($status);
    echo json_encode(['ok' => false, 'erro' => $erro] + $extra, JSON_UNESCAPED_UNICODE);
    exit;
}

/* -----------------------------------------------------------------------------
   Requisição
   -------------------------------------------------------------------------- */
function metodo(): string
{
    return $_SERVER['REQUEST_METHOD'] ?? 'GET';
}

function acao(): string
{
    return (string) ($_GET['acao'] ?? '');
}

/* Corpo JSON da requisição. Exigir Content-Type JSON em toda escrita impede
   que um formulário HTML de outro site dispare ações em nome do usuário. */
function entrada(): array
{
    $tipo = $_SERVER['CONTENT_TYPE'] ?? '';
    if (stripos($tipo, 'application/json') !== 0) {
        falhar('Envie os dados em JSON.', 415);
    }
    $dados = json_decode(file_get_contents('php://input') ?: '', true);
    if (!is_array($dados)) {
        falhar('JSON inválido.', 400);
    }
    return $dados;
}

function exigirMetodo(string ...$permitidos): void
{
    if (!in_array(metodo(), $permitidos, true)) {
        header('Allow: ' . implode(', ', $permitidos));
        falhar('Método não permitido.', 405);
    }
}

/* Devolve o id do usuário logado ou encerra com 401. */
function exigirLogin(): int
{
    if (empty($_SESSION['id_usuario'])) {
        falhar('Sessão expirada. Faça login novamente.', 401);
    }
    return (int) $_SESSION['id_usuario'];
}

/* -----------------------------------------------------------------------------
   Validação simples de campos
   -------------------------------------------------------------------------- */
function texto(array $d, string $campo, int $max, bool $obrigatorio = true): ?string
{
    $v = trim((string) ($d[$campo] ?? ''));
    if ($v === '') {
        if ($obrigatorio) falhar("O campo \"$campo\" é obrigatório.", 422);
        return null;
    }
    if (mb_strlen($v) > $max) {
        falhar("O campo \"$campo\" aceita no máximo $max caracteres.", 422);
    }
    return $v;
}

function inteiro(array $d, string $campo, int $min, int $max, bool $obrigatorio = true): ?int
{
    $v = $d[$campo] ?? null;
    if ($v === null || $v === '') {
        if ($obrigatorio) falhar("O campo \"$campo\" é obrigatório.", 422);
        return null;
    }
    if (filter_var($v, FILTER_VALIDATE_INT) === false || $v < $min || $v > $max) {
        falhar("O campo \"$campo\" deve ser um número inteiro entre $min e $max.", 422);
    }
    return (int) $v;
}

function decimal(array $d, string $campo, float $min, float $max, bool $obrigatorio = true): ?float
{
    $v = $d[$campo] ?? null;
    if (is_string($v)) $v = str_replace(',', '.', trim($v));
    if ($v === null || $v === '') {
        if ($obrigatorio) falhar("O campo \"$campo\" é obrigatório.", 422);
        return null;
    }
    if (!is_numeric($v) || $v < $min || $v > $max) {
        falhar("O campo \"$campo\" deve ser um número entre $min e $max.", 422);
    }
    return round((float) $v, 2);
}
