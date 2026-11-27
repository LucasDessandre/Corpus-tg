<?php
/* =============================================================================
   Sessões de treino (tela Acompanhamento)

   GET  sessoes.php?id=ID               → sessão + exercícios do treino, com a
                                          última carga e o registro desta sessão
   GET  sessoes.php                     → últimas sessões finalizadas
   POST sessoes.php?acao=iniciar        { id_treino }
   POST sessoes.php?acao=finalizar      { id_sessao }
   GET  sessoes.php?acao=detalhe&id=ID  → treino já feito, como foi registrado
   DELETE sessoes.php?id=ID             → remove um treino finalizado
   DELETE sessoes.php?acao=historico    → apaga todo o histórico de treinos
   ============================================================================= */

require __DIR__ . '/_bootstrap.php';

$idUsuario = exigirLogin();
$pdo = db();

switch (metodo() . ':' . acao()) {

    case 'GET:':
        if (isset($_GET['id'])) {
            $id = filter_var($_GET['id'], FILTER_VALIDATE_INT);
            $sessao = $id ? buscarSessaoDoUsuario($idUsuario, $id) : null;
            if (!$sessao) falhar('Sessão não encontrada.', 404);

            $treino = $sessao['id_treino'] ? buscarTreino($idUsuario, (int) $sessao['id_treino']) : null;
            $itens  = $treino['itens'] ?? [];

            $stReg = $pdo->prepare(
                'SELECT id_registro_carga, carga_utilizada, repeticoes_feitas, series_feitas
                   FROM registro_carga WHERE id_sessao = ? AND id_exercicio = ?'
            );
            foreach ($itens as &$item) {
                $item['ultima_carga'] = ultimaCarga($idUsuario, (int) $item['id_exercicio'], $id);
                $stReg->execute([$id, $item['id_exercicio']]);
                $item['registro'] = $stReg->fetch() ?: null;
            }
            unset($item);

            /* Camadas 2 e 3 (RF 10): base e volume da semana de cada grupo
               muscular do treino, sem esta sessão — a tela soma os registros
               desta sessão e calcula os avisos em tempo real. */
            $semana = inicioDaSemana();
            /* Último registro do grupo nesta semana fora desta sessão: a tela
               explica que o volume somado vem também desse outro treino. */
            $stOutro = $pdo->prepare(
                'SELECT MAX(rc.data_registro)
                   FROM registro_carga rc JOIN exercicio e ON e.id_exercicio = rc.id_exercicio
                  WHERE rc.id_usuario = ? AND e.id_grupo_muscular = ? AND rc.data_registro >= ?
                    AND (rc.id_sessao IS NULL OR rc.id_sessao <> ?)'
            );
            $grupos = [];
            foreach ($itens as $item) {
                $g = (int) $item['id_grupo_muscular'];
                if (isset($grupos[$g])) continue;
                $outras = volumeSemanaGrupo($idUsuario, $g, $semana, $id);
                $stOutro->execute([$idUsuario, $g, $semana, $id]);
                $grupos[$g] = [
                    'id_grupo_muscular' => $g,
                    'grupo'             => $item['grupo'],
                    'volume_base'       => round(baseVolumeGrupo($idUsuario, $g, $semana), 1),
                    'volume_outras'     => round($outras['vtt'], 1),
                    'series_outras'     => $outras['series'],
                    'outro_treino'      => $stOutro->fetchColumn() ?: null,
                ];
            }
            $st = $pdo->prepare('SELECT nivel_experiencia FROM usuario WHERE id_usuario = ?');
            $st->execute([$idUsuario]);
            $nivel = (string) $st->fetchColumn();

            $sessao['itens'] = $itens;
            $sessao['volume_grupos'] = array_values($grupos);
            $sessao['limites'] = [
                'carga'          => LIMITE_AUMENTO_CARGA * 100,
                'volume_aviso'   => LIMITE_VOLUME_AVISO * 100,
                'volume_janela'  => LIMITE_VOLUME_JANELA * 100,
                'nivel'          => $nivel,
                'faixa_series'   => faixaSeries($nivel),
                'reps_max'       => LIMITE_REPS,
                'reps_fator'     => FATOR_REPS_META,
            ];
            $sessao['segundos_decorridos'] = max(0, time() - strtotime($sessao['data_inicio']));
            responder($sessao);
        }

        $limite = min(50, max(1, (int) ($_GET['limite'] ?? 10)));
        $st = $pdo->prepare(
            "SELECT id_sessao, nome_treino, data_inicio, data_fim, duracao_min, volume_total, calorias_estimadas, status
               FROM sessao_treino
              WHERE id_usuario = ? AND status = 'Finalizado'
              ORDER BY data_inicio DESC
              LIMIT $limite"
        );
        $st->execute([$idUsuario]);
        responder($st->fetchAll());

    /* Detalhe de um treino já feito (tela Evolução): exercícios como foram
       registrados naquela sessão — e não como está o treino hoje. */
    case 'GET:detalhe':
        $id = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT);
        $sessao = $id ? buscarSessaoDoUsuario($idUsuario, $id) : null;
        if (!$sessao) falhar('Treino não encontrado.', 404);

        $st = $pdo->prepare(
            'SELECT rc.id_registro_carga, rc.id_exercicio, e.nome, e.url_thumb, g.nome AS grupo,
                    rc.carga_utilizada, rc.repeticoes_feitas, rc.series_feitas, rc.alerta_sobrecarga,
                    rc.carga_utilizada * rc.repeticoes_feitas * rc.series_feitas AS volume,
                    gc.resultado AS kcal
               FROM registro_carga rc
               JOIN exercicio e      ON e.id_exercicio = rc.id_exercicio
               JOIN grupo_muscular g ON g.id_grupo_muscular = e.id_grupo_muscular
               LEFT JOIN gasto_caloricos gc ON gc.id_sessao = rc.id_sessao AND gc.id_exercicio = rc.id_exercicio
               LEFT JOIN item_treino it ON it.id_treino = ? AND it.id_exercicio = rc.id_exercicio
              WHERE rc.id_sessao = ?
              ORDER BY COALESCE(it.ordem_execucao, 999), rc.data_registro'
        );
        $st->execute([$sessao['id_treino'], $id]);
        $exercicios = $st->fetchAll();

        /* Desconfortos ligados aos registros desta sessão */
        $st = $pdo->prepare(
            'SELECT rl.id_registro_carga, rl.id_exercicio, rl.local_lesao, rl.tipo_desconforto, rl.intensidade_dor
               FROM registro_lesao rl
              WHERE rl.id_usuario = ?
                AND (rl.id_registro_carga IN (SELECT id_registro_carga FROM registro_carga WHERE id_sessao = ?)
                     OR (rl.id_registro_carga IS NULL AND rl.data_registro BETWEEN ? AND ?))'
        );
        $st->execute([$idUsuario, $id, $sessao['data_inicio'], $sessao['data_fim'] ?? agora()]);
        $dores = $st->fetchAll();
        foreach ($exercicios as &$ex) {
            $ex['desconfortos'] = array_values(array_filter($dores, fn ($d) =>
                (int) $d['id_registro_carga'] === (int) $ex['id_registro_carga']
                || ($d['id_registro_carga'] === null && (int) $d['id_exercicio'] === (int) $ex['id_exercicio'])));
        }
        unset($ex);

        $sessao['exercicios'] = $exercicios;
        responder($sessao);

    /* Remove um treino já feito (tela Evolução). Os registros de carga e o
       gasto calórico saem junto (ON DELETE CASCADE); os desconfortos ficam,
       só perdem o vínculo com o registro. O histórico da semana é refeito. */
    case 'DELETE:':
        $id = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT);
        $sessao = $id ? buscarSessaoDoUsuario($idUsuario, $id) : null;
        if (!$sessao) falhar('Treino não encontrado.', 404);
        if ($sessao['status'] !== 'Finalizado') falhar('Finalize o treino antes de removê-lo.', 409);

        $pdo->beginTransaction();
        try {
            $pdo->prepare('DELETE FROM sessao_treino WHERE id_sessao = ?')->execute([$id]);
            atualizarHistoricoSemana($idUsuario, inicioDaSemana($sessao['data_inicio']));
            $pdo->commit();
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
        responder(null, 'Treino removido do histórico.');

    /* Limpa todo o histórico: treinos finalizados, cargas registradas, gasto
       calórico e o resumo semanal. Treino em andamento e desconfortos ficam. */
    case 'DELETE:historico':
        $pdo->beginTransaction();
        try {
            $st = $pdo->prepare("DELETE FROM sessao_treino WHERE id_usuario = ? AND status = 'Finalizado'");
            $st->execute([$idUsuario]);
            $removidos = $st->rowCount();
            $pdo->prepare(
                "DELETE FROM registro_carga
                  WHERE id_usuario = ?
                    AND (id_sessao IS NULL
                         OR id_sessao NOT IN (SELECT id_sessao FROM sessao_treino WHERE status = 'Em andamento'))"
            )->execute([$idUsuario]);
            $pdo->prepare('DELETE FROM gasto_caloricos WHERE id_usuario = ? AND id_sessao IS NULL')->execute([$idUsuario]);
            $pdo->prepare('DELETE FROM historico_evolucao WHERE id_usuario = ?')->execute([$idUsuario]);
            $pdo->commit();
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
        responder(['removidos' => $removidos], 'Histórico de treinos apagado.');

    case 'POST:iniciar':
        $d = entrada();
        $idTreino = inteiro($d, 'id_treino', 1, PHP_INT_MAX);
        $treino = buscarTreino($idUsuario, $idTreino);
        if (!$treino) falhar('Treino não encontrado.', 404);
        if (!$treino['itens']) falhar('Adicione exercícios ao treino antes de iniciar.', 422);

        /* Sessão em andamento: se for deste treino, retoma; se for de outro,
           fecha a anterior antes de abrir a nova. */
        $st = $pdo->prepare("SELECT * FROM sessao_treino WHERE id_usuario = ? AND status = 'Em andamento'");
        $st->execute([$idUsuario]);
        foreach ($st->fetchAll() as $aberta) {
            if ((int) $aberta['id_treino'] === $idTreino) {
                responder(['id_sessao' => (int) $aberta['id_sessao'], 'retomada' => true], 'Treino retomado');
            }
            finalizarSessao($idUsuario, $aberta);
        }

        $pdo->prepare(
            'INSERT INTO sessao_treino (nome_treino, data_inicio, id_usuario, id_treino) VALUES (?, ?, ?, ?)'
        )->execute([$treino['nome'], agora(), $idUsuario, $idTreino]);

        responder(['id_sessao' => (int) $pdo->lastInsertId(), 'retomada' => false], 'Treino iniciado', 201);

    case 'POST:finalizar':
        $d = entrada();
        $id = inteiro($d, 'id_sessao', 1, PHP_INT_MAX);
        $sessao = buscarSessaoDoUsuario($idUsuario, $id);
        if (!$sessao) falhar('Sessão não encontrada.', 404);
        if ($sessao['status'] !== 'Em andamento') falhar('Este treino já foi finalizado.', 409);

        $resumo = finalizarSessao($idUsuario, $sessao);
        responder(
            $resumo,
            $resumo['descartada'] ? 'Treino encerrado sem cargas registradas.' : 'Treino finalizado. Bom trabalho!'
        );

    default:
        falhar('Ação desconhecida.', 404);
}
