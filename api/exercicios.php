<?php
/* =============================================================================
   Biblioteca de exercícios (RF 3, RF 4, RF 5, RF 6)

   GET exercicios.php              → todos os exercícios + grupos com contagem
   GET exercicios.php?grupo=ID     → só os exercícios daquele grupo (RF 4)
   GET exercicios.php?id=ID        → um exercício
   ============================================================================= */

require __DIR__ . '/_bootstrap.php';

exigirMetodo('GET');
exigirLogin();   // RF 3: pré-condição "o usuário deve estar logado"

$sqlBase =
    'SELECT e.*, g.nome AS grupo
       FROM exercicio e
       JOIN grupo_muscular g ON g.id_grupo_muscular = e.id_grupo_muscular';

if (isset($_GET['id'])) {
    $id = filter_var($_GET['id'], FILTER_VALIDATE_INT);
    if ($id === false) falhar('Exercício inválido.', 422);
    $st = db()->prepare("$sqlBase WHERE e.id_exercicio = ?");
    $st->execute([$id]);
    $e = $st->fetch();
    if (!$e) falhar('Exercício não encontrado.', 404);
    responder(formatarExercicio($e));
}

$grupo = null;
if (isset($_GET['grupo']) && $_GET['grupo'] !== '') {
    $grupo = filter_var($_GET['grupo'], FILTER_VALIDATE_INT);
    if ($grupo === false) falhar('Grupo muscular inválido.', 422);
}

if ($grupo) {
    $st = db()->prepare("$sqlBase WHERE e.id_grupo_muscular = ? ORDER BY e.nome");
    $st->execute([$grupo]);
} else {
    $st = db()->query("$sqlBase ORDER BY g.id_grupo_muscular, e.nome");
}
$exercicios = array_map('formatarExercicio', $st->fetchAll());

$grupos = db()->query(
    'SELECT g.id_grupo_muscular, g.nome, COUNT(e.id_exercicio) AS total
       FROM grupo_muscular g
       LEFT JOIN exercicio e ON e.id_grupo_muscular = g.id_grupo_muscular
      GROUP BY g.id_grupo_muscular, g.nome
      ORDER BY g.id_grupo_muscular'
)->fetchAll();

$mensagem = $exercicios
    ? ($grupo ? 'Filtro aplicado com sucesso' : 'Biblioteca carregada com sucesso')       // Msg3 / Msg4
    : 'Nenhum exercício encontrado para este grupo muscular.';                            // Msg4

responder(['grupos' => $grupos, 'exercicios' => $exercicios], $mensagem);
