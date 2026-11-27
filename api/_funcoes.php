<?php
/* =============================================================================
   Regras de negócio compartilhadas entre os endpoints.
   ============================================================================= */

declare(strict_types=1);

const NIVEIS = ['Iniciante', 'Intermediário', 'Avançado'];

/* RF 10 — limite seguro, em três camadas:
   1. Salto de carga: carga acima de 30% da última sessão do exercício → janela.
   2. Progressão semanal: volume total (VTT = carga × repetições × séries) do
      grupo muscular na semana acima de 12% da base → aviso discreto; ao
      cruzar 25% → janela (uma vez por grupo por semana).
      Base = maior VTT do grupo entre as duas semanas anteriores, para que
      a volta de uma semana de descarga não conte como aumento.
   3. Faixa semanal por nível: séries do grupo muscular na semana acima do
      teto recomendado para o nível de experiência → aviso discreto.
      Faixas: Baz-Valle et al. (2022); Teixeira et al. (2018).
   Conferência das repetições: reps feitas acima do dobro da meta do treino →
   janela. Não depende de histórico, então vale desde a primeira semana. */
const LIMITE_AUMENTO_CARGA = 0.30;
const LIMITE_REPS          = 25;   // máximo de repetições por série (meta e reps feitas)
const FATOR_REPS_META      = 2;    // reps feitas > 2 × meta → confirmação
const LIMITE_VOLUME_AVISO  = 0.12;
const LIMITE_VOLUME_JANELA = 0.25;
const SEMANAS_BASE_VOLUME  = 2;
const FAIXAS_SERIES_SEMANAIS = [
    'Iniciante'     => [8, 12],
    'Intermediário' => [10, 16],
    'Avançado'      => [12, 20],
];

/* Peso usado no cálculo calórico quando o usuário ainda não informou o seu. */
const PESO_PADRAO_KG = 70.0;

/* -----------------------------------------------------------------------------
   RF 7: estimativa de gasto calórico
   Mesma fórmula do assets/js/corpus.js (Corpus.calorias), para que o valor
   salvo no banco bata com o que o usuário viu na tela.

       tempo (min) = séries × (repetições × 3 s + descanso) / 60
       kcal        = MET × peso (kg) × tempo (h)
   -------------------------------------------------------------------------- */
const SEGUNDOS_POR_REPETICAO = 3;

function estimarCalorias(float $met, ?float $pesoKg, int $series, int $repeticoes, int $descansoSeg = 90): array
{
    $peso   = $pesoKg ?: PESO_PADRAO_KG;
    $tempo  = $series * ($repeticoes * SEGUNDOS_POR_REPETICAO + $descansoSeg) / 60;
    $kcal   = $met * $peso * ($tempo / 60);
    return ['tempo_min' => round($tempo, 1), 'kcal' => round($kcal, 1)];
}

function intensidadePorMet(float $met): string
{
    if ($met < 4) return 'Leve';
    if ($met < 6) return 'Moderada';
    return 'Vigorosa';
}

/* Segunda-feira da semana de uma data (semanas começam na segunda). */
function inicioDaSemana(string $data = 'now'): string
{
    return (new DateTimeImmutable($data))->modify('monday this week')->format('Y-m-d');
}

function agora(): string
{
    return date('Y-m-d H:i:s');
}

/* -----------------------------------------------------------------------------
   Exercício: converte os campos de texto (um item por linha) em listas.
   -------------------------------------------------------------------------- */
function linhas(?string $texto): array
{
    if ($texto === null) return [];
    return array_values(array_filter(array_map('trim', preg_split('/\r?\n/', $texto)), 'strlen'));
}

