<?php
/* =============================================================================
   Sessões de treino (tela Acompanhamento)

   GET  sessoes.php?id=ID               → sessão + exercícios do treino, com a
                                          última carga e o registro desta sessão
   GET  sessoes.php                     → últimas sessões finalizadas
   POST sessoes.php?acao=iniciar        { id_treino }
   POST sessoes.php?acao=finalizar      { id_sessao }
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
            $grupos = [];
            foreach ($itens as $item) {
                $g = (int) $item['id_grupo_muscular'];
                if (isset($grupos[$g])) continue;
                $outras = volumeSemanaGrupo($idUsuario, $g, $semana, $id);
                $grupos[$g] = [
                    'id_grupo_muscular' => $g,
                    'grupo'             => $item['grupo'],
                    'volume_base'       => round(baseVolumeGrupo($idUsuario, $g, $semana), 1),
                    'volume_outras'     => round($outras['vtt'], 1),
                    'series_outras'     => $outras['series'],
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
