<?php
/* =============================================================================
   Registro de desconfortos associados à carga (RF 9)

   POST lesoes.php   { local_lesao, tipo_desconforto, intensidade_dor (1-10),
                       observacoes?, id_exercicio?, carga_relacionada?, id_registro_carga? }
   GET  lesoes.php   → histórico de desconfortos do usuário
   ============================================================================= */

require __DIR__ . '/_bootstrap.php';

$idUsuario = exigirLogin();
$pdo = db();

switch (metodo()) {

    case 'GET':
        $st = $pdo->prepare(
            'SELECT rl.id_registro_lesao, rl.local_lesao, rl.tipo_desconforto, rl.intensidade_dor,
                    rl.observacoes, rl.carga_relacionada, rl.data_registro, e.nome AS exercicio
               FROM registro_lesao rl
               LEFT JOIN exercicio e ON e.id_exercicio = rl.id_exercicio
              WHERE rl.id_usuario = ?
              ORDER BY rl.data_registro DESC'
        );
        $st->execute([$idUsuario]);
        responder($st->fetchAll());

    case 'POST':
        $d = entrada();
        $local       = texto($d, 'local_lesao', 100);
        $tipo        = texto($d, 'tipo_desconforto', 100);
        $intensidade = inteiro($d, 'intensidade_dor', 1, 10);
        $obs         = texto($d, 'observacoes', 1000, false);
        $idEx        = inteiro($d, 'id_exercicio', 1, PHP_INT_MAX, false);
        $carga       = decimal($d, 'carga_relacionada', 0, 1000, false);
        $idRegistro  = inteiro($d, 'id_registro_carga', 1, PHP_INT_MAX, false);

        /* O registro de carga vinculado precisa ser do próprio usuário. */
        if ($idRegistro) {
            $st = $pdo->prepare('SELECT carga_utilizada FROM registro_carga WHERE id_registro_carga = ? AND id_usuario = ?');
            $st->execute([$idRegistro, $idUsuario]);
            $cargaRegistrada = $st->fetchColumn();
            if ($cargaRegistrada === false) falhar('Registro de carga não encontrado.', 404);
            $carga ??= (float) $cargaRegistrada;
        }

        try {
            $pdo->prepare(
                'INSERT INTO registro_lesao
                     (local_lesao, tipo_desconforto, intensidade_dor, observacoes, carga_relacionada,
                      data_registro, id_usuario, id_exercicio, id_registro_carga)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
            )->execute([$local, $tipo, $intensidade, $obs, $carga, agora(), $idUsuario, $idEx, $idRegistro]);
        } catch (PDOException $e) {
            error_log('[Corpus] ' . $e);
            falhar('Erro ao processar o relato de sintoma.', 500);                          // Msg9
        }

        responder(['id_registro_lesao' => (int) $pdo->lastInsertId()], 'Feedback de dor registrado com sucesso', 201); // Msg9

    default:
        exigirMetodo('GET', 'POST');
}
