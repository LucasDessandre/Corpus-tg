<?php
/* =============================================================================
   Histórico de evolução (RF 11)

   GET evolucao.php → resumo da semana atual (com a anterior para comparação),
                      séries das últimas 4 semanas, séries desta semana por
                      grupo muscular (com a faixa do nível) e os treinos
                      finalizados dessas 4 semanas (Semana 1 = a mais antiga,
                      Semana 4 = a atual)

   O volume é medido em séries por grupo muscular, e não em tonelagem
   (carga × reps × séries): na tonelagem, 1 rep com 100 kg vale o mesmo que
   100 reps com 1 kg. A força de cada exercício é mostrada pela força
   estimada (1RM), calculada na tela a partir de cargas.php.
   ============================================================================= */

require __DIR__ . '/_bootstrap.php';

exigirMetodo('GET');
$idUsuario = exigirLogin();
$pdo = db();

$semanaAtual = new DateTimeImmutable(inicioDaSemana());
$primeira = $semanaAtual->modify('-3 weeks');

/* Totais de uma semana: treinos, calorias e minutos das sessões
   finalizadas; séries de todos os registros da semana. */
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

/* Séries desta semana por grupo muscular x faixa do nível (RF 10, camada 3) */
$st = $pdo->prepare('SELECT nivel_experiencia FROM usuario WHERE id_usuario = ?');
$st->execute([$idUsuario]);
$nivel = (string) $st->fetchColumn();

/* Treinos finalizados das últimas 4 semanas, com as séries de cada um */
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
    $ultimos ? 'Histórico de progresso exibido em tela' : 'Nenhum registro de atividade encontrado.'   // Msg11
);
