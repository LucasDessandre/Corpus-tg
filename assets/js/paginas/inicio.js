/* =============================================================================
   Tela Inicial — nível do usuário, treino do dia e resumo da semana.
   ============================================================================= */

(async () => {
  'use strict';

  const { api, esc, num, icone, nivelClasse, miniatura, toast, treinoAtual } = Corpus;

  Corpus.montarCasca({
    ativa: 'index.html',
    acoes: `<a class="btn-icone" href="perfil.html" aria-label="Meu perfil">${icone.usuario}</a>`,
  });

  await Corpus.exigirLogin();
  const raiz = document.getElementById('conteudo');

  const FRASES = [
    ['"A técnica é o que separa o treino do progresso."', 'Cada repetição perfeita conta.'],
    ['"Carga sobe com o tempo; lesão chega de uma vez."', 'Progrida aos poucos, semana a semana.'],
    ['"Dor não é sinal de evolução."', 'Sentiu algo estranho? Registre e ajuste.'],
    ['"Constância vence intensidade."', 'O melhor treino é o que você consegue repetir.'],
  ];

  async function carregar() {
    const id = treinoAtual.get();
    const r = await api.get('inicio.php' + (id ? `?id_treino=${id}` : ''));
    if (!r.ok) { raiz.innerHTML = `<div class="vazio"><b>Ops!</b>${esc(r.erro)}</div>`; return; }
    render(r.dados);
  }

  function render({ usuario, treinos, treino_hoje: treino, sessao_ativa: ativa, semana }) {
    const primeiroNome = usuario.nome_usuario.split(' ')[0];
    const [frase, sub] = FRASES[new Date().getDate() % FRASES.length];

    raiz.innerHTML = `
      <section class="saudacao">
        <h1>Olá, <span>${esc(primeiroNome)}</span> 👋</h1>
        <span class="selo-nivel ${nivelClasse(usuario.nivel_experiencia)}">${esc(usuario.nivel_experiencia)}</span>
      </section>

      <div class="frase"><b>${esc(frase)}</b><span>${esc(sub)}</span></div>

      <section>
        <div class="linha-titulo">
          <h2 class="rotulo">Treino de hoje</h2>
          ${treinos.length > 1 ? `
            <label class="seletor-treino">
              <span class="sr-only">Escolher treino</span>
              <select id="trocaTreino">
                ${treinos.map((t) => `<option value="${t.id_treino}"${t.id_treino === treino?.id_treino ? ' selected' : ''}>${esc(t.nome)}</option>`).join('')}
              </select>
            </label>` : ''}
        </div>
        ${treino && treino.itens.length ? cardTreino(treino, ativa) : cardSemTreino(treino)}
      </section>

      <section>
        <h2 class="rotulo">Resumo da semana</h2>
        <div class="resumo">
          ${blocoResumo('📅', semana.treinos, '', 'Treinos realizados',
            delta(semana.treinos - semana.treinos_semana_passada, '', 'vs sem. passada'), 'var(--destaque)')}
          ${blocoResumo('🏋️', volumeCurto(semana.volume), semana.volume >= 1000 ? 't' : 'kg', 'Carga total',
            delta(semana.volume - semana.volume_semana_passada, 'kg'), 'var(--ok)')}
          ${blocoResumo('🔥', semana.dias_seguidos, '', 'Dias seguidos',
            semana.dias_seguidos >= 3 ? '<span class="delta">Mantenha o ritmo! 🎉</span>' : '', 'var(--alerta)')}
        </div>
      </section>`;

    raiz.querySelector('#trocaTreino')?.addEventListener('change', (e) => {
      treinoAtual.set(e.target.value);
      carregar();
    });
    raiz.querySelector('#iniciar')?.addEventListener('click', () => iniciar(treino.id_treino));
  }

  function cardTreino(treino, ativa) {
    const feitos = treino.itens.filter((i) => i.concluido).length;
    const total = treino.itens.length;
    const minutos = treino.itens.reduce((s, i) =>
      s + Corpus.calorias({ series: i.numero_series, reps: i.numero_repeticoes, descanso: i.tempo_descanso_seg }).tempoMin, 0);
    const emAndamento = ativa && ativa.id_treino === treino.id_treino;

    return `
      <div class="card treino-hoje">
        <span class="selo-hoje">${emAndamento ? 'Em andamento' : 'Hoje'}</span>
        <div>
          <h2>${esc(treino.nome)}</h2>
          <p class="meta"><b>${total}</b> exercício${total > 1 ? 's' : ''} · ~${Math.round(minutos)} min estimados</p>
        </div>
        <div class="progresso">
          <div class="progresso-topo"><span>Progresso</span><b>${feitos}/${total} concluídos</b></div>
          <div class="barra"><i style="width:${(feitos / total) * 100}%"></i></div>
        </div>
        <div class="lista-ex">
          ${treino.itens.map((i) => `
            <div class="item-ex">
              ${miniatura(i)}
              <div><b>${esc(i.nome)}</b><small>${i.numero_series} séries · ${i.numero_repeticoes} reps</small></div>
              <span class="check${i.concluido ? ' feito' : ''}" aria-label="${i.concluido ? 'Concluído' : 'Pendente'}">✓</span>
            </div>`).join('')}
        </div>
        <button class="btn btn-primario btn-bloco" id="iniciar">${icone.play} ${emAndamento ? 'Continuar treino' : 'Iniciar treino'}</button>
        <a class="btn btn-secundario btn-bloco" href="biblioteca.html">${icone.mais} Adicionar exercícios</a>
      </div>`;
  }

  /* Sem rotina: atalho direto para a biblioteca */
  function cardSemTreino(treino) {
    return `
      <div class="vazio">
        <b>${treino ? 'Seu treino está vazio' : 'Nenhum treino montado ainda'}</b>
        Escolha exercícios na biblioteca para montar sua rotina.
        <br><a class="btn btn-primario" href="biblioteca.html">Ir para a biblioteca</a>
      </div>`;
  }

  function blocoResumo(ico, valor, unidade, legenda, extra, cor) {
    return `
      <div class="card" style="--cor:${cor}">
        <span class="ico" aria-hidden="true">${ico}</span>
        <span class="num">${valor}${unidade ? `<small>${unidade}</small>` : ''}</span>
        <span class="leg">${legenda}</span>
        ${extra}
      </div>`;
  }

  /* Volume em toneladas a partir de 1000 kg */
  function volumeCurto(v) {
    return v >= 1000 ? num(v / 1000, 1) : num(v, 1);
  }

  function delta(dif, unidade = '', sufixo = '') {
    if (!dif) return '';
    const sinal = dif > 0 ? '+' : '−';
    const abs = Math.abs(dif);
    const valor = unidade === 'kg' ? volumeCurto(abs) + (abs >= 1000 ? 't' : 'kg') : num(abs);
    return `<span class="delta" style="${dif < 0 ? 'color:var(--t3)' : ''}">${sinal}${valor} ${sufixo}</span>`;
  }

  async function iniciar(idTreino) {
    const r = await api.post('sessoes.php?acao=iniciar', { id_treino: idTreino });
    if (!r.ok) { toast(r.erro, 'erro'); return; }
    location.href = `acompanhamento.html?sessao=${r.dados.id_sessao}`;
  }

  carregar();
})();