function formatarExercicio(array $e): array
{
    $alertas = array_map(function (string $linha): array {
        $critico = (bool) preg_match('/^CR[ÍI]TICO:\s*/iu', $linha);
        return [
            'critico' => $critico,
            'texto'   => $critico ? preg_replace('/^CR[ÍI]TICO:\s*/iu', '', $linha) : $linha,
        ];
    }, linhas($e['alertas_seguranca'] ?? null));

    return [
        'id_exercicio'       => (int) $e['id_exercicio'],
        'nome'               => $e['nome'],
        'url_video'          => $e['url_video'],
        'url_thumb'          => $e['url_thumb'],
        'passos'             => linhas($e['instrucoes_tecnicas']),
        'alertas'            => $alertas,
        'dicas'              => linhas($e['dicas'] ?? null),
        'secundarios'        => $e['musculos_secundarios']
                                    ? array_map('trim', explode(',', $e['musculos_secundarios'])) : [],
        'equipamento'        => $e['equipamento'],
        'nivel_dificuldade'  => $e['nivel_dificuldade'],
        'met'                => (float) $e['met'],
        'id_grupo_muscular'  => (int) $e['id_grupo_muscular'],
        'grupo'              => $e['grupo'],
    ];
}

/* -----------------------------------------------------------------------------
   Treinos
   -------------------------------------------------------------------------- */
function buscarTreino(int $idUsuario, int $idTreino): ?array
{
    $st = db()->prepare('SELECT id_treino, nome, data_criacao FROM treino WHERE id_treino = ? AND id_usuario = ?');
    $st->execute([$idTreino, $idUsuario]);
    $treino = $st->fetch();
    if (!$treino) return null;

    $st = db()->prepare(
        'SELECT it.id_item_treino, it.ordem_execucao, it.numero_series, it.numero_repeticoes,
                it.tempo_descanso_seg, e.id_exercicio, e.nome, e.url_thumb, e.nivel_dificuldade,
                e.met, e.id_grupo_muscular, g.nome AS grupo
           FROM item_treino it
           JOIN exercicio e      ON e.id_exercicio = it.id_exercicio
           JOIN grupo_muscular g ON g.id_grupo_muscular = e.id_grupo_muscular
          WHERE it.id_treino = ?
          ORDER BY it.ordem_execucao'
    );
    $st->execute([$idTreino]);
    $treino['id_treino'] = (int) $treino['id_treino'];
    $treino['itens'] = array_map(function (array $i): array {
        $i['met'] = (float) $i['met'];
        return $i;
    }, $st->fetchAll());
    return $treino;
}

/* -----------------------------------------------------------------------------
   Cargas
   -------------------------------------------------------------------------- */

/* Último registro de carga do usuário naquele exercício, ignorando a sessão
   atual (senão a comparação seria com o próprio valor recém-digitado). */
function ultimaCarga(int $idUsuario, int $idExercicio, ?int $excetoSessao = null): ?array
{
    $st = db()->prepare(
        'SELECT carga_utilizada, repeticoes_feitas, data_registro
           FROM registro_carga
          WHERE id_usuario = ? AND id_exercicio = ?
            AND (id_sessao IS NULL OR id_sessao <> ?)
          ORDER BY data_registro DESC, id_registro_carga DESC
          LIMIT 1'
    );
    $st->execute([$idUsuario, $idExercicio, $excetoSessao ?? 0]);
    $r = $st->fetch();
    if (!$r) return null;
    $r['carga_utilizada'] = (float) $r['carga_utilizada'];
    return $r;
}

/* RF 10: devolve o aumento percentual quando passa do limite, ou null. */
function aumentoAbrupto(?float $cargaAnterior, float $novaCarga): ?float
{
    if ($cargaAnterior === null || $cargaAnterior <= 0) return null;
    $aumento = ($novaCarga - $cargaAnterior) / $cargaAnterior;
    return $aumento > LIMITE_AUMENTO_CARGA ? round($aumento * 100, 1) : null;
}

/* -----------------------------------------------------------------------------
   Volume semanal por grupo muscular (camadas 2 e 3)
   -------------------------------------------------------------------------- */

/* VTT e séries do grupo numa semana, opcionalmente ignorando uma sessão
   (a sessão em andamento é somada à parte, pela tela ou pela análise). */
