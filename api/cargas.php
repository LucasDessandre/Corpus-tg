<?php
/* =============================================================================
   Registro de carga e feedback (RF 10)

   POST cargas.php   { id_sessao, id_exercicio, carga_utilizada, repeticoes_feitas,
                       confirmar_sobrecarga? }
       Se a carga passar de +30% da anterior (camada 1) ou se o registro fizer o
       volume semanal do grupo muscular cruzar +25% da base (camada 2), ou se as
       repetições passarem do dobro da meta do treino, e
       confirmar_sobrecarga não vier true, responde 409 com alerta_sobrecarga:
       a tela mostra o aviso e o usuário decide entre reduzir ou manter
       (cenário alternativo A). A resposta de sucesso traz a análise de volume
       (camadas 2 e 3) para os avisos discretos. Regras em _funcoes.php.

   GET  cargas.php?id_exercicio=ID   → histórico de cargas do exercício (RF 11)
   GET  cargas.php?acao=exercicios   → exercícios que o usuário já registrou
   ============================================================================= */

require __DIR__ . '/_bootstrap.php';

$idUsuario = exigirLogin();
$pdo = db();

switch (metodo()) {

    case 'GET':
        if (acao() === 'exercicios') {
            $st = $pdo->prepare(
                'SELECT e.id_exercicio, e.nome, COUNT(*) AS registros, MAX(rc.data_registro) AS ultimo
                   FROM registro_carga rc
                   JOIN exercicio e ON e.id_exercicio = rc.id_exercicio
                  WHERE rc.id_usuario = ?
                  GROUP BY e.id_exercicio, e.nome
                  ORDER BY ultimo DESC'
            );
            $st->execute([$idUsuario]);
            responder($st->fetchAll());
        }

        $idEx = filter_var($_GET['id_exercicio'] ?? null, FILTER_VALIDATE_INT);
        if (!$idEx) falhar('Exercício inválido.', 422);
        $st = $pdo->prepare(
            'SELECT carga_utilizada, repeticoes_feitas, series_feitas, alerta_sobrecarga, data_registro
               FROM registro_carga
              WHERE id_usuario = ? AND id_exercicio = ?
              ORDER BY data_registro
              LIMIT 60'
        );
        $st->execute([$idUsuario, $idEx]);
        responder($st->fetchAll());

    case 'POST':
        $d = entrada();
        $idSessao    = inteiro($d, 'id_sessao', 1, PHP_INT_MAX);
        $idExercicio = inteiro($d, 'id_exercicio', 1, PHP_INT_MAX);
        $carga       = decimal($d, 'carga_utilizada', 0, 1000);
        $reps        = inteiro($d, 'repeticoes_feitas', 0, LIMITE_REPS);
        $confirmou   = ($d['confirmar_sobrecarga'] ?? false) === true;

        $sessao = buscarSessaoDoUsuario($idUsuario, $idSessao);
        if (!$sessao) falhar('Sessão não encontrada.', 404);
        if ($sessao['status'] !== 'Em andamento') falhar('Este treino já foi finalizado.', 409);

        /* O exercício precisa fazer parte do treino da sessão. */
        $st = $pdo->prepare('SELECT numero_series, numero_repeticoes FROM item_treino WHERE id_treino = ? AND id_exercicio = ?');
        $st->execute([$sessao['id_treino'], $idExercicio]);
        $meta = $st->fetch();
        if ($meta === false) falhar('Este exercício não faz parte do treino em andamento.', 422);
        $series   = (int) $meta['numero_series'];
        $metaReps = (int) $meta['numero_repeticoes'];

        /* Camada 1: salto de carga em relação à última sessão do exercício. */
        $anterior = ultimaCarga($idUsuario, $idExercicio, $idSessao);
        $aumento  = aumentoAbrupto($anterior['carga_utilizada'] ?? null, $carga);
        /* Camadas 2 e 3: volume semanal do grupo muscular. */
        $volume = analisarVolume($idUsuario, $sessao, $idExercicio, $carga, $reps, $series);
        /* Repetições muito acima da meta (vale mesmo sem semanas anteriores). */
        $repsAcima = repsAcimaDaMeta($reps, $metaReps);

        if (($aumento !== null || $volume['nivel'] === 'janela' || $repsAcima) && !$confirmou) {
            falhar(
                'Aumento acima do limite seguro. Confirme para manter o valor.',
                409,
                [
                    'alerta_sobrecarga'  => true,
                    'carga_anterior'     => $anterior['carga_utilizada'] ?? null,
                    'aumento_percentual' => $aumento,
                    'volume'             => $volume,
                    'reps_acima_meta'    => $repsAcima,
                    'meta_repeticoes'    => $metaReps,
                ]
            );
        }

        /* Marca o registro que ficou acima do limite seguro com a confirmação do usuário. */
        $acimaDoLimite = $aumento !== null || $repsAcima
            || ($volume['aumento_percentual'] !== null && $volume['aumento_percentual'] >= LIMITE_VOLUME_JANELA * 100);

        /* Um registro por exercício por sessão: salvar de novo atualiza. */
        $st = $pdo->prepare('SELECT id_registro_carga FROM registro_carga WHERE id_sessao = ? AND id_exercicio = ?');
        $st->execute([$idSessao, $idExercicio]);
        $idRegistro = $st->fetchColumn();

        if ($idRegistro) {
            $pdo->prepare(
                'UPDATE registro_carga
                    SET carga_utilizada = ?, repeticoes_feitas = ?, series_feitas = ?,
                        alerta_sobrecarga = ?, data_registro = ?
                  WHERE id_registro_carga = ?'
            )->execute([$carga, $reps, $series, $acimaDoLimite ? 1 : 0, agora(), $idRegistro]);
        } else {
            $pdo->prepare(
                'INSERT INTO registro_carga
                     (carga_utilizada, repeticoes_feitas, series_feitas, alerta_sobrecarga,
                      data_registro, id_usuario, id_exercicio, id_sessao)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
            )->execute([$carga, $reps, $series, $acimaDoLimite ? 1 : 0, agora(), $idUsuario, $idExercicio, $idSessao]);
            $idRegistro = $pdo->lastInsertId();
        }

        responder(
            ['id_registro_carga' => (int) $idRegistro, 'carga_utilizada' => $carga, 'repeticoes_feitas' => $reps,
             'series_feitas' => $series, 'volume' => $volume],
            'Registro de carga concluído'                                                    // Msg10
        );

    default:
        exigirMetodo('GET', 'POST');
}
