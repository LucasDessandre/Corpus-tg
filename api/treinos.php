<?php
/* =============================================================================
   Montagem de treino personalizado (RF 8)

   GET    treinos.php                   → treinos do usuário, com os itens
   GET    treinos.php?id=ID             → um treino
   POST   treinos.php                   { id_treino?, nome, itens: [{ id_exercicio,
                                          numero_series, numero_repeticoes, tempo_descanso_seg? }] }
                                          cria ou substitui o treino inteiro
   POST   treinos.php?acao=adicionar    { id_treino?, id_exercicio }
                                          botão "Adicionar ao meu treino" da biblioteca
   DELETE treinos.php?id=ID
   ============================================================================= */

require __DIR__ . '/_bootstrap.php';

$idUsuario = exigirLogin();
$pdo = db();

function idDaQuery(): int
{
    $id = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT);
    if (!$id) falhar('Treino inválido.', 422);
    return $id;
}

function exercicioExiste(int $id): bool
{
    $st = db()->prepare('SELECT 1 FROM exercicio WHERE id_exercicio = ?');
    $st->execute([$id]);
    return (bool) $st->fetchColumn();
}

switch (metodo()) {

    case 'GET':
        if (isset($_GET['id'])) {
            $treino = buscarTreino($idUsuario, idDaQuery());
            if (!$treino) falhar('Treino não encontrado.', 404);
            responder($treino);
        }
        $st = $pdo->prepare('SELECT id_treino FROM treino WHERE id_usuario = ? ORDER BY data_criacao, id_treino');
        $st->execute([$idUsuario]);
        $treinos = array_map(fn ($id) => buscarTreino($idUsuario, (int) $id), $st->fetchAll(PDO::FETCH_COLUMN));
        responder($treinos);

    case 'POST':
        $d = entrada();

        /* ---- Adicionar um exercício a partir da biblioteca ---- */
        if (acao() === 'adicionar') {
            $idExercicio = inteiro($d, 'id_exercicio', 1, PHP_INT_MAX);
            if (!exercicioExiste($idExercicio)) falhar('Exercício não encontrado.', 404);

            $idTreino = inteiro($d, 'id_treino', 1, PHP_INT_MAX, false);
            if ($idTreino && !buscarTreino($idUsuario, $idTreino)) falhar('Treino não encontrado.', 404);

            $pdo->beginTransaction();
            try {
                /* Sem treino informado: usa o mais recente ou cria o primeiro. */
                if (!$idTreino) {
                    $st = $pdo->prepare('SELECT id_treino FROM treino WHERE id_usuario = ? ORDER BY data_criacao DESC, id_treino DESC LIMIT 1');
                    $st->execute([$idUsuario]);
                    $idTreino = (int) $st->fetchColumn();
                    if (!$idTreino) {
                        $pdo->prepare('INSERT INTO treino (nome, data_criacao, id_usuario) VALUES (?, ?, ?)')
                            ->execute(['Meu Treino', agora(), $idUsuario]);
                        $idTreino = (int) $pdo->lastInsertId();
                    }
                }

                $st = $pdo->prepare('SELECT 1 FROM item_treino WHERE id_treino = ? AND id_exercicio = ?');
                $st->execute([$idTreino, $idExercicio]);
                if ($st->fetchColumn()) {
                    $pdo->rollBack();
                    falhar('Este exercício já está no seu treino.', 409);
                }

                $st = $pdo->prepare('SELECT COALESCE(MAX(ordem_execucao), 0) + 1 FROM item_treino WHERE id_treino = ?');
                $st->execute([$idTreino]);
                $ordem = (int) $st->fetchColumn();

                $pdo->prepare(
                    'INSERT INTO item_treino (ordem_execucao, numero_series, numero_repeticoes, id_treino, id_exercicio)
                     VALUES (?, 3, 12, ?, ?)'
                )->execute([$ordem, $idTreino, $idExercicio]);
                $pdo->commit();
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) $pdo->rollBack();
                throw $e;
            }

            responder(buscarTreino($idUsuario, $idTreino), 'Exercício adicionado ao treino', 201);
        }

        /* ---- Salvar o treino inteiro (tela Meu Treino) ---- */
        $nome  = texto($d, 'nome', 100, false) ?? 'Meu Treino';
        $itens = $d['itens'] ?? [];
        if (!is_array($itens)) falhar('Lista de exercícios inválida.', 422);
        if (count($itens) > 30) falhar('Um treino pode ter no máximo 30 exercícios.', 422);

        $validos = [];
        $vistos  = [];
        foreach ($itens as $item) {
            if (!is_array($item)) falhar('Item de treino inválido.', 422);
            $idEx = inteiro($item, 'id_exercicio', 1, PHP_INT_MAX);
            if (isset($vistos[$idEx])) continue;   // ignora exercício repetido
            if (!exercicioExiste($idEx)) falhar('Exercício não encontrado.', 404);
            $vistos[$idEx] = true;
            $validos[] = [
                'id_exercicio' => $idEx,
                'series'       => inteiro($item, 'numero_series', 1, 20),
                'reps'         => inteiro($item, 'numero_repeticoes', 1, LIMITE_REPS),
                'descanso'     => inteiro($item, 'tempo_descanso_seg', 0, 600, false) ?? 90,
            ];
        }

        $idTreino = inteiro($d, 'id_treino', 1, PHP_INT_MAX, false);
        if ($idTreino && !buscarTreino($idUsuario, $idTreino)) falhar('Treino não encontrado.', 404);

        $pdo->beginTransaction();
        try {
            if ($idTreino) {
                $pdo->prepare('UPDATE treino SET nome = ? WHERE id_treino = ?')->execute([$nome, $idTreino]);
                $pdo->prepare('DELETE FROM item_treino WHERE id_treino = ?')->execute([$idTreino]);
            } else {
                $pdo->prepare('INSERT INTO treino (nome, data_criacao, id_usuario) VALUES (?, ?, ?)')
                    ->execute([$nome, agora(), $idUsuario]);
                $idTreino = (int) $pdo->lastInsertId();
            }

            $ins = $pdo->prepare(
                'INSERT INTO item_treino
                     (ordem_execucao, numero_series, numero_repeticoes, tempo_descanso_seg, id_treino, id_exercicio)
                 VALUES (?, ?, ?, ?, ?, ?)'
            );
            foreach ($validos as $i => $v) {
                $ins->execute([$i + 1, $v['series'], $v['reps'], $v['descanso'], $idTreino, $v['id_exercicio']]);
            }
            $pdo->commit();
        } catch (Throwable $e) {
            $pdo->rollBack();
            error_log('[Corpus] ' . $e);
            falhar('Erro ao salvar o planejamento no banco de dados.', 500);                 // Msg8
        }

        responder(buscarTreino($idUsuario, $idTreino), 'Rotina de treino salva com sucesso'); // Msg8

    case 'DELETE':
        $id = idDaQuery();
        $st = $pdo->prepare('DELETE FROM treino WHERE id_treino = ? AND id_usuario = ?');
        $st->execute([$id, $idUsuario]);
        if (!$st->rowCount()) falhar('Treino não encontrado.', 404);
        responder(null, 'Treino excluído');

    default:
        exigirMetodo('GET', 'POST', 'DELETE');
}
