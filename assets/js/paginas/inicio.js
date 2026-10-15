/* =============================================================================
   Página Inicial — nível do usuário, treino do dia e resumo da semana.
   ============================================================================= */

(async () => {
  'use strict';

  const { api, esc, num, icone, nivelClasse, miniatura, toast, treinoAtual } = Corpus;

  Corpus.montarCasca({ ativa: 'index.html' });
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

    document.getElementById('saudacao').innerHTML = `Olá, <span>${esc(primeiroNome)}</span>`;
    document.getElementById('subtitulo').innerHTML =
      `<span class="selo-nivel ${nivelClasse(usuario.nivel_experiencia)}">${esc(usuario.nivel_experiencia)}</span>`;

    raiz.innerHTML = `
      <div class="grade-inicio">
        <section>
          <div class="linha-titulo">
            <h2 class="titulo-secao">Treino de hoje</h2>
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

        <aside class="coluna">
          <section>
            <h2 class="titulo-secao">Resumo da semana</h2>
            <div class="card lista-estatisticas">
              ${estatistica(icone.calendario, 'var(--destaque)', semana.treinos, '', 'treinos realizados',
                delta(semana.treinos - semana.treinos_semana_passada, '', 'vs. semana passada'))}
              ${estatistica(icone.peso, 'var(--ok)', volumeCurto(semana.volume), semana.volume >= 1000 ? 't' : 'kg', 'de carga total movida',
                delta(semana.volume - semana.volume_semana_passada, 'kg', 'vs. semana passada'))}
              ${estatistica(icone.fogo, 'var(--alerta)', semana.dias_seguidos, semana.dias_seguidos === 1 ? 'dia' : 'dias', 'seguidos de treino',
                semana.dias_seguidos >= 3 ? '<span class="delta">Mantenha o ritmo!</span>' : '')}
            </div>
          </section>

          <div class="frase"><b>${esc(frase)}</b><span>${esc(sub)}</span></div>

          <nav class="atalhos" aria-label="Atalhos">
            ${atalho('biblioteca.html', icone.livro, 'Biblioteca de exercícios', 'Vídeos e orientações técnicas')}
            ${atalho('evolucao.html', icone.grafico, 'Minha evolução', 'Volume semanal e progressão de carga')}
          </nav>
        </aside>
      </div>`;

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
        <div class="treino-hoje-topo">
          <div>
            <span class="selo-hoje">${emAndamento ? 'Em andamento' : 'Hoje'}</span>
            <h2>${esc(treino.nome)}</h2>
            <p class="meta"><b>${total}</b> exercício${total > 1 ? 's' : ''} · cerca de ${Math.round(minutos)} min</p>
          </div>
        </div>
        <div class="progresso">
          <div class="progresso-topo"><span>Progresso de hoje</span><b>${feitos}/${total} concluídos</b></div>
          <div class="barra"><i style="width:${(feitos / total) * 100}%"></i></div>
        </div>
        <div class="lista-ex">
          ${treino.itens.map((i) => `
            <div class="item-ex">
              ${miniatura(i)}
              <div><b>${esc(i.nome)}</b><small>${i.numero_series} séries · ${i.numero_repeticoes} reps</small></div>
              <span class="check${i.concluido ? ' feito' : ''}" aria-label="${i.concluido ? 'Concluído' : 'Pendente'}">${icone.check}</span>
            </div>`).join('')}
        </div>
        <div class="treino-hoje-acoes">
          <button class="btn btn-primario" id="iniciar">${icone.play} ${emAndamento ? 'Continuar treino' : 'Iniciar treino'}</button>
          <a class="btn btn-secundario" href="meu-treino.html">Editar treino</a>
        </div>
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

  function estatistica(ico, cor, valor, unidade, legenda, extra) {
    return `
      <div class="estatistica">
        <span class="ico-caixa" style="--cor:${cor}">${ico}</span>
        <div>
          <span class="num">${valor}${unidade ? `<small>${unidade}</small>` : ''}</span>
          <div class="leg">${legenda}</div>
          ${extra}
        </div>
      </div>`;
  }

  function atalho(href, ico, titulo, sub) {
    return `<a class="atalho" href="${href}"><span class="ico-caixa">${ico}</span><div><b>${titulo}</b><small>${sub}</small></div>${icone.chevron}</a>`;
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
    return `<span class="delta${dif < 0 ? ' neg' : ''}">${sinal}${valor} ${sufixo}</span>`;
  }

  async function iniciar(idTreino) {
    const r = await api.post('sessoes.php?acao=iniciar', { id_treino: idTreino });
    if (!r.ok) { toast(r.erro, 'erro'); return; }
    location.href = `acompanhamento.html?sessao=${r.dados.id_sessao}`;
  }

  carregar();
})();