function volumeSemanaGrupo(int $idUsuario, int $idGrupo, string $semanaInicio, ?int $excetoSessao = null): array
{
    $fim = (new DateTimeImmutable($semanaInicio))->modify('+7 days')->format('Y-m-d');
    $st = db()->prepare(
        'SELECT COALESCE(SUM(rc.carga_utilizada * rc.repeticoes_feitas * rc.series_feitas), 0) AS vtt,
                COALESCE(SUM(rc.series_feitas), 0) AS series
           FROM registro_carga rc
           JOIN exercicio e ON e.id_exercicio = rc.id_exercicio
          WHERE rc.id_usuario = ? AND e.id_grupo_muscular = ?
            AND rc.data_registro >= ? AND rc.data_registro < ?
            AND (rc.id_sessao IS NULL OR rc.id_sessao <> ?)'
    );
    $st->execute([$idUsuario, $idGrupo, $semanaInicio, $fim, $excetoSessao ?? 0]);
    $r = $st->fetch();
    return ['vtt' => (float) $r['vtt'], 'series' => (int) $r['series']];
}

/* Séries registradas na semana, por grupo muscular — todos os grupos, com
   zero nos não treinados. Mesmo critério da camada 3; é a métrica de volume
   mostrada nas telas Início e Evolução (RF 11). */
function seriesSemanaPorGrupo(int $idUsuario, string $semanaInicio): array
{
    $fim = (new DateTimeImmutable($semanaInicio))->modify('+7 days')->format('Y-m-d');
    $st = db()->prepare(
        'SELECT g.id_grupo_muscular, g.nome AS grupo, COALESCE(SUM(rc.series_feitas), 0) AS series
           FROM grupo_muscular g
           LEFT JOIN exercicio e ON e.id_grupo_muscular = g.id_grupo_muscular
           LEFT JOIN registro_carga rc ON rc.id_exercicio = e.id_exercicio
                AND rc.id_usuario = ? AND rc.data_registro >= ? AND rc.data_registro < ?
          GROUP BY g.id_grupo_muscular, g.nome
          ORDER BY g.id_grupo_muscular'
    );
    $st->execute([$idUsuario, $semanaInicio, $fim]);
    return array_map(fn ($g) => [
        'id_grupo_muscular' => (int) $g['id_grupo_muscular'],
        'grupo'             => $g['grupo'],
        'series'            => (int) $g['series'],
    ], $st->fetchAll());
}

function seriesSemana(int $idUsuario, string $semanaInicio): int
{
    return array_sum(array_column(seriesSemanaPorGrupo($idUsuario, $semanaInicio), 'series'));
}

/* Base da camada 2: maior VTT do grupo entre as semanas anteriores. */
function baseVolumeGrupo(int $idUsuario, int $idGrupo, string $semanaInicio): float
{
    $base = 0.0;
    $semana = new DateTimeImmutable($semanaInicio);
    for ($i = 1; $i <= SEMANAS_BASE_VOLUME; $i++) {
        $base = max($base, volumeSemanaGrupo($idUsuario, $idGrupo, $semana->modify("-$i weeks")->format('Y-m-d'))['vtt']);
    }
    return $base;
}

/* Reps feitas muito acima da meta: erro de digitação ou salto de esforço. */
function repsAcimaDaMeta(int $reps, int $meta): bool
{
    return $meta > 0 && $reps > $meta * FATOR_REPS_META;
}

function faixaSeries(string $nivel): array
{
    return FAIXAS_SERIES_SEMANAIS[$nivel] ?? FAIXAS_SERIES_SEMANAIS['Iniciante'];
}

/* Classifica o aumento de volume em 'ok', 'aviso' ou 'janela'. A janela só
   aparece no registro que faz a semana atingir o limite (antes < 25% ≤ depois). */
function nivelVolume(float $base, float $antes, float $depois): array
{
    if ($base <= 0) {
        return ['nivel' => 'ok', 'aumento_percentual' => null];
    }
    /* arredonda a 0,1% para 25% exatos não escaparem por erro de ponto flutuante */
    $pAntes = round($antes / $base - 1, 3);
    $pDepois = round($depois / $base - 1, 3);
    $nivel = 'ok';
    if ($pDepois >= LIMITE_VOLUME_JANELA && $pAntes < LIMITE_VOLUME_JANELA) $nivel = 'janela';
    elseif ($pDepois > LIMITE_VOLUME_AVISO) $nivel = 'aviso';
    return ['nivel' => $nivel, 'aumento_percentual' => round($pDepois * 100, 1)];
}

