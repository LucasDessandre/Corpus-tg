/* =============================================================================
   Biblioteca de exercícios
     RF 3  catálogo de exercícios com orientações
     RF 4  filtro por grupo muscular + contador (consulta ao banco, sem recarregar)
     RF 5  vídeo de execução carregado sob demanda
     RF 6  ficha com abas Execução, Alertas e Dicas

   Duas vistas na mesma página, controladas pelo endereço:
       biblioteca.html                 → catálogo
       biblioteca.html#exercicio-3     → ficha do exercício 3
   Assim o botão "voltar" do navegador funciona e cada ficha tem link próprio.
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
    grupos:    document.getElementById('grupos'),
    lista:     document.getElementById('lista'),
    contador:  document.getElementById('contador'),
    ordem:     document.getElementById('ordem'),
    q:         document.getElementById('q'),
  };
  document.getElementById('busca').insertAdjacentHTML('afterbegin', icone.busca);

  const PESO_NIVEL = { Iniciante: 1, 'Intermediário': 2, 'Avançado': 3 };

  const estado = {
    todos: [],          // biblioteca completa (para a ficha e os relacionados)
    lista: [],          // resultado do filtro por grupo (vem da API)
    grupo: '',          // '' = todos
    termo: '',
    aba: 'execucao',
  };

  /* Link antigo ?ex=ID continua funcionando */
  const exAntigo = new URLSearchParams(location.search).get('ex');
  if (exAntigo) history.replaceState(null, '', `biblioteca.html#exercicio-${exAntigo}`);

  /* Sem acento e minúsculo: ninguém digita "glúteos" com acento na academia */
  const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const criticos = (ex) => ex.alertas.filter((a) => a.critico).length;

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
    if (!estado.grupo) estado.todos = r.dados.exercicios;
    renderGrupos(r.dados.grupos);
    renderLista();
    return true;
  }

  /* ---------------------------------------------------------------------------
     Catálogo
     ------------------------------------------------------------------------ */
  let gruposProntos = false;
  function renderGrupos(grupos) {
    if (!gruposProntos && grupos) {
      const total = grupos.reduce((s, g) => s + Number(g.total), 0);
      el.grupos.innerHTML =
        `<button class="grupo-btn" data-grupo="">Todos <b>${total}</b></button>` +
        grupos.map((g) => `<button class="grupo-btn" data-grupo="${g.id_grupo_muscular}">${esc(g.nome)} <b>${g.total}</b></button>`).join('');
      gruposProntos = true;
    }
    el.grupos.querySelectorAll('.grupo-btn').forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.grupo === String(estado.grupo))));
  }

  function filtrados() {
    const termo = norm(estado.termo.trim());
    const ordem = el.ordem.value;
    return estado.lista
      .filter((e) => !termo || [e.nome, e.grupo, e.equipamento || '', ...e.secundarios].some((t) => norm(t).includes(termo)))
      .sort((a, b) => {
        let d = 0;
        if (ordem === 'nivel') d = PESO_NIVEL[a.nivel_dificuldade] - PESO_NIVEL[b.nivel_dificuldade];
        if (ordem === 'grupo') d = a.grupo.localeCompare(b.grupo, 'pt-BR');
        if (ordem === 'risco') d = criticos(b) - criticos(a);
        return d || a.nome.localeCompare(b.nome, 'pt-BR');
      });
  }

  function renderLista() {
    const lista = filtrados();
    el.contador.innerHTML = `<b>${lista.length}</b> exercício${lista.length === 1 ? '' : 's'} encontrado${lista.length === 1 ? '' : 's'}`;

    el.lista.innerHTML = lista.length
      ? lista.map(cardHTML).join('')
      : `<div class="vazio" style="grid-column:1/-1"><b>Nenhum exercício encontrado</b>
          ${estado.termo ? 'Tente outro termo de busca.' : 'Nenhum exercício encontrado para este grupo muscular.'}</div>`;  // Msg4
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
            <div class="grade-cards">${relacionados.map(cardHTML).join('')}</div>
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

  el.grupos.addEventListener('click', (e) => {
    const b = e.target.closest('.grupo-btn');
    if (!b || b.dataset.grupo === String(estado.grupo)) return;
    estado.grupo = b.dataset.grupo;
    renderGrupos();
    carregarLista();
  });

  el.ordem.addEventListener('change', renderLista);
  el.q.addEventListener('input', () => { estado.termo = el.q.value; renderLista(); });

  window.addEventListener('hashchange', rotear);

  if (await carregarLista()) rotear();
})();
