<?php
/* =============================================================================
   Regras de negócio compartilhadas entre os endpoints.
   ============================================================================= */

declare(strict_types=1);

const NIVEIS = ['Iniciante', 'Intermediário', 'Avançado'];

/* RF 10: aumento acima deste percentual em relação à última carga gera alerta. */
const LIMITE_AUMENTO_CARGA = 0.30;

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
                e.met, g.nome AS grupo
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
