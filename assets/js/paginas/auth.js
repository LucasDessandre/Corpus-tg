/* =============================================================================
   Login (RF 2) e Cadastro (RF 1) — o mesmo script atende as duas telas.
   ============================================================================= */

(() => {
  'use strict';

  const { api, icone, toast } = Corpus;
  const form = document.getElementById('form');
  const erro = document.getElementById('erro');
  const botao = document.getElementById('entrar');
  const ehCadastro = !!form.elements.nome_usuario;

  /* Ícones dentro dos campos */
  document.querySelectorAll('.entrada[data-icone]').forEach((el) => {
    el.insertAdjacentHTML('afterbegin', icone[el.dataset.icone]);
  });
  document.querySelectorAll('[data-beneficios] li').forEach((li) => {
    li.innerHTML = `${icone.check}<span>${li.innerHTML}</span>`;
  });

  /* Quem já está logado não precisa ver o login. Sem servidor (página
     aberta como arquivo ou Apache parado), já avisa antes do usuário digitar. */
  api.get('auth.php?acao=sessao').then((r) => {
    if (r.ok) location.replace('index.html');
    else if (r.status === 0) mostrarErro(r.erro);
  });

  /* Vindo do cadastro: avisa e preenche o e-mail */
  if (!ehCadastro) {
    const email = sessionStorage.getItem('corpus_email_cadastrado');
    if (email) {
      form.elements.email.value = email;
      sessionStorage.removeItem('corpus_email_cadastrado');
      toast('Usuário cadastrado com sucesso. Faça seu primeiro login!');
      form.elements.senha.focus();
    }
  }

  function mostrarErro(msg) {
    erro.textContent = msg;
    erro.hidden = !msg;
  }

  function validar(d) {
    if (ehCadastro && d.nome_usuario.trim().length < 2) return 'Informe um nome com pelo menos 2 letras.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim())) return 'Informe um e-mail válido.';
    if (!d.senha) return 'Informe sua senha.';
    if (ehCadastro) {
      if (d.senha.length < 8 || !/[A-Za-z]/.test(d.senha) || !/\d/.test(d.senha)) {
        return 'A senha precisa ter pelo menos 8 caracteres, com letras e números.';
      }
      if (!d.nivel_experiencia) return 'Selecione seu nível de experiência.';
    }
    return '';
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const dados = Object.fromEntries(new FormData(form));
    const problema = validar(dados);
    mostrarErro(problema);
    if (problema) return;

    botao.disabled = true;
    const r = ehCadastro
      ? await api.post('auth.php?acao=cadastro', dados)
      : await api.post('auth.php?acao=login', { email: dados.email, senha: dados.senha });
    botao.disabled = false;

    if (!r.ok) { mostrarErro(r.erro); return; }

    if (ehCadastro) {
      /* RF 1, pós-condição: vai para o login para a primeira autenticação */
      sessionStorage.setItem('corpus_email_cadastrado', dados.email.trim());
      location.href = 'login.html';
    } else {
      location.replace('index.html');
    }
  });
})();
