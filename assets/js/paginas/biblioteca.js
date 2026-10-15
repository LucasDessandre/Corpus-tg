/* =============================================================================
   Biblioteca de exercícios
     RF 3  lista de exercícios com orientações
     RF 4  filtro por grupo muscular + contador (consulta ao banco, sem recarregar)
     RF 5  vídeo de execução carregado sob demanda
     RF 6  abas Execução, Alertas e Dicas
   ============================================================================= */

(async () => {
  'use strict';

  const { api, esc, icone, nivelClasse, miniatura, toast, treinoAtual } = Corpus;

  Corpus.montarCasca({
    ativa: 'biblioteca.html',
    acoes: `<button class="btn-icone" id="abrirBusca" aria-label="Buscar exercício" aria-expanded="false">${icone.busca}</button>
            <a class="btn-icone" href="perfil.html" aria-label="Meu perfil">${icone.usuario}</a>`,
  });

  await Corpus.exigirLogin();

  const el = {
    grupos:   document.getElementById('grupos'),
    lista:    document.getElementById('lista'),
    contador: document.getElementById('contador'),
    ordenar:  document.getElementById('ordenar'),
    busca:    document.getElementById('busca'),
    q:        document.getElementById('q'),
    abrirBusca: document.getElementById('abrirBusca'),
  };

  const ORDENS = [
    { id: 'nome',  rotulo: 'Nome' },
    { id: 'nivel', rotulo: 'Nível' },
    { id: 'grupo', rotulo: 'Grupo' },
  ];
  const PESO_NIVEL = { Iniciante: 1, 'Intermediário': 2, 'Avançado': 3 };

  const estado = {
    grupo: '',          // '' = todos
    exercicios: [],
    termo: '',
    ordem: 0,
    aberto: Number(new URLSearchParams(location.search).get('ex')) || null,
    aba: 'execucao',
  };

  /* Sem acento e minúsculo: ninguém digita "glúteos" com acento na academia */
  const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  /* ---------------------------------------------------------------------------
     Dados
     ------------------------------------------------------------------------ */
  async function carregar() {
    el.lista.setAttribute('aria-busy', 'true');
    const r = await api.get('exercicios.php' + (estado.grupo ? `?grupo=${estado.grupo}` : ''));
    el.lista.removeAttribute('aria-busy');

    if (!r.ok) {
      el.lista.innerHTML = `<div class="vazio"><b>Erro ao carregar a lista de movimentos.</b>${esc(r.erro)}</div>`;  // Msg3
      return;
    }
    estado.exercicios = r.dados.exercicios;
    renderGrupos(r.dados.grupos);
    renderLista();
  }

  /* ---------------------------------------------------------------------------
     Render
     ------------------------------------------------------------------------ */
  let gruposRenderizados = false;
  function renderGrupos(grupos) {
    if (!gruposRenderizados) {
      const total = grupos.reduce((s, g) => s + Number(g.total), 0);
      el.grupos.innerHTML =
        `<button class="chip" data-grupo="">Todos <b>${total}</b></button>` +
        grupos.map((g) => `<button class="chip" data-grupo="${g.id_grupo_muscular}">${esc(g.nome)} <b>${g.total}</b></button>`).join('');
      gruposRenderizados = true;
    }
    el.grupos.querySelectorAll('.chip').forEach((c) =>
      c.setAttribute('aria-pressed', String(c.dataset.grupo === String(estado.grupo))));
  }

  function filtrados() {
    const termo = norm(estado.termo.trim());
    const ordem = ORDENS[estado.ordem].id;
    return estado.exercicios
      .filter((e) => !termo || [e.nome, e.grupo, e.equipamento || '', ...e.secundarios].some((t) => norm(t).includes(termo)))
      .sort((a, b) => {
        if (ordem === 'nivel') {
          const d = PESO_NIVEL[a.nivel_dificuldade] - PESO_NIVEL[b.nivel_dificuldade];
          if (d) return d;
        }
        if (ordem === 'grupo') {
          const d = a.grupo.localeCompare(b.grupo, 'pt-BR');
          if (d) return d;
        }
        return a.nome.localeCompare(b.nome, 'pt-BR');
      });
  }

  function renderLista() {
    const lista = filtrados();
    el.contador.innerHTML = `<b>${lista.length}</b> exercício${lista.length === 1 ? '' : 's'}`;

    if (!lista.length) {
      el.lista.innerHTML = `<div class="vazio"><b>Nenhum exercício encontrado</b>
        ${estado.termo ? 'Tente outro termo de busca.' : 'Nenhum exercício encontrado para este grupo muscular.'}</div>`;  // Msg4
      return;
    }
    el.lista.innerHTML = lista.map(cardHTML).join('');

    const aberto = el.lista.querySelector('.ex-card.aberto');
    if (aberto) ligarCard(aberto);
  }

  function cardHTML(ex) {
    const aberto = ex.id_exercicio === estado.aberto;
    return `
      <article class="ex-card${aberto ? ' aberto' : ''}" data-id="${ex.id_exercicio}">
        <button class="ex-cabeca" aria-expanded="${aberto}" aria-controls="corpo-${ex.id_exercicio}">
          ${miniatura(ex)}
          <span class="info">
            <h3>${esc(ex.nome)}</h3>
            <span class="tags">
              <span class="tag">${esc(ex.grupo)}</span>
              <span class="tag tag-nivel-${nivelClasse(ex.nivel_dificuldade)}">${esc(ex.nivel_dificuldade)}</span>
            </span>
          </span>
          <span class="seta" aria-hidden="true">${icone.seta}</span>
        </button>
        ${aberto ? corpoHTML(ex) : ''}
      </article>`;
  }

  function corpoHTML(ex) {
    const abas = [
      ['execucao', '📋 Execução'],
      ['alertas', '⚠️ Alertas'],
      ['dicas', '💡 Dicas'],
    ];
    return `
      <div class="ex-corpo" id="corpo-${ex.id_exercicio}">
        ${ex.secundarios.length ? `
          <div class="secundarios">Secundários:
            ${ex.secundarios.map((s) => `<span class="tag">${esc(s)}</span>`).join('')}
          </div>` : ''}

        <div class="player">
          <button class="player-capa" type="button" aria-label="Assistir execução de ${esc(ex.nome)}">
            ${ex.url_thumb ? `<img src="${esc(ex.url_thumb)}" alt="">` : ''}
            <span>${icone.play} Assistir execução</span>
          </button>
        </div>

        <div class="abas" role="tablist">
          ${abas.map(([id, rotulo]) => `
            <button role="tab" data-aba="${id}" aria-selected="${estado.aba === id}">${rotulo}</button>`).join('')}
        </div>
        <div class="aba-conteudo" role="tabpanel">${abaHTML(ex)}</div>

        <button class="btn btn-primario btn-bloco btn-adicionar" type="button">${icone.mais} Adicionar ao meu treino</button>
      </div>`;
  }

  function abaHTML(ex) {
    if (estado.aba === 'alertas') {
      return ex.alertas.length
        ? `<ul class="notas">${ex.alertas.map((a) => `
            <li class="nota ${a.critico ? 'nota-critico' : 'nota-aviso'}">
              <span class="ico" aria-hidden="true">${a.critico ? '🚨' : '⚠️'}</span>
              <span>${a.critico ? '<b>CRÍTICO:</b> ' : ''}${esc(a.texto)}</span>
            </li>`).join('')}</ul>`
        : '<p class="ajuda">Sem alertas cadastrados para este exercício.</p>';
    }
    if (estado.aba === 'dicas') {
      return ex.dicas.length
        ? `<ul class="notas">${ex.dicas.map((d) => `
            <li class="nota nota-dica"><span class="ico" aria-hidden="true">💡</span><span>${esc(d)}</span></li>`).join('')}</ul>`
        : '<p class="ajuda">Sem dicas cadastradas para este exercício.</p>';
    }
    return `<ol class="passos">${ex.passos.map((p, i) => `
      <li><span class="n">${i + 1}</span><span>${esc(p)}</span></li>`).join('')}</ol>`;
  }

  /* Liga os eventos internos do card aberto */
  function ligarCard(card) {
    const ex = estado.exercicios.find((e) => e.id_exercicio === Number(card.dataset.id));
    const player = card.querySelector('.player');

    card.querySelector('.player-capa').addEventListener('click', () => Corpus.tocarVideo(player, ex));
    card.querySelector('.abas').addEventListener('click', (e) => {
      const b = e.target.closest('[data-aba]');
      if (!b) return;
      estado.aba = b.dataset.aba;
      card.querySelectorAll('[data-aba]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
      card.querySelector('.aba-conteudo').innerHTML = abaHTML(ex);
    });
    card.querySelector('.btn-adicionar').addEventListener('click', (e) => adicionar(ex, e.currentTarget));
  }

  /* ---------------------------------------------------------------------------
     Ações
     ------------------------------------------------------------------------ */
  async function adicionar(ex, botao) {
    botao.disabled = true;
    let r = await api.post('treinos.php?acao=adicionar', { id_treino: treinoAtual.get(), id_exercicio: ex.id_exercicio });
    if (!r.ok && r.status === 404 && treinoAtual.get()) {
      /* treino guardado no navegador foi excluído: usa o mais recente */
      treinoAtual.set(null);
      r = await api.post('treinos.php?acao=adicionar', { id_exercicio: ex.id_exercicio });
    }
    botao.disabled = false;

    if (!r.ok) { toast(r.erro, r.status === 409 ? 'ok' : 'erro'); return; }
    treinoAtual.set(r.dados.id_treino);
    toast(`${ex.nome} adicionado a "${r.dados.nome}" 💪`);
  }

  el.grupos.addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (!chip || chip.dataset.grupo === String(estado.grupo)) return;
    estado.grupo = chip.dataset.grupo;
    estado.aberto = null;
    renderGrupos();
    carregar();
  });

  el.lista.addEventListener('click', (e) => {
    const cabeca = e.target.closest('.ex-cabeca');
    if (!cabeca) return;
    const id = Number(cabeca.closest('.ex-card').dataset.id);
    estado.aberto = estado.aberto === id ? null : id;
    estado.aba = 'execucao';
    renderLista();
    if (estado.aberto) {
      el.lista.querySelector('.ex-card.aberto')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });

  el.ordenar.addEventListener('click', () => {
    estado.ordem = (estado.ordem + 1) % ORDENS.length;
    el.ordenar.textContent = `Ordenar: ${ORDENS[estado.ordem].rotulo}`;
    renderLista();
  });

  el.abrirBusca.addEventListener('click', () => {
    const abrir = el.busca.hidden;
    el.busca.hidden = !abrir;
    el.abrirBusca.setAttribute('aria-expanded', String(abrir));
    if (abrir) el.q.focus();
    else if (estado.termo) { estado.termo = ''; el.q.value = ''; renderLista(); }
  });

  el.q.addEventListener('input', () => {
    estado.termo = el.q.value;
    renderLista();
  });

  await carregar();
  if (estado.aberto) el.lista.querySelector('.ex-card.aberto')?.scrollIntoView({ block: 'start' });
})();
