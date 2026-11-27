/* =============================================================================
   CORPUS — Núcleo do front-end
   Carregado por todas as telas antes do script da página. Reúne:
     • cliente da API (fetch com tratamento de erro)
     • controle de sessão (redireciona para o login quando expira)
     • casca do site: barra superior, gaveta mobile e rodapé
     • utilidades: ícones, toast, modais, formatação, vídeo
     • RF 7: cálculo de gasto calórico
   ============================================================================= */

const Corpus = (() => {
  'use strict';

  const API = 'api/';

  /* ---------------------------------------------------------------------------
     API
     O fetch só rejeita a Promise quando a requisição nem chega ao servidor;
     um 404 ou 500 conta como "sucesso". Por isso o status é checado aqui e
     toda chamada devolve o mesmo formato:
         { ok: true,  dados, mensagem }
         { ok: false, status, erro, ...extras }
     ------------------------------------------------------------------------ */
  async function requisitar(caminho, metodo = 'GET', corpo) {
    const opcoes = { method: metodo, credentials: 'same-origin', headers: { Accept: 'application/json' } };
    if (corpo !== undefined) {
      opcoes.headers['Content-Type'] = 'application/json';
      opcoes.body = JSON.stringify(corpo);
    }

    /* Aberta como arquivo (duplo clique no .html), a página não alcança o PHP */
    if (location.protocol === 'file:') {
      return { ok: false, status: 0, erro: 'Abra o sistema pelo endereço http://localhost/Corpus/ (com o Apache ligado), e não pelo arquivo .html direto.' };
    }

    let resposta;
    try {
      resposta = await fetch(API + caminho, opcoes);
    } catch (e) {
      return { ok: false, status: 0, erro: 'Sem conexão com o servidor. Verifique se o Apache está rodando no XAMPP.' };
    }

    let json = null;
    try { json = await resposta.json(); } catch (e) { /* resposta sem JSON */ }

    if (resposta.status === 401 && !location.pathname.match(/(login|cadastro)\.html$/)) {
      irParaLogin();
      return { ok: false, status: 401, erro: json?.erro || 'Sessão expirada.' };
    }

    if (!resposta.ok || !json || json.ok === false) {
      return { ...(json || {}), ok: false, status: resposta.status, erro: json?.erro || `Erro ${resposta.status} no servidor.` };
    }
    return { ok: true, status: resposta.status, dados: json.dados, mensagem: json.mensagem };
  }

  const api = {
    get:  (c)    => requisitar(c),
    post: (c, d) => requisitar(c, 'POST', d ?? {}),
    put:  (c, d) => requisitar(c, 'PUT', d ?? {}),
    del:  (c)    => requisitar(c, 'DELETE'),
  };

  /* ---------------------------------------------------------------------------
     Sessão
     ------------------------------------------------------------------------ */
  function irParaLogin() {
    location.replace('login.html');
  }

  /* Confirma no servidor que há usuário logado; senão, vai para o login.
     Também preenche o nome do usuário na barra superior. */
  async function exigirLogin() {
    const r = await api.get('auth.php?acao=sessao');
    if (!r.ok) { irParaLogin(); throw new Error('não autenticado'); }
    preencherUsuario(r.dados);
    mostrarTreinoAtivo(r.dados.sessao_ativa);
    return r.dados;
  }

  /* Faixa "Treino em andamento" abaixo da barra superior, em todas as telas
     menos a do próprio treino, com o tempo decorrido e o atalho para voltar. */
  function mostrarTreinoAtivo(s) {
    const topo = document.querySelector('.topo');
    if (!s || !topo || /acompanhamento\.html$/.test(location.pathname)) return;
    const inicio = data(s.data_inicio);
    const faixa = document.createElement('div');
    faixa.className = 'faixa-treino';
    faixa.innerHTML = `
      <div class="wrap">
        <a href="acompanhamento.html?sessao=${s.id_sessao}">
          <span class="pulso" aria-hidden="true"></span>
          <span class="ft-texto"><b>Treino em andamento</b><span class="ft-nome"> · ${esc(s.nome_treino)}</span> · <span data-tempo></span></span>
          <span class="ft-acao">Voltar<span class="ft-nome"> ao treino</span> ${icone.chevron}</span>
        </a>
      </div>`;
    topo.appendChild(faixa);
    document.documentElement.classList.add('treino-ativo');

    const tempo = faixa.querySelector('[data-tempo]');
    const atualizar = () => { tempo.textContent = `${Math.max(0, Math.floor((Date.now() - inicio) / 60000))} min`; };
    atualizar();
    setInterval(atualizar, 30000);
  }

  async function sair() {
    await api.post('auth.php?acao=logout');
    armazenamento.remover('treino_atual');
    irParaLogin();
  }

  /* localStorage pode falhar (janela anônima, dados bloqueados): nunca quebra a tela. */
  const armazenamento = {
    ler(chave) { try { return localStorage.getItem('corpus_' + chave); } catch (e) { return null; } },
    gravar(chave, valor) { try { localStorage.setItem('corpus_' + chave, valor); } catch (e) { /* ignora */ } },
    remover(chave) { try { localStorage.removeItem('corpus_' + chave); } catch (e) { /* ignora */ } },
  };

  /* Treino escolhido pelo usuário (usado no Início, Biblioteca e Meu Treino). */
  const treinoAtual = {
    get() { return Number(armazenamento.ler('treino_atual')) || null; },
    set(id) { id ? armazenamento.gravar('treino_atual', String(id)) : armazenamento.remover('treino_atual'); },
  };

  /* ---------------------------------------------------------------------------
     Ícones (SVG em linha, herdam a cor do texto)
     ------------------------------------------------------------------------ */
  const svg = (d, extra = '') =>
    `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;

  const icone = {
    usuario:    svg('<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a7 7 0 0 1 14 0v1"/>'),
    busca:      svg('<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>'),
    lixeira:    svg('<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>'),
    baixar:     svg('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>'),
    mais:       svg('<path d="M12 5v14M5 12h14"/>', 'stroke-width="2.5"'),
    play:       '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
    chevron:    svg('<path d="m9 18 6-6-6-6"/>'),
    cima:       svg('<path d="m18 15-6-6-6 6"/>', 'stroke-width="2.4"'),
    baixo:      svg('<path d="m6 9 6 6 6-6"/>', 'stroke-width="2.4"'),
    seta:       svg('<path d="M5 12h14M12 5l7 7-7 7"/>'),
    voltar:     svg('<path d="M19 12H5M12 19l-7-7 7-7"/>'),
    fechar:     svg('<path d="M18 6 6 18M6 6l12 12"/>'),
    menu:       svg('<path d="M3 6h18M3 12h18M3 18h18"/>'),
    check:      svg('<path d="M20 6 9 17l-5-5"/>', 'stroke-width="2.6"'),
    salvar:     svg('<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>'),
    email:      svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'),
    cadeado:    svg('<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
    nivel:      svg('<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>'),
    relogio:    svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    peso:       svg('<path d="M6 5v14M18 5v14M3 9v6M21 9v6M6 12h12"/>'),
    calendario: svg('<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>'),
    fogo:       svg('<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>'),
    alerta:     svg('<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4M12 17h.01"/>'),
    dica:       svg('<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6M10 22h4"/>'),
    lista:      svg('<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'),
    grafico:    svg('<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>'),
    livro:      svg('<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>'),
    pulso:      svg('<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>'),
    ajuda:      svg('<circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>'),
    sair:       svg('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>'),
    bandeira:   svg('<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7"/>'),
    filtro:     svg('<path d="M4 6h16M7 12h10M10 18h4"/>', 'stroke-width="2.4"'),
    escudo:     svg('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>'),
  };

  /* ---------------------------------------------------------------------------
     Casca do site: barra superior, gaveta (celular) e rodapé
     ------------------------------------------------------------------------ */
  const NAV = [
    { href: 'index.html',      rotulo: 'Início' },
    { href: 'biblioteca.html', rotulo: 'Biblioteca' },
    { href: 'meu-treino.html', rotulo: 'Meu Treino' },
    { href: 'evolucao.html',   rotulo: 'Evolução' },
  ];

  const LOGO = `<a class="logo" href="index.html" aria-label="Corpus — início">
      <span class="logo-marca">CO<i>RPUS</i></span>
    </a>`;

  function montarCasca({ ativa } = {}) {
    const atual = (href) => (href === ativa ? ' aria-current="page"' : '');

    const topo = document.createElement('header');
    topo.className = 'topo';
    topo.innerHTML = `
      <div class="wrap">
        ${LOGO}
        <nav class="menu" aria-label="Navegação principal">
          ${NAV.map((n) => `<a href="${n.href}"${atual(n.href)}>${n.rotulo}</a>`).join('')}
        </nav>
        <div class="topo-acoes">
          <a class="chip-usuario" id="chipUsuario" href="perfil.html"${atual('perfil.html')} aria-label="Minha conta">
            <span class="av" aria-hidden="true">${icone.usuario}</span><span class="nome">Minha conta</span>
          </a>
          <button class="btn-icone burger" id="burger" type="button" aria-expanded="false" aria-controls="gaveta" aria-label="Abrir menu">${icone.menu}</button>
        </div>
      </div>`;

    const gaveta = document.createElement('nav');
    gaveta.className = 'gaveta';
    gaveta.id = 'gaveta';
    gaveta.setAttribute('aria-label', 'Menu');
    gaveta.innerHTML = `
      <div class="wrap">
        ${NAV.map((n) => `<a href="${n.href}"${atual(n.href)}>${n.rotulo}</a>`).join('')}
        <a href="perfil.html"${atual('perfil.html')}>Minha conta</a>
        <button type="button" data-sair>Sair da conta</button>
      </div>`;

    const rodape = document.createElement('footer');
    rodape.className = 'rodape';
    rodape.innerHTML = `
      <div class="wrap">
        <div class="aviso-rodape" role="note">
          <span class="ico-caixa" style="--cor:var(--alerta)">${icone.alerta}</span>
          <div>
            <h2>Aviso importante</h2>
            <p>O conteúdo do Corpus tem finalidade educativa e <b>não substitui a avaliação de um profissional de educação física ou de saúde</b>. Em caso de dor persistente, interrompa o exercício e procure orientação.</p>
          </div>
        </div>
        <div class="rodape-fim">
          <div style="display: flex; flex-direction: column; align-items: center; gap: 10px; width: 100%;">
             <span class="logo-marca">CO<i>RPUS</i></span>
             <span>© 2026 Corpus — Treine certo, evolua sempre.</span>
          </div>       
        </div>
      </div>`;

    document.body.prepend(gaveta);
    document.body.prepend(topo);
    document.body.appendChild(rodape);

    const burger = topo.querySelector('#burger');
    burger.addEventListener('click', () => {
      const aberta = gaveta.classList.toggle('aberta');
      burger.setAttribute('aria-expanded', String(aberta));
      burger.innerHTML = aberta ? icone.fechar : icone.menu;
    });
    gaveta.querySelector('[data-sair]').addEventListener('click', sair);

    return topo;
  }

  function preencherUsuario(u) {
    const chip = document.getElementById('chipUsuario');
    if (!chip || !u) return;
    chip.querySelector('.av').textContent = iniciais(u.nome_usuario);
    chip.querySelector('.nome').textContent = u.nome_usuario.split(' ')[0];
  }

  /* ---------------------------------------------------------------------------
     Toast
     ------------------------------------------------------------------------ */
  let toastTimer = null;
  function toast(msg, tipo = 'ok') {
    let el = document.getElementById('toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.className = 'toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.toggle('erro', tipo === 'erro');
    el.classList.add('mostrar');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('mostrar'), 3000);
  }

  /* ---------------------------------------------------------------------------
     Modais
     abrirModal(html) devolve { el, fechar }. Fecha com Esc ou clique no fundo.
     ------------------------------------------------------------------------ */
  const pilhaModais = [];
  function abrirModal(html, classe = '') {
    const fundo = document.createElement('div');
    fundo.className = 'modal-fundo';
    fundo.innerHTML = `<div class="modal ${classe}" role="dialog" aria-modal="true">${html}</div>`;
    document.body.appendChild(fundo);
    const anterior = document.activeElement;

    /* Com um modal sobre outro (ex.: confirmação dentro do detalhe), o Esc
       fecha só o de cima */
    pilhaModais.push(fundo);
    const aoTeclar = (e) => { if (e.key === 'Escape' && pilhaModais.at(-1) === fundo) fechar(); };
    function fechar() {
      const i = pilhaModais.indexOf(fundo);
      if (i < 0) return;   // já fechado
      document.removeEventListener('keydown', aoTeclar);
      pilhaModais.splice(i, 1);
      fundo.remove();
      anterior?.focus?.();
      fundo.dispatchEvent(new Event('fechado'));
    }
    document.addEventListener('keydown', aoTeclar);
    fundo.addEventListener('click', (e) => { if (e.target === fundo) fechar(); });

    const modal = fundo.firstElementChild;
    setTimeout(() => (modal.querySelector('[autofocus], input, select, button') || modal).focus(), 30);
    return { el: modal, fundo, fechar };
  }

  /* Confirmação simples. Resolve true (confirmou) ou false. */
  function confirmar({ titulo, texto, ok = 'Confirmar', cancelar = 'Cancelar', classe = '', perigo = false }) {
    return new Promise((resolve) => {
      let resposta = false;
      const m = abrirModal(`
        <h2>${titulo}</h2>
        <p>${texto}</p>
        <div class="acoes">
          <button class="btn btn-fantasma" data-r="nao">${esc(cancelar)}</button>
          <button class="btn ${perigo ? 'btn-perigo' : 'btn-primario'}" data-r="sim">${esc(ok)}</button>
        </div>`, classe);
      m.el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-r]');
        if (!b) return;
        resposta = b.dataset.r === 'sim';
        m.fechar();
      });
      m.fundo.addEventListener('fechado', () => resolve(resposta));
    });
  }

  /* ---------------------------------------------------------------------------
     Formatação
     ------------------------------------------------------------------------ */
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const num = (v, casas = 0) =>
    Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: casas });

  /* 2200 → "2,2k" */
  const compacto = (v) => (v >= 1000 ? num(v / 1000, 1) + 'k' : num(v));

  /* Comparação com a semana passada em linguagem simples (telas Início e
     Evolução). A semana atual ainda está em andamento, então ficar abaixo
     não aparece como queda: só informa quanto foi a semana passada. */
  function comparaSemana(atual, anterior, fmt) {
    const dif = Math.round((atual - anterior) * 10) / 10;
    if (dif > 0) return `<span class="delta sobe">${icone.cima}<span>${fmt(dif)} a mais que na semana passada</span></span>`;
    if (dif === 0 && atual > 0) return '<span class="delta igual">Igual à semana passada</span>';
    return `<span class="delta igual">Semana passada: ${fmt(anterior)}</span>`;
  }

  /* Força estimada (1RM): a carga máxima que a pessoa levantaria uma vez,
     pela fórmula de Epley, carga × (1 + reps ÷ 30). Com 1 repetição a
     própria carga já é o máximo. Acima de 12 repetições a estimativa perde
     precisão (LeSuer et al., 1997). */
  const REPS_PRECISAS = 12;
  /* Máximo de repetições por série, na meta e nas reps feitas (LIMITE_REPS da API) */
  const REPS_MAX = 25;
  function forcaEstimada(carga, reps) {
    carga = Number(carga); reps = Number(reps);
    if (!(reps > 0)) return null;
    return reps === 1 ? carga : carga * (1 + reps / 30);
  }

  const nivelClasse = (nivel) =>
    String(nivel || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  const iniciais = (nome) => String(nome || '?').trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase();

  /* "2026-10-15 08:30:00" → Date (formato do MySQL, hora local) */
  const data = (s) => new Date(String(s).replace(' ', 'T'));

  function dataRelativa(s) {
    const d = data(s);
    const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    const dia = new Date(d); dia.setHours(0, 0, 0, 0);
    const diff = Math.round((hoje - dia) / 86400000);
    const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    if (diff === 0) return `Hoje, ${hora}`;
    if (diff === 1) return `Ontem, ${hora}`;
    if (diff < 7) return `Há ${diff} dias`;
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
  }

  /* ---------------------------------------------------------------------------
     RF 7 — Cálculo de gasto calórico
     Fórmula baseada no MET (equivalente metabólico) de cada exercício:
         tempo (min) = séries × (repetições × 3 s + descanso) / 60
         kcal        = MET × peso (kg) × tempo (h)
     A API usa exatamente a mesma conta ao salvar (api/_funcoes.php).
     ------------------------------------------------------------------------ */
  const PESO_PADRAO = 70;
  const SEG_POR_REP = 3;

  /* RF 10, camada 3: séries semanais recomendadas por grupo muscular.
     Mesmos valores de FAIXAS_SERIES_SEMANAIS em api/_funcoes.php. */
  const FAIXAS_SERIES = { 'Iniciante': [8, 12], 'Intermediário': [10, 16], 'Avançado': [12, 20] };
  const faixaSeries = (nivel) => FAIXAS_SERIES[nivel] || FAIXAS_SERIES.Iniciante;

  function calorias({ met = 5, peso, series, reps, descanso = 90 }) {
    const kg = Number(peso) > 0 ? Number(peso) : PESO_PADRAO;
    const tempoMin = (series * (reps * SEG_POR_REP + descanso)) / 60;
    return { tempoMin, kcal: Number(met) * kg * (tempoMin / 60) };
  }

  /* ---------------------------------------------------------------------------
     Vídeo de execução (RF 5)
     url_video pode ser um arquivo local (.mp4) ou um link do YouTube.
     ------------------------------------------------------------------------ */
  function youtubeId(url) {
    const m = String(url || '').match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/);
    return m ? m[1] : null;
  }

  /* Troca a capa pelo player só quando o usuário pede (RNF 02: poupa dados). */
  function tocarVideo(container, ex) {
    const id = youtubeId(ex.url_video);
    let el;
    if (id) {
      el = document.createElement('iframe');
      el.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;
      el.title = `Vídeo de execução — ${ex.nome}`;
      el.allow = 'autoplay; encrypted-media; picture-in-picture';
      el.allowFullscreen = true;
    } else {
      el = document.createElement('video');
      el.src = ex.url_video;
      if (ex.url_thumb) el.poster = ex.url_thumb;
      el.controls = true;
      el.autoplay = true;
      el.playsInline = true;
      el.loop = true;
      el.muted = true;
      el.addEventListener('error', () => {
        container.innerHTML = '<div class="player-erro">Erro ao carregar o vídeo de execução.</div>';  // Msg5
      });
    }
    container.innerHTML = '';
    container.appendChild(el);
  }

  function miniatura(ex) {
    return ex.url_thumb
      ? `<span class="mini"><img src="${esc(ex.url_thumb)}" alt="" loading="lazy"></span>`
      : `<span class="mini" aria-hidden="true">${icone.peso}</span>`;
  }

  return {
    api, exigirLogin, sair, armazenamento, treinoAtual,
    icone, montarCasca, toast, abrirModal, confirmar,
    esc, num, compacto, comparaSemana, forcaEstimada, REPS_PRECISAS, REPS_MAX, nivelClasse, iniciais, data, dataRelativa,
    calorias, faixaSeries, youtubeId, tocarVideo, miniatura,
  };
})();
