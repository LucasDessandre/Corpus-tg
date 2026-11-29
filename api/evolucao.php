<?php

require __DIR__ . '/_bootstrap.php';

exigirMetodo('GET');
$idUsuario = exigirLogin();
$pdo = db();

$semanaAtual = new DateTimeImmutable(inicioDaSemana());
$primeira = $semanaAtual->modify('-3 weeks');

function totaisSemana(int $idUsuario, DateTimeImmutable $inicio): array
{
    $st = db()->prepare(
        "SELECT COUNT(*) AS treinos, COALESCE(SUM(calorias_estimadas), 0) AS kcal,
                COALESCE(SUM(duracao_min), 0) AS minutos
           FROM sessao_treino
          WHERE id_usuario = ? AND status = 'Finalizado' AND data_inicio >= ? AND data_inicio < ?"
    );
    $st->execute([$idUsuario, $inicio->format('Y-m-d'), $inicio->modify('+7 days')->format('Y-m-d')]);
    $r = $st->fetch();
    return [
        'inicio'  => $inicio->format('Y-m-d'),
        'fim'     => $inicio->modify('+6 days')->format('Y-m-d'),
        'treinos' => (int) $r['treinos'],
        'series'  => seriesSemana($idUsuario, $inicio->format('Y-m-d')),
        'kcal'    => (float) $r['kcal'],
        'minutos' => (int) $r['minutos'],
    ];
}

$semanas = [];
for ($i = 0; $i < 4; $i++) {
    $t = totaisSemana($idUsuario, $primeira->modify("+$i weeks"));
    $semanas[] = [
        'numero'        => $i + 1,
        'semana_inicio' => $t['inicio'],
        'semana_fim'    => $t['fim'],
        'atual'         => $i === 3,
        'series'        => $t['series'],
        'treinos'       => $t['treinos'],
    ];
}

$st = $pdo->prepare('SELECT nivel_experiencia FROM usuario WHERE id_usuario = ?');
$st->execute([$idUsuario]);
$nivel = (string) $st->fetchColumn();

$st = $pdo->prepare(
    "SELECT s.id_sessao, s.nome_treino, s.data_inicio, s.duracao_min, s.calorias_estimadas, s.status,
            (SELECT COALESCE(SUM(rc.series_feitas), 0) FROM registro_carga rc WHERE rc.id_sessao = s.id_sessao) AS series
       FROM sessao_treino s
      WHERE s.id_usuario = ? AND s.status = 'Finalizado' AND s.data_inicio >= ?
      ORDER BY s.data_inicio DESC"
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
        'grupos'  => [
            'nivel'  => $nivel,
            'faixa'  => faixaSeries($nivel),
            'series' => seriesSemanaPorGrupo($idUsuario, $semanaAtual->format('Y-m-d')),
        ],
        'ultimos' => $ultimos,
    ],
    $ultimos ? 'Histórico de progresso exibido em tela' : 'Nenhum registro de atividade encontrado.'
);
