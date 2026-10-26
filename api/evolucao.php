<?php
/* =============================================================================
   Histórico de evolução (RF 11)

   GET evolucao.php → resumo da semana atual (com a anterior para comparação),
                      volume das últimas 4 semanas e os treinos finalizados
                      dessas 4 semanas (Semana 1 = a mais antiga, Semana 4 = a atual)
   ============================================================================= */

require __DIR__ . '/_bootstrap.php';

exigirMetodo('GET');
$idUsuario = exigirLogin();
$pdo = db();

$semanaAtual = new DateTimeImmutable(inicioDaSemana());
$primeira = $semanaAtual->modify('-3 weeks');

/* Totais de uma semana a partir das sessões finalizadas */
function totaisSemana(int $idUsuario, DateTimeImmutable $inicio): array
{
    $st = db()->prepare(
        "SELECT COUNT(*) AS treinos, COALESCE(SUM(volume_total), 0) AS volume,
                COALESCE(SUM(calorias_estimadas), 0) AS kcal, COALESCE(SUM(duracao_min), 0) AS minutos
           FROM sessao_treino
          WHERE id_usuario = ? AND status = 'Finalizado' AND data_inicio >= ? AND data_inicio < ?"
    );
    $st->execute([$idUsuario, $inicio->format('Y-m-d'), $inicio->modify('+7 days')->format('Y-m-d')]);
    $r = $st->fetch();
    return [
        'inicio'  => $inicio->format('Y-m-d'),
        'fim'     => $inicio->modify('+6 days')->format('Y-m-d'),
        'treinos' => (int) $r['treinos'],
        'volume'  => (float) $r['volume'],
        'kcal'    => (float) $r['kcal'],
        'minutos' => (int) $r['minutos'],
    ];
}

/* Volume semanal: lido de historico_evolucao, completando com zero as
   semanas sem treino. */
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
    $inicio = $primeira->modify("+$i weeks");
    $s = $inicio->format('Y-m-d');
    $semanas[] = [
        'numero'        => $i + 1,
        'semana_inicio' => $s,
        'semana_fim'    => $inicio->modify('+6 days')->format('Y-m-d'),
        'atual'         => $i === 3,
        'volume'        => (float) ($porSemana[$s]['volume_treino_semanal'] ?? 0),
        'treinos'       => (int) ($porSemana[$s]['treinos_concluidos'] ?? 0),
    ];
}

/* Treinos finalizados das últimas 4 semanas */
$st = $pdo->prepare(
    "SELECT id_sessao, nome_treino, data_inicio, duracao_min, volume_total, calorias_estimadas, status
       FROM sessao_treino
      WHERE id_usuario = ? AND status = 'Finalizado' AND data_inicio >= ?
      ORDER BY data_inicio DESC"
);
$st->execute([$idUsuario, $primeira->format('Y-m-d')]);
$ultimos = $st->fetchAll();

responder(
    [
        'semana'  => [
            'atual'    => totaisSemana($idUsuario, $semanaAtual),
            'anterior' => totaisSemana($idUsuario, $semanaAtual->modify('-1 week')),
        ],
        'semanas' => $semanas,
        'ultimos' => $ultimos,
    ],
    $ultimos ? 'Histórico de progresso exibido em tela' : 'Nenhum registro de atividade encontrado.'   // Msg11
);
