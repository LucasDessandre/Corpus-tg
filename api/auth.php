<?php
/* =============================================================================
   Autenticação (RF 1 e RF 2)

   POST auth.php?acao=cadastro   { nome_usuario, email, senha, nivel_experiencia }
   POST auth.php?acao=login      { email, senha }
   POST auth.php?acao=logout
   GET  auth.php?acao=sessao     → usuário logado ou 401
   ============================================================================= */

require __DIR__ . '/_bootstrap.php';

switch (acao()) {

    case 'cadastro':
        exigirMetodo('POST');
        $d = entrada();

        $nome  = texto($d, 'nome_usuario', 50);
        $email = mb_strtolower(texto($d, 'email', 100));
        $senha = (string) ($d['senha'] ?? '');
        $nivel = $d['nivel_experiencia'] ?? 'Iniciante';

        if (mb_strlen($nome) < 2) falhar('Informe um nome com pelo menos 2 letras.', 422);
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) falhar('Informe um e-mail válido.', 422);
        if (strlen($senha) < 8 || !preg_match('/[A-Za-z]/', $senha) || !preg_match('/\d/', $senha)) {
            falhar('A senha precisa ter pelo menos 8 caracteres, com letras e números.', 422);
        }
        if (strlen($senha) > 72) falhar('A senha pode ter no máximo 72 caracteres.', 422);
        if (!in_array($nivel, NIVEIS, true)) falhar('Selecione um nível de experiência válido.', 422);

        $st = db()->prepare('SELECT 1 FROM usuario WHERE email = ?');
        $st->execute([$email]);
        if ($st->fetchColumn()) falhar('E-mail já cadastrado no sistema.', 409);   // Msg1

        try {
            db()->prepare(
                'INSERT INTO usuario (nome_usuario, email, senha, nivel_experiencia, data_cadastro)
                 VALUES (?, ?, ?, ?, ?)'
            )->execute([$nome, $email, password_hash($senha, PASSWORD_DEFAULT), $nivel, agora()]);
        } catch (PDOException $e) {
            /* Dois cadastros simultâneos com o mesmo e-mail: a UNIQUE barra o segundo. */
            if ($e->getCode() === '23000') falhar('E-mail já cadastrado no sistema.', 409);
            throw $e;
        }

        responder(null, 'Usuário cadastrado com sucesso', 201);                  // Msg1

    case 'login':
        exigirMetodo('POST');
        $d = entrada();
        $email = mb_strtolower(trim((string) ($d['email'] ?? '')));
        $senha = (string) ($d['senha'] ?? '');

        if ($email === '' || $senha === '') falhar('Informe e-mail e senha.', 422);

        $st = db()->prepare('SELECT id_usuario, senha FROM usuario WHERE email = ?');
        $st->execute([$email]);
        $u = $st->fetch();

        if (!$u || !password_verify($senha, $u['senha'])) {
            falhar('E-mail ou senha incorretos.', 401);                           // Msg2
        }

        if (password_needs_rehash($u['senha'], PASSWORD_DEFAULT)) {
            db()->prepare('UPDATE usuario SET senha = ? WHERE id_usuario = ?')
                ->execute([password_hash($senha, PASSWORD_DEFAULT), $u['id_usuario']]);
        }

        session_regenerate_id(true);   // evita fixação de sessão
        $_SESSION['id_usuario'] = (int) $u['id_usuario'];

        responder(null, 'Login efetuado com sucesso');                             // Msg2

    case 'logout':
        exigirMetodo('POST');
        $_SESSION = [];
        $p = session_get_cookie_params();
        setcookie(session_name(), '', time() - 3600, $p['path'], $p['domain'], $p['secure'], $p['httponly']);
        session_destroy();
        responder(null, 'Até logo!');

    case 'sessao':
        exigirMetodo('GET');
        $id = exigirLogin();
        $st = db()->prepare(
            'SELECT id_usuario, nome_usuario, email, nivel_experiencia, peso_kg, altura_cm
               FROM usuario WHERE id_usuario = ?'
        );
        $st->execute([$id]);
        $u = $st->fetch();
        if (!$u) {
            $_SESSION = [];
            falhar('Sessão expirada. Faça login novamente.', 401);
        }
        /* Treino em andamento: todas as telas mostram uma faixa para voltar a ele */
        $st = db()->prepare(
            "SELECT id_sessao, nome_treino, data_inicio
               FROM sessao_treino WHERE id_usuario = ? AND status = 'Em andamento'
              ORDER BY data_inicio DESC LIMIT 1"
        );
        $st->execute([$id]);
        $u['sessao_ativa'] = $st->fetch() ?: null;
        responder($u);

    default:
        falhar('Ação desconhecida.', 404);
}
