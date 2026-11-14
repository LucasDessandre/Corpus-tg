<?php
/* =============================================================================
   Painel da tela Inicial

   GET inicio.php?id_treino=ID   (opcional: qual treino mostrar em "Treino de hoje";
                                  sem ele, usa o treino mais recente)
   ============================================================================= */

require __DIR__ . '/_bootstrap.php';

exigirMetodo('GET');
$idUsuario = exigirLogin();
$pdo = db();

/* Usuário */
$st = $pdo->prepare('SELECT nome_usuario, nivel_experiencia FROM usuario WHERE id_usuario = ?');
$st->execute([$idUsuario]);
$usuario = $st->fetch();

/* Treinos disponíveis */
$st = $pdo->prepare('SELECT id_treino, nome FROM treino WHERE id_usuario = ? ORDER BY data_criacao DESC, id_treino DESC');
$st->execute([$idUsuario]);
$treinos = $st->fetchAll();

/* Treino de hoje: o escolhido pelo usuário ou, sem escolha, o treino feito
   há mais tempo (rodízio natural A → B → C). Treino nunca feito vem primeiro. */
$idTreino = filter_var($_GET['id_treino'] ?? null, FILTER_VALIDATE_INT) ?: null;
if (!$idTreino || !in_array($idTreino, array_map('intval', array_column($treinos, 'id_treino')), true)) {
    $st = $pdo->prepare(
        "SELECT t.id_treino
           FROM treino t
           LEFT JOIN sessao_treino s ON s.id_treino = t.id_treino AND s.status = 'Finalizado'
          WHERE t.id_usuario = ?
          GROUP BY t.id_treino
          ORDER BY MAX(s.data_inicio) IS NOT NULL, MAX(s.data_inicio), t.id_treino
          LIMIT 1"
    );
    $st->execute([$idUsuario]);
    $idTreino = (int) $st->fetchColumn() ?: null;
}
$treinoHoje = $idTreino ? buscarTreino($idUsuario, $idTreino) : null;

if ($treinoHoje) {
    /* Exercícios do treino que já tiveram carga registrada hoje */
    $st = $pdo->prepare(
        'SELECT DISTINCT rc.id_exercicio
           FROM registro_carga rc
           JOIN sessao_treino s ON s.id_sessao = rc.id_sessao
          WHERE rc.id_usuario = ? AND s.id_treino = ? AND DATE(rc.data_registro) = ?'
    );
    $st->execute([$idUsuario, $idTreino, date('Y-m-d')]);
    $feitos = array_map('intval', $st->fetchAll(PDO::FETCH_COLUMN));
    foreach ($treinoHoje['itens'] as &$item) {
        $item['concluido'] = in_array((int) $item['id_exercicio'], $feitos, true);
    }
    unset($item);
}

/* Sessão em andamento */
$st = $pdo->prepare(
    "SELECT id_sessao, id_treino, nome_treino, data_inicio
       FROM sessao_treino WHERE id_usuario = ? AND status = 'Em andamento'
      ORDER BY data_inicio DESC LIMIT 1"
);
$st->execute([$idUsuario]);
$sessaoAtiva = $st->fetch() ?: null;

/* Resumo da semana (esta x anterior): treinos finalizados e séries registradas */
$estaSemana = inicioDaSemana();
$semanaPassada = (new DateTimeImmutable($estaSemana))->modify('-7 days')->format('Y-m-d');
$proxima = (new DateTimeImmutable($estaSemana))->modify('+7 days')->format('Y-m-d');

$st = $pdo->prepare(
    "SELECT COUNT(*) AS treinos
       FROM sessao_treino
      WHERE id_usuario = ? AND status = 'Finalizado' AND data_inicio >= ? AND data_inicio < ?"
);
$st->execute([$idUsuario, $estaSemana, $proxima]);
$atual = $st->fetch();
$st->execute([$idUsuario, $semanaPassada, $estaSemana]);
$anterior = $st->fetch();

/* Dias seguidos: conta para trás a partir de hoje (ou de ontem, se ainda
   não treinou hoje) enquanto houver treino finalizado em cada dia. */
$st = $pdo->prepare(
    "SELECT DISTINCT DATE(data_inicio) AS dia
       FROM sessao_treino WHERE id_usuario = ? AND status = 'Finalizado'
      ORDER BY dia DESC LIMIT 400"
);
$st->execute([$idUsuario]);
$dias = $st->fetchAll(PDO::FETCH_COLUMN);
$sequencia = 0;
$esperado = new DateTimeImmutable('today');
if ($dias && $dias[0] !== $esperado->format('Y-m-d')) {
    $esperado = $esperado->modify('-1 day');
}
foreach ($dias as $dia) {
    if ($dia !== $esperado->format('Y-m-d')) break;
    $sequencia++;
    $esperado = $esperado->modify('-1 day');
}

responder([
    'usuario'      => $usuario,
    'treinos'      => $treinos,
    'treino_hoje'  => $treinoHoje,
    'sessao_ativa' => $sessaoAtiva,
    'semana'       => [
        'treinos'                => (int) $atual['treinos'],
        'treinos_semana_passada' => (int) $anterior['treinos'],
        'series'                 => seriesSemana($idUsuario, $estaSemana),
        'series_semana_passada'  => seriesSemana($idUsuario, $semanaPassada),
        'dias_seguidos'          => $sequencia,
    ],
]);
