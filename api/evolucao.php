<?php
/* =============================================================================
   Histórico de evolução (RF 11)

   GET evolucao.php → resumo do mês, volume das últimas 4 semanas e últimos
                      treinos finalizados
   ============================================================================= */

require __DIR__ . '/_bootstrap.php';

exigirMetodo('GET');
$idUsuario = exigirLogin();
$pdo = db();

/* Resumo do mês atual */
$inicioMes = date('Y-m-01');
$inicioProxMes = (new DateTimeImmutable($inicioMes))->modify('+1 month')->format('Y-m-d');

$st = $pdo->prepare(
    "SELECT COUNT(*) AS treinos, COALESCE(SUM(calorias_estimadas), 0) AS kcal, COALESCE(SUM(volume_total), 0) AS volume
       FROM sessao_treino
      WHERE id_usuario = ? AND status = 'Finalizado' AND data_inicio >= ? AND data_inicio < ?"
);
$st->execute([$idUsuario, $inicioMes, $inicioProxMes]);
$mes = $st->fetch();

/* Volume semanal: lido de historico_evolucao, completando com zero as
   semanas sem treino. */
$semanaAtual = new DateTimeImmutable(inicioDaSemana());
$primeira = $semanaAtual->modify('-3 weeks');

$st = $pdo->prepare(
    'SELECT semana_inicio, volume_treino_semanal, treinos_concluidos
       FROM historico_evolucao
      WHERE id_usuario = ? AND semana_inicio >= ?'
);
$st->execute([$idUsuario, $primeira->format('Y-m-d')]);
$porSemana = [];
foreach ($st->fetchAll() as $h) {
    $porSemana[$h['semana_inicio']] = $h;
}

$semanas = [];
for ($i = 0; $i < 4; $i++) {
    $s = $primeira->modify("+$i weeks")->format('Y-m-d');
    $semanas[] = [
        'semana_inicio' => $s,
        'rotulo'        => $i === 3 ? 'Atual' : 'Sem ' . ($i + 1),
        'volume'        => (float) ($porSemana[$s]['volume_treino_semanal'] ?? 0),
        'treinos'       => (int) ($porSemana[$s]['treinos_concluidos'] ?? 0),
    ];
}

/* Últimos registros */
$st = $pdo->prepare(
    "SELECT id_sessao, nome_treino, data_inicio, duracao_min, volume_total, calorias_estimadas, status
       FROM sessao_treino
      WHERE id_usuario = ? AND status = 'Finalizado'
      ORDER BY data_inicio DESC
      LIMIT 10"
);
$st->execute([$idUsuario]);
$ultimos = $st->fetchAll();

responder(
    [
        'mes'     => ['treinos' => (int) $mes['treinos'], 'kcal' => (float) $mes['kcal'], 'volume' => (float) $mes['volume']],
        'semanas' => $semanas,
        'ultimos' => $ultimos,
    ],
    $ultimos ? 'Histórico de progresso exibido em tela' : 'Nenhum registro de atividade encontrado.'   // Msg11
);