/* Analisa as camadas 2 e 3 para um registro de carga que está sendo salvo. */
function analisarVolume(int $idUsuario, array $sessao, int $idExercicio, float $carga, int $reps, int $series): array
{
    $pdo = db();
    $st = $pdo->prepare(
        'SELECT e.id_grupo_muscular, g.nome AS grupo FROM exercicio e
           JOIN grupo_muscular g ON g.id_grupo_muscular = e.id_grupo_muscular WHERE e.id_exercicio = ?'
    );
    $st->execute([$idExercicio]);
    $ex = $st->fetch();
    $idGrupo = (int) $ex['id_grupo_muscular'];
    $semana = inicioDaSemana();
    $idSessao = (int) $sessao['id_sessao'];

    // semana atual = outras sessões + registros desta sessão (sem o exercício atual)
    $outras = volumeSemanaGrupo($idUsuario, $idGrupo, $semana, $idSessao);
    $st = $pdo->prepare(
        'SELECT rc.id_exercicio, rc.carga_utilizada * rc.repeticoes_feitas * rc.series_feitas AS vtt, rc.series_feitas
           FROM registro_carga rc JOIN exercicio e ON e.id_exercicio = rc.id_exercicio
          WHERE rc.id_sessao = ? AND e.id_grupo_muscular = ?'
    );
    $st->execute([$idSessao, $idGrupo]);
    $vttSessao = 0.0; $seriesSessao = 0; $vttEste = 0.0; $seriesEste = 0;
    foreach ($st->fetchAll() as $r) {
        if ((int) $r['id_exercicio'] === $idExercicio) {
            $vttEste = (float) $r['vtt'];
            $seriesEste = (int) $r['series_feitas'];
        } else {
            $vttSessao += (float) $r['vtt'];
            $seriesSessao += (int) $r['series_feitas'];
        }
    }

    $antes = $outras['vtt'] + $vttSessao + $vttEste;
    $depois = $outras['vtt'] + $vttSessao + $carga * $reps * $series;
    $base = baseVolumeGrupo($idUsuario, $idGrupo, $semana);

    $st = $pdo->prepare('SELECT nivel_experiencia FROM usuario WHERE id_usuario = ?');
    $st->execute([$idUsuario]);
    $nivelUsuario = (string) $st->fetchColumn();
    [$minimo, $teto] = faixaSeries($nivelUsuario);
    $seriesSemana = $outras['series'] + $seriesSessao + $series;

    return [
        'id_grupo_muscular' => $idGrupo,
        'grupo'             => $ex['grupo'],
        'volume_base'       => round($base, 1),
        'volume_semana'     => round($depois, 1),
        'series_semana'     => $seriesSemana,
        'faixa_series'      => [$minimo, $teto],
        'nivel_experiencia' => $nivelUsuario,
        'acima_da_faixa'    => $seriesSemana > $teto,
        'faixa_antes'       => $outras['series'] + $seriesSessao + $seriesEste > $teto,
    ] + nivelVolume($base, $antes, $depois);
}

/* -----------------------------------------------------------------------------
   Sessões
   -------------------------------------------------------------------------- */
function buscarSessaoDoUsuario(int $idUsuario, int $idSessao): ?array
{
    $st = db()->prepare('SELECT * FROM sessao_treino WHERE id_sessao = ? AND id_usuario = ?');
    $st->execute([$idSessao, $idUsuario]);
    return $st->fetch() ?: null;
}

/* Recalcula a linha da semana em historico_evolucao a partir das sessões
   finalizadas. Chamada dentro da transação de finalizarSessao(). */
