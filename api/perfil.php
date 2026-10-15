<?php
/* =============================================================================
   Perfil do usuário

   GET  perfil.php            → dados do usuário logado
   PUT  perfil.php            { nome_usuario, nivel_experiencia, peso_kg, altura_cm }
   PUT  perfil.php?acao=peso  { peso_kg }   (atalho usado na tela Meu Treino)
   ============================================================================= */

require __DIR__ . '/_bootstrap.php';

$idUsuario = exigirLogin();

function dadosPerfil(int $id): array
{
    $st = db()->prepare(
        'SELECT id_usuario, nome_usuario, email, nivel_experiencia, peso_kg, altura_cm, data_cadastro
           FROM usuario WHERE id_usuario = ?'
    );
    $st->execute([$id]);
    $u = $st->fetch();
    $u['peso_kg'] = $u['peso_kg'] !== null ? (float) $u['peso_kg'] : null;
    return $u;
}

switch (metodo()) {

    case 'GET':
        responder(dadosPerfil($idUsuario));

    case 'PUT':
        $d = entrada();

        if (acao() === 'peso') {
            $peso = decimal($d, 'peso_kg', 20, 400);
            db()->prepare('UPDATE usuario SET peso_kg = ? WHERE id_usuario = ?')->execute([$peso, $idUsuario]);
            responder(dadosPerfil($idUsuario), 'Peso atualizado');
        }

        $nome   = texto($d, 'nome_usuario', 50);
        $nivel  = $d['nivel_experiencia'] ?? '';
        $peso   = decimal($d, 'peso_kg', 20, 400, false);
        $altura = inteiro($d, 'altura_cm', 80, 260, false);

        if (mb_strlen($nome) < 2) falhar('Informe um nome com pelo menos 2 letras.', 422);
        if (!in_array($nivel, NIVEIS, true)) falhar('Selecione um nível de experiência válido.', 422);

        db()->prepare(
            'UPDATE usuario SET nome_usuario = ?, nivel_experiencia = ?, peso_kg = ?, altura_cm = ?
              WHERE id_usuario = ?'
        )->execute([$nome, $nivel, $peso, $altura, $idUsuario]);

        responder(dadosPerfil($idUsuario), 'Dados atualizados com sucesso');

    default:
        exigirMetodo('GET', 'PUT');
}
