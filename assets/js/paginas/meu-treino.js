/* =============================================================================
   Meu Treino — montagem de treino personalizado (RF 8) com estimativa de
   duração e gasto calórico em tempo real (RF 7).
   ============================================================================= */

(async () => {
  'use strict';

  const { api, esc, num, icone, nivelClasse, miniatura, toast, treinoAtual } = Corpus;

  Corpus.montarCasca({ ativa: 'meu-treino.html' });
  const usuario = await Corpus.exigirLogin();

  const raiz = document.getElementById('conteudo');
  const btnExcluir = document.getElementById('excluir');
  btnExcluir.insertAdjacentHTML('afterbegin', icone.lixeira);

  const estado = {
    treinos: [],
    atual: null,       // cópia editável do treino selecionado
    peso: usuario.peso_kg ? Number(usuario.peso_kg) : '',
    alterado: false,
  };

  /* ---------------------------------------------------------------------------
     Dados
     ------------------------------------------------------------------------ */
  async function carregar(selecionar) {
    const r = await api.get('treinos.php');
    if (!r.ok) { raiz.innerHTML = `<div class="vazio"><b>Ops!</b>${esc(r.erro)}</div>`; return; }
    estado.treinos = r.dados;

    const id = selecionar ?? treinoAtual.get();
    const escolhido = estado.treinos.find((t) => t.id_treino === id) || estado.treinos[estado.treinos.length - 1];
    abrir(escolhido || novoTreino());
  }

  function novoTreino() {
    return { id_treino: null, nome: '', itens: [] };
  }

  function abrir(treino) {
    estado.atual = structuredClone(treino);
    estado.alterado = false;
    if (treino.id_treino) treinoAtual.set(treino.id_treino);
    btnExcluir.hidden = !treino.id_treino;
    render();
  }

  function marcarAlterado() {
    estado.alterado = true;
  }

  /* ---------------------------------------------------------------------------
     Cálculos (RF 7)
     ------------------------------------------------------------------------ */
  function estimar(item) {
    return Corpus.calorias({
      met: item.met, peso: estado.peso,
      series: item.numero_series, reps: item.numero_repeticoes, descanso: item.tempo_descanso_seg ?? 90,
    });
  }

  function totais() {
    return estado.atual.itens.reduce((t, i) => {
      const e = estimar(i);
      return { min: t.min + e.tempoMin, kcal: t.kcal + e.kcal };
    }, { min: 0, kcal: 0 });
  }

  /* ---------------------------------------------------------------------------
     Render
     ------------------------------------------------------------------------ */
  function render() {
    const t = estado.atual;
    raiz.innerHTML = `
      ${estado.treinos.length ? `
        <div class="seletor-treinos">
          <label class="campo-rotulo" for="treinoSel">Treino selecionado</label>
          <div class="seletor-linha">
            <select id="treinoSel">
              ${estado.treinos.map((x) => `
                <option value="${x.id_treino}"${x.id_treino === t.id_treino ? ' selected' : ''}>${esc(x.nome)} (${x.itens.length} exercício${x.itens.length === 1 ? '' : 's'})</option>`).join('')}
              ${t.id_treino ? '' : '<option value="" selected>Novo treino (não salvo)</option>'}
            </select>
            <button class="btn btn-secundario" id="novo" type="button"${t.id_treino ? '' : ' disabled'}>${icone.mais} Novo treino</button>
          </div>
        </div>` : ''}
      <div class="grade-treino">
        <aside class="card painel-treino" aria-label="Resumo do treino">
          <div class="campo">
            <label for="nome">Nome do treino</label>
            <input type="text" id="nome" maxlength="100" placeholder="Ex: Treino A — Peito e Tríceps" value="${esc(t.nome)}">
          </div>

          <div class="indicadores" aria-live="polite">
            <div><b id="totEx"></b><span>Exercícios</span></div>
            <div><b id="totMin"></b><span>Duração</span></div>
            <div><b id="totKcal"></b><span>Kcal est.</span></div>
          </div>

          <div class="peso-linha">
            <label class="campo-rotulo" for="peso">Seu peso corporal</label>
            <span class="entrada-peso"><input type="number" id="peso" min="20" max="400" step="0.1" inputmode="decimal" value="${estado.peso}" placeholder="70"><span>kg</span></span>
            <span class="ajuda">Usado para calcular o gasto calórico.</span>
          </div>

          <div class="series-semana">
            <span class="campo-rotulo">Séries por semana, por grupo muscular</span>
            <ul id="seriesSemana"></ul>
            <span class="ajuda">Soma de todos os seus treinos, considerando cada um feito uma vez por semana.
              Faixa para o nível ${esc(usuario.nivel_experiencia)}: ${Corpus.faixaSeries(usuario.nivel_experiencia).join('–')} séries.</span>
          </div>

          <div class="painel-acoes">
            <button class="btn btn-primario btn-bloco" id="iniciar" type="button"${t.itens.length ? '' : ' disabled'}>${icone.play} Iniciar treino</button>
            <button class="btn btn-secundario btn-bloco" id="salvar" type="button">${icone.salvar} Salvar treino</button>
          </div>
        </aside>

        <div class="coluna">
          <section>
            <div class="linha-titulo">
              <h2 class="titulo-secao">Exercícios</h2>
              <button class="btn btn-secundario btn-mini" id="adicionar" type="button">${icone.mais} Adicionar da biblioteca</button>
            </div>
            <div class="lista-treino" id="itens">${itensHTML()}</div>
          </section>
        </div>
      </div>`;

    atualizarTotais();
  }

  function itensHTML() {
    const itens = estado.atual.itens;
    if (!itens.length) {
      return `<div class="vazio"><b>Nenhum exercício ainda</b>Use "Adicionar da biblioteca" para montar sua rotina.</div>`;
    }
    return itens.map((i, idx) => `
      <article class="card item-treino" data-idx="${idx}">
        <div class="item-treino-topo">
          <div class="ordem">
            <button type="button" data-mover="-1" aria-label="Mover para cima"${idx === 0 ? ' disabled' : ''}>${icone.cima}</button>
            <button type="button" data-mover="1" aria-label="Mover para baixo"${idx === itens.length - 1 ? ' disabled' : ''}>${icone.baixo}</button>
          </div>
          ${miniatura(i)}
          <div class="info">
            <h3>${idx + 1}. ${esc(i.nome)}</h3>
            <span class="tags">
              <span class="tag">${esc(i.grupo)}</span>
              <span class="tag tag-nivel-${nivelClasse(i.nivel_dificuldade)}">${esc(i.nivel_dificuldade)}</span>
            </span>
          </div>
          <button class="btn-icone" type="button" data-remover aria-label="Remover ${esc(i.nome)}">${icone.fechar}</button>
        </div>
        <div class="item-treino-corpo">
          ${stepper('Séries', 'numero_series', i.numero_series, 1, 20)}
          ${stepper('Repetições', 'numero_repeticoes', i.numero_repeticoes, 1, Corpus.REPS_MAX)}
          <p class="kcal-item">${icone.fogo} <b data-kcal>~${num(estimar(i).kcal)} kcal</b></p>
        </div>
      </article>`).join('');
  }

  function stepper(rotulo, campo, valor, min, max) {
    return `
      <div>
        <span class="stepper-rotulo">${rotulo}</span>
        <div class="stepper" data-campo="${campo}" data-min="${min}" data-max="${max}">
          <button type="button" data-passo="-1" aria-label="Diminuir ${rotulo.toLowerCase()}">−</button>
          <input type="number" inputmode="numeric" min="${min}" max="${max}" value="${valor}" aria-label="${rotulo}">
          <button type="button" data-passo="1" aria-label="Aumentar ${rotulo.toLowerCase()}">+</button>
        </div>
      </div>`;
  }

  function atualizarTotais() {
    const tot = totais();
    raiz.querySelector('#totEx').textContent = estado.atual.itens.length;
    raiz.querySelector('#totMin').textContent = `${Math.round(tot.min)} min`;
    raiz.querySelector('#totKcal').textContent = num(tot.kcal);
    raiz.querySelectorAll('.item-treino').forEach((card) => {
      const item = estado.atual.itens[card.dataset.idx];
      card.querySelector('[data-kcal]').textContent = `~${num(estimar(item).kcal)} kcal`;
    });
    raiz.querySelector('#iniciar').disabled = !estado.atual.itens.length;
    atualizarSeriesSemana();
  }

  /* RF 10, camada 3: séries semanais planejadas por grupo x faixa do nível.
     Usa a versão em edição do treino atual e a versão salva dos demais. */
  function atualizarSeriesSemana() {
    const [min, max] = Corpus.faixaSeries(usuario.nivel_experiencia);
    const treinos = estado.treinos.filter((t) => t.id_treino !== estado.atual.id_treino).concat([estado.atual]);
    const porGrupo = new Map();
    treinos.forEach((t) => t.itens.forEach((i) => porGrupo.set(i.grupo, (porGrupo.get(i.grupo) || 0) + Number(i.numero_series))));

    const lista = raiz.querySelector('#seriesSemana');
    if (!porGrupo.size) { lista.innerHTML = '<li class="ajuda">Nenhum exercício planejado.</li>'; return; }
    lista.innerHTML = [...porGrupo].sort((a, b) => a[0].localeCompare(b[0], 'pt-BR')).map(([grupo, n]) => {
      const situacao = n > max ? ['acima', 'acima da faixa'] : n < min ? ['abaixo', 'abaixo da faixa'] : ['dentro', 'dentro da faixa'];
      return `<li class="${situacao[0]}"><span>${esc(grupo)}</span><b>${n}</b><small>${situacao[1]}</small></li>`;
    }).join('');
  }

  function renderItens() {
    raiz.querySelector('#itens').innerHTML = itensHTML();
    atualizarTotais();
  }

  /* ---------------------------------------------------------------------------
     Salvar e iniciar
     ------------------------------------------------------------------------ */
  async function salvar({ silencioso = false } = {}) {
    const t = estado.atual;
    const r = await api.post('treinos.php', {
      id_treino: t.id_treino,
      nome: t.nome.trim() || 'Meu Treino',
      itens: t.itens.map((i) => ({
        id_exercicio: i.id_exercicio,
        numero_series: i.numero_series,
        numero_repeticoes: i.numero_repeticoes,
        tempo_descanso_seg: i.tempo_descanso_seg ?? 90,
      })),
    });
    if (!r.ok) { toast(r.erro || 'Erro ao salvar o planejamento no banco de dados.', 'erro'); return null; }  // Msg8

    if (!silencioso) toast(r.mensagem);                                                                    // Msg8
    const salvo = r.dados;
    const idx = estado.treinos.findIndex((x) => x.id_treino === salvo.id_treino);
    if (idx >= 0) estado.treinos[idx] = salvo; else estado.treinos.push(salvo);
    abrir(salvo);
    return salvo;
  }

  async function iniciar() {
    const salvo = estado.alterado || !estado.atual.id_treino ? await salvar({ silencioso: true }) : estado.atual;
    if (!salvo) return;
    const r = await api.post('sessoes.php?acao=iniciar', { id_treino: salvo.id_treino });
    if (!r.ok) { toast(r.erro, 'erro'); return; }
    location.href = `acompanhamento.html?sessao=${r.dados.id_sessao}`;
  }

  /* Guarda o peso no perfil, sem travar a digitação */
  let pesoTimer = null;
  function salvarPeso() {
    clearTimeout(pesoTimer);
    pesoTimer = setTimeout(async () => {
      const p = Number(estado.peso);
      if (p >= 20 && p <= 400) await api.put('perfil.php?acao=peso', { peso_kg: p });
    }, 800);
  }

  /* ---------------------------------------------------------------------------
     Eventos (delegados na raiz, que é redesenhada)
     ------------------------------------------------------------------------ */
  raiz.addEventListener('input', (e) => {
    if (e.target.id === 'nome') { estado.atual.nome = e.target.value; marcarAlterado(); return; }
    if (e.target.id === 'peso') { estado.peso = e.target.value; atualizarTotais(); salvarPeso(); return; }

    const st = e.target.closest('.stepper');
    if (st) {
      const item = estado.atual.itens[st.closest('.item-treino').dataset.idx];
      const v = Math.round(Number(e.target.value));
      if (v >= Number(st.dataset.min) && v <= Number(st.dataset.max)) {
        item[st.dataset.campo] = v;
        marcarAlterado();
        atualizarTotais();
      }
    }
  });

  /* Troca de treino pelo seletor; se o usuário desistir de descartar as
     alterações, o seletor volta para o treino aberto */
  raiz.addEventListener('change', async (e) => {
    if (e.target.id !== 'treinoSel') return;
    const sel = e.target;
    if (!(await podeTrocar())) { sel.value = estado.atual.id_treino ?? ''; return; }
    abrir(estado.treinos.find((x) => x.id_treino === Number(sel.value)));
  });

  async function podeTrocar() {
    return !estado.alterado || Corpus.confirmar({
      titulo: 'Descartar alterações?', texto: 'Você alterou este treino e ainda não salvou.', ok: 'Descartar', perigo: true,
    });
  }

  /* Valor fora do limite volta ao último válido ao sair do campo */
  raiz.addEventListener('focusout', (e) => {
    const st = e.target.closest?.('.stepper');
    if (st && e.target.tagName === 'INPUT') {
      const item = estado.atual.itens[st.closest('.item-treino').dataset.idx];
      e.target.value = item[st.dataset.campo];
    }
  });

  raiz.addEventListener('click', async (e) => {
    const alvo = e.target.closest('button');
    if (!alvo) return;

    if (alvo.dataset.passo) {
      const st = alvo.closest('.stepper');
      const item = estado.atual.itens[st.closest('.item-treino').dataset.idx];
      const campo = st.dataset.campo;
      const v = Math.min(Number(st.dataset.max), Math.max(Number(st.dataset.min), item[campo] + Number(alvo.dataset.passo)));
      item[campo] = v;
      st.querySelector('input').value = v;
      marcarAlterado();
      atualizarTotais();
      return;
    }

    if (alvo.dataset.mover) {
      const idx = Number(alvo.closest('.item-treino').dataset.idx);
      const novo = idx + Number(alvo.dataset.mover);
      const itens = estado.atual.itens;
      [itens[idx], itens[novo]] = [itens[novo], itens[idx]];
      marcarAlterado();
      renderItens();
      return;
    }

    if (alvo.hasAttribute('data-remover')) {
      estado.atual.itens.splice(Number(alvo.closest('.item-treino').dataset.idx), 1);
      marcarAlterado();
      renderItens();
      return;
    }

    if (alvo.id === 'novo') {
      if (!(await podeTrocar())) return;
      abrir(novoTreino());
      raiz.querySelector('#nome').focus();
      return;
    }

    if (alvo.id === 'salvar') { alvo.disabled = true; await salvar(); return; }
    if (alvo.id === 'iniciar') { alvo.disabled = true; await iniciar(); alvo.disabled = false; return; }

    if (alvo.id === 'adicionar') {
      /* Salva antes de sair, para não perder o que foi montado */
      if (estado.alterado || !estado.atual.id_treino) {
        if (!(await salvar({ silencioso: true }))) return;
      }
      location.href = 'biblioteca.html';
    }
  });

  btnExcluir.addEventListener('click', async () => {
    const t = estado.atual;
    if (!t.id_treino) return;
    const ok = await Corpus.confirmar({
      titulo: 'Excluir treino?',
      texto: `"${esc(t.nome)}" será removido. O histórico de treinos já realizados é mantido.`,
      ok: 'Excluir', perigo: true,
    });
    if (!ok) return;
    const r = await api.del(`treinos.php?id=${t.id_treino}`);
    if (!r.ok) { toast(r.erro, 'erro'); return; }
    toast('Treino excluído');
    treinoAtual.set(null);
    carregar();
  });

  window.addEventListener('beforeunload', (e) => {
    if (estado.alterado) { e.preventDefault(); e.returnValue = ''; }
  });

  carregar();
})();