function atualizarHistoricoSemana(int $idUsuario, string $semanaInicio): void
{
    $fim = (new DateTimeImmutable($semanaInicio))->modify('+7 days')->format('Y-m-d');

    $st = db()->prepare(
        "SELECT COALESCE(SUM(volume_total), 0) AS volume, COUNT(*) AS treinos
           FROM sessao_treino
          WHERE id_usuario = ? AND status = 'Finalizado'
            AND data_inicio >= ? AND data_inicio < ?"
    );
    $st->execute([$idUsuario, $semanaInicio, $fim]);
    $s = $st->fetch();

    db()->prepare(
        'INSERT INTO historico_evolucao
             (data_registro, semana_inicio, volume_treino_semanal, treinos_concluidos, id_usuario)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
             data_registro = VALUES(data_registro),
             volume_treino_semanal = VALUES(volume_treino_semanal),
             treinos_concluidos = VALUES(treinos_concluidos)'
    )->execute([agora(), $semanaInicio, (float) $s['volume'], (int) $s['treinos'], $idUsuario]);
}

/* Fecha a sessão: calcula volume, duração e calorias, grava o gasto
   calórico de cada exercício e atualiza o histórico semanal. Tudo numa
   transação (RNF 03: atomicidade). Sessão sem nenhuma carga registrada é
   descartada, já que não houve treino de fato. */
function finalizarSessao(int $idUsuario, array $sessao): array
{
    $pdo = db();
    $idSessao = (int) $sessao['id_sessao'];

    $st = $pdo->prepare('SELECT peso_kg FROM usuario WHERE id_usuario = ?');
    $st->execute([$idUsuario]);
    $peso = (float) ($st->fetchColumn() ?: 0) ?: null;

    $st = $pdo->prepare(
        'SELECT rc.id_exercicio, rc.carga_utilizada, rc.repeticoes_feitas, rc.series_feitas,
                e.met, g.nome AS grupo, COALESCE(it.tempo_descanso_seg, 90) AS descanso
           FROM registro_carga rc
           JOIN exercicio e      ON e.id_exercicio = rc.id_exercicio
           JOIN grupo_muscular g ON g.id_grupo_muscular = e.id_grupo_muscular
           LEFT JOIN item_treino it ON it.id_treino = ? AND it.id_exercicio = rc.id_exercicio
          WHERE rc.id_sessao = ?'
    );
    $st->execute([$sessao['id_treino'], $idSessao]);
    $registros = $st->fetchAll();

    $pdo->beginTransaction();
    try {
        if (!$registros) {
            $pdo->prepare('DELETE FROM sessao_treino WHERE id_sessao = ?')->execute([$idSessao]);
            $pdo->commit();
            return ['descartada' => true];
        }

        $volume = 0.0;
        $kcalTotal = 0.0;
        $agora = agora();
        $insGasto = $pdo->prepare(
            'INSERT INTO gasto_caloricos
                 (tipo_exercicio, tempo_atividade, intensidade, resultado, data_registro,
                  id_usuario, id_exercicio, id_sessao)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        );

        foreach ($registros as $r) {
            $series = (int) $r['series_feitas'];
            $reps   = (int) $r['repeticoes_feitas'];
            $volume += (float) $r['carga_utilizada'] * $reps * $series;

            $est = estimarCalorias((float) $r['met'], $peso, $series, $reps, (int) $r['descanso']);
            $kcalTotal += $est['kcal'];
            $insGasto->execute([
                'Musculação (' . $r['grupo'] . ')', $est['tempo_min'], intensidadePorMet((float) $r['met']),
                $est['kcal'], $agora, $idUsuario, $r['id_exercicio'], $idSessao,
            ]);
        }

        $duracao = max(1, (int) round((time() - strtotime($sessao['data_inicio'])) / 60));

        $pdo->prepare(
            "UPDATE sessao_treino
                SET status = 'Finalizado', data_fim = ?, duracao_min = ?,
                    volume_total = ?, calorias_estimadas = ?
              WHERE id_sessao = ?"
        )->execute([$agora, $duracao, round($volume, 1), round($kcalTotal, 1), $idSessao]);

        atualizarHistoricoSemana($idUsuario, inicioDaSemana($sessao['data_inicio']));

        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        throw $e;
    }

    return [
        'descartada'         => false,
        'duracao_min'        => $duracao,
        'volume_total'       => round($volume, 1),
        'calorias_estimadas' => round($kcalTotal, 1),
        'exercicios'         => count($registros),
    ];
}
