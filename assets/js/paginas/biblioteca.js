/* =============================================================================
   Biblioteca de exercícios
     RF 3  catálogo de exercícios com orientações
     RF 4  filtro por grupo muscular + contador (consulta ao banco, sem recarregar)
     RF 5  vídeo de execução carregado sob demanda
     RF 6  ficha com abas Execução, Alertas e Dicas

   Filtros: o botão "Filtros" abre um painel com grupo muscular, nível de
   dificuldade e ordenação; os filtros aplicados aparecem como etiquetas
   removíveis. No celular, os cartões viram um carrossel (só eles deslizam).

   Duas vistas na mesma página, controladas pelo endereço:
       biblioteca.html                 → catálogo
       biblioteca.html#exercicio-3     → ficha do exercício 3
   ============================================================================= */

(async () => {
  'use strict';

  const { api, esc, icone, nivelClasse, toast, treinoAtual } = Corpus;

  Corpus.montarCasca({ ativa: 'biblioteca.html' });
  await Corpus.exigirLogin();

  const el = {
    cabecalho: document.getElementById('cabecalho'),
    catalogo:  document.getElementById('catalogo'),
    ficha:     document.getElementById('ficha'),
    lista:     document.getElementById('lista'),
    contador:  document.getElementById('contador'),
    ativos:    document.getElementById('filtrosAtivos'),
    botao:     document.getElementById('abrirFiltros'),
    contagem:  document.getElementById('contagemFiltros'),
    posicao:   document.getElementById('posicao'),
    q:         document.getElementById('q'),
  };
  document.getElementById('busca').insertAdjacentHTML('afterbegin', icone.busca);
  el.botao.insertAdjacentHTML('afterbegin', icone.filtro);

  const NIVEIS = ['Iniciante', 'Intermediário', 'Avançado'];
  const PESO_NIVEL = { Iniciante: 1, 'Intermediário': 2, 'Avançado': 3 };
  const ORDENS = [
    { id: 'nome', rotulo: 'Nome' },
    { id: 'nivel', rotulo: 'Nível' },
    { id: 'grupo', rotulo: 'Grupo muscular' },
    { id: 'risco', rotulo: 'Mais alertas críticos' },
  ];

  const estado = {
    todos: [],          // biblioteca completa (contagens, ficha e relacionados)
    lista: [],          // resultado do filtro por grupo (vem da API — RF 4)
    grupos: [],         // [{ id_grupo_muscular, nome, total }]
    grupo: '',          // '' = todos
    niveis: new Set(),  // vazio = todos os níveis
    ordem: 'nome',
    termo: '',
    aba: 'execucao',
  };

  /* Link antigo ?ex=ID continua funcionando */
  const exAntigo = new URLSearchParams(location.search).get('ex');
  if (exAntigo) history.replaceState(null, '', `biblioteca.html#exercicio-${exAntigo}`);

  /* Sem acento e minúsculo: ninguém digita "glúteos" com acento na academia */
  const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const criticos = (ex) => ex.alertas.filter((a) => a.critico).length;
  const nomeGrupo = (id) => estado.grupos.find((g) => String(g.id_grupo_muscular) === String(id))?.nome || '';
  const movel = () => matchMedia('(max-width: 640px)').matches;

  /* ---------------------------------------------------------------------------
     Dados
     ------------------------------------------------------------------------ */
  async function carregarLista() {
    el.lista.setAttribute('aria-busy', 'true');
    const r = await api.get('exercicios.php' + (estado.grupo ? `?grupo=${estado.grupo}` : ''));
    el.lista.removeAttribute('aria-busy');

    if (!r.ok) {
      el.lista.innerHTML = `<div class="vazio"><b>Erro ao carregar a lista de movimentos.</b>${esc(r.erro)}</div>`;  // Msg3
      return false;
    }
    estado.lista = r.dados.exercicios;
    estado.grupos = r.dados.grupos;
    if (!estado.grupo) estado.todos = r.dados.exercicios;
    renderLista();
    return true;
  }

  /* ---------------------------------------------------------------------------
     Filtragem e ordenação (nível, busca e ordem no navegador; grupo na API)
     ------------------------------------------------------------------------ */
  function aplicarFiltros(lista, { niveis, termo, ordem }) {
    const t = norm(termo.trim());
    return lista
      .filter((e) => !niveis.size || niveis.has(e.nivel_dificuldade))
      .filter((e) => !t || [e.nome, e.grupo, e.equipamento || '', ...e.secundarios].some((x) => norm(x).includes(t)))
      .sort((a, b) => {
        let d = 0;
        if (ordem === 'nivel') d = PESO_NIVEL[a.nivel_dificuldade] - PESO_NIVEL[b.nivel_dificuldade];
        if (ordem === 'grupo') d = a.grupo.localeCompare(b.grupo, 'pt-BR');
        if (ordem === 'risco') d = criticos(b) - criticos(a);
        return d || a.nome.localeCompare(b.nome, 'pt-BR');
      });
  }

  /* Contagem para o painel, antes de aplicar (usa a biblioteca completa) */
  function contarCom(rascunho) {
    const base = rascunho.grupo
      ? estado.todos.filter((e) => String(e.id_grupo_muscular) === String(rascunho.grupo))
      : estado.todos;
    return aplicarFiltros(base, { ...rascunho, termo: estado.termo }).length;
  }

  /* ---------------------------------------------------------------------------
     Catálogo
     ------------------------------------------------------------------------ */
  function renderLista() {
    const lista = aplicarFiltros(estado.lista, estado);
    el.contador.innerHTML = `<b>${lista.length}</b> exercício${lista.length === 1 ? '' : 's'} encontrado${lista.length === 1 ? '' : 's'}`;
    renderAtivos();

    el.lista.classList.toggle('carrossel', lista.length > 0);
    el.lista.innerHTML = lista.length
      ? lista.map(cardHTML).join('')
      : `<div class="vazio" style="grid-column:1/-1"><b>Nenhum exercício encontrado</b>
          ${estado.termo ? 'Tente outro termo de busca ou ' : ''}Ajuste os filtros para ver mais exercícios.</div>`;  // Msg4
    el.lista.scrollLeft = 0;
    atualizarPosicao();
  }

  /* Etiquetas dos filtros aplicados, cada uma com botão de remover */
  function renderAtivos() {
    const ativos = [];
    if (estado.grupo) ativos.push({ chave: 'grupo', rotulo: nomeGrupo(estado.grupo) });
    estado.niveis.forEach((n) => ativos.push({ chave: `nivel:${n}`, rotulo: n }));
    if (estado.ordem !== 'nome') {
      ativos.push({ chave: 'ordem', rotulo: `Ordem: ${ORDENS.find((o) => o.id === estado.ordem).rotulo}` });
    }

    el.ativos.innerHTML = ativos.length
      ? ativos.map((a) => `<button class="chip-filtro" type="button" data-remover="${esc(a.chave)}" aria-label="Remover filtro ${esc(a.rotulo)}">${esc(a.rotulo)} ${icone.fechar}</button>`).join('')
        + (ativos.length > 1 ? '<button class="limpar-filtros" type="button" data-remover="tudo">Limpar tudo</button>' : '')
      : '';

    const n = (estado.grupo ? 1 : 0) + estado.niveis.size;
    el.contagem.hidden = !n;
    el.contagem.textContent = n;
    el.botao.setAttribute('aria-label', n ? `Filtros (${n} aplicado${n > 1 ? 's' : ''})` : 'Filtros');
  }

  function cardHTML(ex) {
    const nCrit = criticos(ex);
    return `
      <a class="ex-card" href="#exercicio-${ex.id_exercicio}">
        <span class="capa">
          ${ex.url_thumb ? `<img src="${esc(ex.url_thumb)}" alt="" loading="lazy">` : ''}
          <span class="tags">
            <span class="tag">${esc(ex.grupo)}</span>
            <span class="tag tag-nivel-${nivelClasse(ex.nivel_dificuldade)}">${esc(ex.nivel_dificuldade)}</span>
          </span>
        </span>
        <span class="corpo">
          <h3>${esc(ex.nome)}</h3>
          ${ex.secundarios.length ? `<span class="secundarios">Secundários: ${ex.secundarios.map(esc).join(', ')}</span>` : ''}
          <span class="rodape-card">
            <span>${icone.lista} ${ex.passos.length} passos</span>
            <span class="${nCrit ? 'perigo' : ''}">${icone.alerta} ${ex.alertas.length} alertas</span>
            <span class="ver">Ver ficha</span>
          </span>
        </span>
      </a>`;
  }

  /* ---------------------------------------------------------------------------
     Carrossel (celular): posição "3 de 13" e pontos
     ------------------------------------------------------------------------ */
  function posicaoDe(container) {
    const cartoes = container.querySelectorAll('.ex-card');
    if (!cartoes.length) return { atual: 0, total: 0 };
    const passo = cartoes.length > 1 ? cartoes[1].offsetLeft - cartoes[0].offsetLeft : 0;
    /* passo 0 = ainda sem layout (elemento oculto) ou grade em colunas: começa no primeiro */
    const atual = passo > 0 ? Math.min(cartoes.length, Math.round(container.scrollLeft / passo) + 1) : 1;
    return { atual, total: cartoes.length };
  }

  function desenharPosicao(alvo, container) {
    const { atual, total } = posicaoDe(container);
    if (!movel() || total < 2) { alvo.innerHTML = ''; return; }
    const pontos = total <= 15
      ? `<span class="pontos">${Array.from({ length: total }, (_, i) => `<i class="${i + 1 === atual ? 'ativo' : ''}"></i>`).join('')}</span>`
      : '';
    alvo.innerHTML = `${pontos}<span><b>${atual}</b> de ${total} · deslize para ver mais</span>`;
  }

  function atualizarPosicao() {
    desenharPosicao(el.posicao, el.lista);
  }

  let rafPos = 0;
  el.lista.addEventListener('scroll', () => {
    cancelAnimationFrame(rafPos);
    rafPos = requestAnimationFrame(atualizarPosicao);
  }, { passive: true });
  matchMedia('(max-width: 640px)').addEventListener('change', atualizarPosicao);

  /* ---------------------------------------------------------------------------
     Painel de filtros
     ------------------------------------------------------------------------ */
  function abrirFiltros() {
    const rascunho = { grupo: estado.grupo, niveis: new Set(estado.niveis), ordem: estado.ordem };
    const total = estado.grupos.reduce((s, g) => s + Number(g.total), 0);

    const m = Corpus.abrirModal(`
      <div class="cabeca-painel">
        <h2>${icone.filtro} Filtros</h2>
        <button class="btn-icone" type="button" data-fechar aria-label="Fechar">${icone.fechar}</button>
      </div>

      <fieldset>
        <legend>Grupo muscular</legend>
        <div class="opcoes" data-campo="grupo">
          <button class="chip" type="button" data-valor="">Todos <b>${total}</b></button>
          ${estado.grupos.map((g) => `<button class="chip" type="button" data-valor="${g.id_grupo_muscular}">${esc(g.nome)} <b>${g.total}</b></button>`).join('')}
        </div>
      </fieldset>

      <fieldset>
        <legend>Nível de dificuldade</legend>
        <div class="opcoes" data-campo="niveis">
          ${NIVEIS.map((n) => `<button class="chip" type="button" data-valor="${n}">${n}</button>`).join('')}
        </div>
      </fieldset>

      <fieldset>
        <legend>Ordenar por</legend>
        <div class="opcoes" data-campo="ordem">
          ${ORDENS.map((o) => `<button class="chip" type="button" data-valor="${o.id}">${o.rotulo}</button>`).join('')}
        </div>
      </fieldset>

      <div class="acoes">
        <button class="btn btn-fantasma" type="button" data-limpar>Limpar filtros</button>
        <button class="btn btn-primario" type="button" data-aplicar></button>
      </div>`, 'modal-filtros');

    function sincronizar() {
      m.el.querySelectorAll('[data-campo]').forEach((grupoOpcoes) => {
        const campo = grupoOpcoes.dataset.campo;
        grupoOpcoes.querySelectorAll('.chip').forEach((c) => {
          const v = c.dataset.valor;
          const marcado = campo === 'niveis' ? rascunho.niveis.has(v) : String(rascunho[campo]) === v;
          c.setAttribute('aria-pressed', String(marcado));
        });
      });
      const n = contarCom(rascunho);
      const aplicar = m.el.querySelector('[data-aplicar]');
      aplicar.textContent = n ? `Ver ${n} exercício${n === 1 ? '' : 's'}` : 'Nenhum exercício';
      aplicar.disabled = !n;
    }

    m.el.addEventListener('click', async (e) => {
      const chip = e.target.closest('.chip');
      if (chip) {
        const campo = chip.closest('[data-campo]').dataset.campo;
        const v = chip.dataset.valor;
        if (campo === 'niveis') rascunho.niveis.has(v) ? rascunho.niveis.delete(v) : rascunho.niveis.add(v);
        else rascunho[campo] = v;
        sincronizar();
        return;
      }
      if (e.target.closest('[data-fechar]')) { m.fechar(); return; }
      if (e.target.closest('[data-limpar]')) {
        Object.assign(rascunho, { grupo: '', niveis: new Set(), ordem: 'nome' });
        sincronizar();
        return;
      }
      if (e.target.closest('[data-aplicar]')) {
        m.fechar();
        await aplicar(rascunho);
      }
    });
    sincronizar();
  }

  async function aplicar({ grupo, niveis, ordem }) {
    const mudouGrupo = String(grupo) !== String(estado.grupo);
    estado.grupo = grupo;
    estado.niveis = new Set(niveis);
    estado.ordem = ordem;
    if (mudouGrupo) await carregarLista();   // RF 4: o grupo é filtrado no banco
    else renderLista();
  }

  el.botao.addEventListener('click', abrirFiltros);

  el.ativos.addEventListener('click', (e) => {
    const b = e.target.closest('[data-remover]');
    if (!b) return;
    const chave = b.dataset.remover;
    const novo = { grupo: estado.grupo, niveis: new Set(estado.niveis), ordem: estado.ordem };
    if (chave === 'tudo') Object.assign(novo, { grupo: '', niveis: new Set(), ordem: 'nome' });
    else if (chave === 'grupo') novo.grupo = '';
    else if (chave === 'ordem') novo.ordem = 'nome';
    else novo.niveis.delete(chave.slice('nivel:'.length));
    aplicar(novo);
  });

  el.q.addEventListener('input', () => { estado.termo = el.q.value; renderLista(); });

  /* ---------------------------------------------------------------------------
     Ficha do exercício
     ------------------------------------------------------------------------ */
  function renderFicha(ex) {
    const relacionados = [
      ...estado.todos.filter((e) => e.grupo === ex.grupo && e.id_exercicio !== ex.id_exercicio),
      ...estado.todos.filter((e) => e.grupo !== ex.grupo),
    ].slice(0, 3);
    const nCrit = criticos(ex);

    el.ficha.innerHTML = `
      <div style="display:grid; gap:28px">
        <a class="voltar" href="#">${icone.voltar} Voltar para a biblioteca</a>

        <div class="ficha">
          <div class="ficha-midia">
            <div class="player" id="player">
              <button class="player-capa" type="button" aria-label="Assistir execução de ${esc(ex.nome)}">
                ${ex.url_thumb ? `<img src="${esc(ex.url_thumb)}" alt="">` : ''}
                <span>${icone.play} Assistir execução</span>
              </button>
            </div>
            <dl class="fatos">
              <div><dt>Grupo principal</dt><dd>${esc(ex.grupo)}</dd></div>
              <div><dt>Secundários</dt><dd>${ex.secundarios.map(esc).join(', ') || '—'}</dd></div>
              <div><dt>Equipamento</dt><dd>${esc(ex.equipamento || '—')}</dd></div>
              <div><dt>Nível</dt><dd>${esc(ex.nivel_dificuldade)}</dd></div>
            </dl>
            <button class="btn btn-primario btn-bloco" type="button" id="adicionar">${icone.mais} Adicionar ao meu treino</button>
          </div>

          <div class="ficha-conteudo">
            <div class="tags">
              <span class="tag">${esc(ex.grupo)}</span>
              <span class="tag tag-nivel-${nivelClasse(ex.nivel_dificuldade)}">${esc(ex.nivel_dificuldade)}</span>
              ${nCrit ? `<span class="tag tag-risco">${nCrit} alerta${nCrit > 1 ? 's' : ''} crítico${nCrit > 1 ? 's' : ''}</span>` : ''}
            </div>
            <h2>${esc(ex.nome)}</h2>
            <p class="descricao">Leia os alertas de segurança antes de aumentar a carga. Na dúvida, reduza o peso e priorize a amplitude e o controle do movimento.</p>

            <div class="abas" role="tablist">
              ${aba('execucao', icone.lista, 'Execução', ex.passos.length)}
              ${aba('alertas', icone.alerta, 'Alertas', ex.alertas.length)}
              ${aba('dicas', icone.dica, 'Dicas', ex.dicas.length)}
            </div>
            <div role="tabpanel" id="painelAba">${abaHTML(ex)}</div>
          </div>
        </div>

        ${relacionados.length ? `
          <section>
            <h2 class="titulo-secao">Outros exercícios</h2>
            <div class="grade-cards carrossel" id="relacionados">${relacionados.map(cardHTML).join('')}</div>
            <div class="posicao-carrossel" id="posicaoRelacionados" aria-hidden="true"></div>
          </section>` : ''}
      </div>`;

    el.ficha.querySelector('.player-capa').addEventListener('click', () => Corpus.tocarVideo(el.ficha.querySelector('#player'), ex));
    el.ficha.querySelector('.abas').addEventListener('click', (e) => {
      const b = e.target.closest('[data-aba]');
      if (!b) return;
      estado.aba = b.dataset.aba;
      el.ficha.querySelectorAll('[data-aba]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
      el.ficha.querySelector('#painelAba').innerHTML = abaHTML(ex);
    });
    el.ficha.querySelector('#adicionar').addEventListener('click', (e) => adicionar(ex, e.currentTarget));

    const rel = el.ficha.querySelector('#relacionados');
    if (rel) {
      const pos = el.ficha.querySelector('#posicaoRelacionados');
      rel.addEventListener('scroll', () => desenharPosicao(pos, rel), { passive: true });
      /* desenha depois que a ficha aparece na tela (oculta, não há medidas) */
      requestAnimationFrame(() => desenharPosicao(pos, rel));
    }

    document.title = `${ex.nome} — Corpus`;
  }

  function aba(id, ico, rotulo, qtd) {
    return `<button role="tab" data-aba="${id}" aria-selected="${estado.aba === id}">${ico} ${rotulo} <b>${qtd}</b></button>`;
  }

  function abaHTML(ex) {
    if (estado.aba === 'alertas') {
      return ex.alertas.length
        ? `<ul class="notas">${ex.alertas.map((a) => `
            <li class="nota ${a.critico ? 'nota-critico' : 'nota-aviso'}">
              ${icone.alerta}<span>${a.critico ? '<b>Crítico:</b> ' : ''}${esc(a.texto)}</span>
            </li>`).join('')}</ul>`
        : '<p class="ajuda">Sem alertas cadastrados para este exercício.</p>';
    }
    if (estado.aba === 'dicas') {
      return ex.dicas.length
        ? `<ul class="notas">${ex.dicas.map((d) => `<li class="nota nota-dica">${icone.dica}<span>${esc(d)}</span></li>`).join('')}</ul>`
        : '<p class="ajuda">Sem dicas cadastradas para este exercício.</p>';
    }
    return `<ol class="passos">${ex.passos.map((p, i) => `
      <li><span class="n">${i + 1}</span><span>${esc(p)}</span></li>`).join('')}</ol>`;
  }

  /* ---------------------------------------------------------------------------
     Navegação entre catálogo e ficha
     ------------------------------------------------------------------------ */
  function rotear() {
    const m = location.hash.match(/^#exercicio-(\d+)$/);
    const ex = m && estado.todos.find((e) => e.id_exercicio === Number(m[1]));

    if (ex) {
      estado.aba = 'execucao';
      renderFicha(ex);
      el.catalogo.hidden = true;
      el.cabecalho.hidden = true;
      el.ficha.hidden = false;
    } else {
      el.ficha.hidden = true;
      el.ficha.innerHTML = '';
      el.catalogo.hidden = false;
      el.cabecalho.hidden = false;
      document.title = 'Corpus — Biblioteca de exercícios';
      atualizarPosicao();
    }
    window.scrollTo({ top: 0 });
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
    toast(`${ex.nome} adicionado a "${r.dados.nome}"`);
  }

  window.addEventListener('hashchange', rotear);

  if (await carregarLista()) rotear();
})();
