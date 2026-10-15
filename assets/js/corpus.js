/* =============================================================================
   CORPUS — Núcleo do front-end
   Carregado por todas as telas antes do script da página. Reúne:
     • cliente da API (fetch com tratamento de erro)
     • controle de sessão (redireciona para o login quando expira)
     • casca da tela (topo + navegação inferior)
     • utilidades: toast, modais, formatação, vídeo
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

    let resposta;
    try {
      resposta = await fetch(API + caminho, opcoes);
    } catch (e) {
      return { ok: false, status: 0, erro: 'Sem conexão com o servidor. Verifique se o Apache está rodando.' };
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

  /* Confirma no servidor que há usuário logado; senão, vai para o login. */
  async function exigirLogin() {
    const r = await api.get('auth.php?acao=sessao');
    if (!r.ok) { irParaLogin(); throw new Error('não autenticado'); }
    return r.dados;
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
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;

  const icone = {
    usuario:  svg('<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a7 7 0 0 1 14 0v1"/>'),
    sino:     svg('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>'),
    busca:    svg('<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>'),
    lixeira:  svg('<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>'),
    baixar:   svg('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>'),
    engrenagem: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>'),
    mais:     svg('<path d="M12 5v14M5 12h14"/>', 'stroke-width="2.6"'),
    play:     '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
    seta:     svg('<path d="m6 9 6 6 6-6"/>', 'stroke-width="2.4"'),
    chevron:  svg('<path d="m9 18 6-6-6-6"/>'),
    salvar:   svg('<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>'),
    email:    svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'),
    cadeado:  svg('<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
    nivel:    svg('<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>'),
    relogio:  svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    peso:     svg('<path d="M6 4v16M18 4v16M3 8v8M21 8v8M6 12h12"/>'),
    pulso:    svg('<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>'),
    ajuda:    svg('<circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>'),
    sair:     svg('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>'),
  };

  /* ---------------------------------------------------------------------------
     Casca: topo e navegação inferior
     ------------------------------------------------------------------------ */
  const NAV = [
    { href: 'index.html',      rotulo: 'Início',     ico: '🏠' },
    { href: 'biblioteca.html', rotulo: 'Biblioteca', ico: '📚' },
    { href: 'meu-treino.html', rotulo: 'Meu Treino', ico: '📅' },
    { href: 'evolucao.html',   rotulo: 'Evolução',   ico: '📊' },
    { href: 'perfil.html',     rotulo: 'Perfil',     ico: '👤' },
  ];

  const LOGO = `<a class="logo" href="index.html" aria-label="Corpus — início">
      <span class="logo-marca">CO<i>RPUS</i></span><span class="logo-beta">Beta</span>
    </a>`;

  /* `acoes`: HTML dos botões do canto direito do topo. */
  function montarCasca({ ativa, acoes = '', nav = true } = {}) {
    const topo = document.createElement('header');
    topo.className = 'topo';
    topo.innerHTML = `${LOGO}<div class="topo-acoes">${acoes}</div>`;
    const app = document.querySelector('.app');
    app.prepend(topo);

    if (nav) {
      const navEl = document.createElement('nav');
      navEl.className = 'nav-inferior';
      navEl.setAttribute('aria-label', 'Navegação principal');
      navEl.innerHTML = NAV.map((n) =>
        `<a href="${n.href}"${n.href === ativa ? ' aria-current="page"' : ''}>
           <span class="ico" aria-hidden="true">${n.ico}</span>${n.rotulo}
         </a>`).join('');
      document.body.appendChild(navEl);
    }
    return topo;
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
  function abrirModal(html, classe = '') {
    const fundo = document.createElement('div');
    fundo.className = 'modal-fundo';
    fundo.innerHTML = `<div class="modal ${classe}" role="dialog" aria-modal="true">${html}</div>`;
    document.body.appendChild(fundo);
    const anterior = document.activeElement;

    const aoTeclar = (e) => { if (e.key === 'Escape') fechar(); };
    function fechar() {
      document.removeEventListener('keydown', aoTeclar);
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
          <button class="btn btn-secundario" data-r="nao">${esc(cancelar)}</button>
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
      : '<span class="mini" aria-hidden="true">🏋️</span>';
  }

  return {
    api, exigirLogin, sair, armazenamento, treinoAtual,
    icone, montarCasca, toast, abrirModal, confirmar,
    esc, num, compacto, nivelClasse, iniciais, data, dataRelativa,
    calorias, youtubeId, tocarVideo, miniatura,
  };
})();
