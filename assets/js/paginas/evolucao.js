/* =============================================================================
   Histórico de evolução (RF 11)
   Resumo da semana (comparado com a anterior), séries das últimas 4 semanas,
   séries desta semana por grupo muscular (com a faixa do nível), evolução
   de carga por exercício e os treinos das últimas 4 semanas, agrupados de
   Semana 1 (a mais antiga) a Semana 4 (a atual). Cada treino abre o detalhe
   com carga, repetições e séries de cada exercício.

   Volume = séries por grupo muscular. O gráfico mostra a carga realmente
   usada; a força estimada (1RM, Epley) é um cálculo e aparece só no detalhe
   de cada ponto. A tonelagem não é exibida: nela 1 rep com 100 kg vale o
   mesmo que 100 reps com 1 kg.
   ============================================================================= */

(async () => {
  'use strict';

  const { api, esc, num, compacto, comparaSemana, forcaEstimada, REPS_PRECISAS, icone, toast, miniatura } = Corpus;

  Corpus.montarCasca({ ativa: 'evolucao.html' });
  await Corpus.exigirLogin();

  const raiz = document.getElementById('conteudo');
  const btnLimpar = document.getElementById('limpar');
  btnLimpar.insertAdjacentHTML('afterbegin', icone.lixeira);

  const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const dia = (s) => Corpus.data(s.length === 10 ? s + ' 00:00:00' : s);
  const ddmm = (d) => d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  const hora = (d) => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const intervalo = (ini, fim) => `${ddmm(dia(ini))} a ${ddmm(dia(fim))}`;
  const quando = (s) => { const d = dia(s); return `${DIAS[d.getDay()]}, ${ddmm(d)} às ${hora(d)}`; };
  const series = (n) => `${num(n)} série${Number(n) === 1 ? '' : 's'}`;
  const kg = (v) => `${num(v)} kg`;

  async function carregar() {
    const [r, rEx] = await Promise.all([api.get('evolucao.php'), api.get('cargas.php?acao=exercicios')]);
    if (!r.ok) { raiz.innerHTML = `<div class="vazio"><b>Ops!</b>${esc(r.erro)}</div>`; return; }
    render(r.dados, rEx.ok ? rEx.dados : []);
  }

  function render({ semana, semanas, grupos, ultimos }, exercicios) {
    const { atual, anterior } = semana;

    raiz.innerHTML = `
      <section>
        <div class="linha-titulo">
          <h2 class="titulo-secao">Resumo da semana</h2>
        </div>
        <div class="metricas">
          ${metrica(icone.calendario, 'var(--destaque)', num(atual.treinos), '', 'treinos concluídos',
                    comparaSemana(atual.treinos, anterior.treinos, (v) => `${num(v)} treino${v === 1 ? '' : 's'}`))}
          ${metrica(icone.peso, 'var(--ok)', num(atual.series), '', 'séries feitas',
                    comparaSemana(atual.series, anterior.series, series))}
          ${metrica(icone.fogo, 'var(--alerta)', compacto(atual.kcal), 'kcal', 'de gasto calórico estimado',
                    comparaSemana(atual.kcal, anterior.kcal, (v) => `${num(v)} kcal`))}
          ${metrica(icone.relogio, 'var(--dica)', num(atual.minutos), 'min', 'de tempo de treino',
                    comparaSemana(atual.minutos, anterior.minutos, (v) => `${num(v)} min`))}
        </div>
      </section>

      <div class="grade-2">
        <section class="card">
          <div class="grafico-cabeca"><h2>Séries por semana</h2><span>Últimas 4 semanas</span></div>
          ${graficoSemanas(semanas)}
        </section>

        <section class="card">
          <div class="grafico-cabeca"><h2>Séries por grupo muscular</h2><span>Esta semana</span></div>
          ${gruposFaixa(grupos)}
        </section>
      </div>

      <section class="card">
        <div class="grafico-cabeca">
          <h2>Evolução de carga</h2>
          <span>Carga usada em cada treino. Toque em um ponto para ver os detalhes e a força estimada.</span>
        </div>
        ${exercicios.length ? `
          <label class="sr-only" for="exercicio">Exercício</label>
          <select id="exercicio">
            ${exercicios.map((e) => `<option value="${e.id_exercicio}">${esc(e.nome)} (${e.registros} registro${e.registros > 1 ? 's' : ''})</option>`).join('')}
          </select>
          <div id="graficoCarga"></div>`
        : '<p class="ajuda">Registre cargas durante um treino para ver sua evolução aqui.</p>'}
      </section>

      <section>
        <div class="linha-titulo">
          <h2 class="titulo-secao">Últimos treinos</h2>
        </div>
        <div class="semanas-treinos">${[...semanas].reverse().map((s) => blocoSemana(s, ultimos)).join('')}</div>
      </section>`;

    const sel = raiz.querySelector('#exercicio');
    if (sel) {
      sel.addEventListener('change', () => carregarCargas(sel.value));
      carregarCargas(sel.value);
    }
  }

  function metrica(ico, cor, valor, unidade, legenda, comparacao) {
    return `
      <div class="card metrica">
        <span class="ico-caixa" style="--cor:${cor}">${ico}</span>
        <span class="num">${valor}${unidade ? `<small>${unidade}</small>` : ''}</span>
        <span class="leg">${legenda}</span>
        ${comparacao}
      </div>`;
  }

  /* Barras de séries por semana: a semana atual em destaque */
  function graficoSemanas(semanas) {
    const max = Math.max(...semanas.map((s) => s.series), 1);
    return `
      <div class="barras" role="img" aria-label="Séries por semana: ${semanas.map((s) => `Semana ${s.numero}, ${series(s.series)}`).join('; ')}">
        ${semanas.map((s) => `
          <div class="col${s.atual ? ' atual' : ''}">
            <span class="valor">${s.series ? series(s.series) : '—'}</span>
            <span class="trilho"><i style="height:${Math.max(s.series ? 4 : 0, (s.series / max) * 100)}%"></i></span>
            <span class="nome">Semana ${s.numero}</span>
            <span class="datas">${s.atual ? 'esta semana' : intervalo(s.semana_inicio, s.semana_fim)}</span>
          </div>`).join('')}
      </div>`;
  }

  /* Séries da semana de cada grupo, sobre a faixa recomendada para o nível
     (RF 10, camada 3). A semana está em andamento: abaixo da faixa aparece
     como "faltam N", não como erro. */
  function gruposFaixa({ nivel, faixa: [min, max], series: lista }) {
    const escala = Math.max(max * 1.25, ...lista.map((g) => g.series));
    const pct = (v) => `${((v / escala) * 100).toFixed(1)}%`;
    return `
      <ul class="grupos-faixa">
        ${lista.map((g) => {
          const [classe, texto] = g.series > max ? ['acima', `${g.series - max} acima da faixa`]
            : g.series >= min ? ['dentro', 'dentro da faixa']
            : g.series ? ['abaixo', `faltam ${min - g.series} para a faixa`]
            : ['abaixo', 'nenhuma série ainda'];
          return `
            <li class="${classe}">
              <div class="gf-topo"><span>${esc(g.grupo)}</span><b>${series(g.series)}</b></div>
              <div class="gf-trilho" role="img" aria-label="${esc(g.grupo)}: ${series(g.series)}, ${texto}">
                <span class="gf-faixa" style="left:${pct(min)};width:${pct(max - min)}"></span>
                <i style="width:${pct(g.series)}"></i>
              </div>
              <small>${texto}</small>
            </li>`;
        }).join('')}
      </ul>
      <p class="ajuda legenda-faixa"><span class="amostra-faixa"></span>Faixa recomendada para o nível ${esc(nivel)}: ${min} a ${max} séries por grupo na semana.</p>`;
  }

  /* Treinos de uma semana (Semana 1 = mais antiga, Semana 4 = atual) */
  function blocoSemana(s, ultimos) {
    const ini = dia(s.semana_inicio), fim = dia(s.semana_fim + ' 23:59:59');
    const lista = ultimos.filter((u) => { const d = dia(u.data_inicio); return d >= ini && d <= fim; });
    return `
      <div class="semana-bloco${s.atual ? ' atual' : ''}">
        <div class="semana-cab">
          <div>
            <h3>Semana ${s.numero}${s.atual ? ' <span class="selo-hoje">esta semana</span>' : ''}</h3>
            <small>${intervalo(s.semana_inicio, s.semana_fim)}</small>
          </div>
          <span class="semana-total">${lista.length} treino${lista.length === 1 ? '' : 's'}${lista.length ? ` · ${series(s.series)}` : ''}</span>
        </div>
        ${lista.length ? `<div class="lista-sessoes">${lista.map(linhaSessao).join('')}</div>`
          : '<p class="ajuda sem-treino">Nenhum treino finalizado nesta semana.</p>'}
      </div>`;
  }

  function linhaSessao(s) {
    return `
      <button class="linha-sessao" type="button" data-sessao="${s.id_sessao}" aria-label="Ver detalhes de ${esc(s.nome_treino)}, ${esc(quando(s.data_inicio))}">
        <span class="quando">${esc(quando(s.data_inicio))}</span>
        <span class="nome">${esc(s.nome_treino)}</span>
        <span class="valor-sessao">${icone.relogio} ${s.duracao_min ?? '—'} min</span>
        <span class="valor-sessao">${icone.peso} ${series(s.series)}</span>
        <span class="valor-sessao">${icone.fogo} ${num(s.calorias_estimadas)} kcal</span>
        <span class="ver">Ver detalhes ${icone.chevron}</span>
      </button>`;
  }

  /* ---------------------------------------------------------------------------
     Detalhe de um treino passado
     ------------------------------------------------------------------------ */
  async function abrirSessao(id) {
    const m = Corpus.abrirModal('<p class="carregando">Carregando treino…</p>', 'modal-sessao');
    const r = await api.get(`sessoes.php?acao=detalhe&id=${id}`);
    if (!r.ok) { m.el.innerHTML = `<p>${esc(r.erro)}</p><button class="btn btn-fantasma" data-fechar>Fechar</button>`; ligarFechar(m); return; }
    const s = r.dados;
    const totalSeries = s.exercicios.reduce((t, e) => t + Number(e.series_feitas), 0);

    m.el.innerHTML = `
      <div class="cabeca-painel">
        <div>
          <h2>${esc(s.nome_treino)}</h2>
          <p class="ajuda">${esc(quando(s.data_inicio))}</p>
        </div>
        <button class="btn-icone" type="button" data-fechar aria-label="Fechar">${icone.fechar}</button>
      </div>
      <div class="card indicadores">
        <div><b>${s.duracao_min ?? '—'} min</b><span>Duração</span></div>
        <div><b>${num(totalSeries)}</b><span>Séries</span></div>
        <div><b>${num(s.calorias_estimadas)}</b><span>Kcal est.</span></div>
      </div>
      ${s.exercicios.length ? `<ul class="lista-detalhe">${s.exercicios.map(exercicioFeito).join('')}</ul>`
        : '<p class="ajuda">Nenhuma carga registrada neste treino.</p>'}
      <button class="btn btn-perigo-suave btn-bloco" type="button" data-remover-sessao>${icone.lixeira} Remover treino</button>`;
    ligarFechar(m);
    m.el.querySelector('[data-remover-sessao]').addEventListener('click', () => removerSessao(s, m));
  }

  function exercicioFeito(e) {
    const forca = forcaEstimada(e.carga_utilizada, e.repeticoes_feitas);
    return `
      <li class="ex-feito">
        ${miniatura(e)}
        <div class="ex-feito-info">
          <div class="ex-feito-topo">
            <b>${esc(e.nome)}</b>
            <span class="tag">${esc(e.grupo)}</span>
          </div>
          <div class="ex-feito-numeros">
            <span><b>${num(e.carga_utilizada, 1)}</b> kg</span>
            <span><b>${e.repeticoes_feitas}</b> reps × <b>${e.series_feitas}</b> séries</span>
          </div>
          <small>${forca != null ? `Força estimada  ${kg(forca)}` : 'Sem repetições registradas'}${e.kcal != null ? ` · ${num(e.kcal)} kcal` : ''}</small>
          ${Number(e.alerta_sobrecarga) ? `<span class="nota-curta alerta">${icone.alerta} Acima do limite seguro (confirmado)</span>` : ''}
          ${e.desconfortos.map((d) => `<span class="nota-curta dor">${icone.pulso} ${esc(d.local_lesao)} · ${esc(d.tipo_desconforto)} · dor ${d.intensidade_dor}/10</span>`).join('')}
        </div>
      </li>`;
  }

  function ligarFechar(m) {
    m.el.querySelectorAll('[data-fechar]').forEach((b) => b.addEventListener('click', m.fechar));
  }

  /* Remove um treino do histórico, sempre com confirmação */
  async function removerSessao(s, m) {
    const ok = await Corpus.confirmar({
      titulo: 'Remover este treino?',
      texto: `"${esc(s.nome_treino)}" de ${esc(quando(s.data_inicio))} será apagado do histórico, junto com as cargas
              registradas nele. Esta ação não pode ser desfeita.`,
      ok: 'Remover', perigo: true,
    });
    if (!ok) return;
    const r = await api.del(`sessoes.php?id=${s.id_sessao}`);
    if (!r.ok) { toast(r.erro, 'erro'); return; }
    m.fechar();
    toast(r.mensagem);
    carregar();
  }

  btnLimpar.addEventListener('click', async () => {
    const ok = await Corpus.confirmar({
      titulo: 'Limpar todo o histórico?',
      texto: `Todos os treinos finalizados e as cargas registradas serão apagados, e a evolução volta do zero.
              Seus treinos montados em Meu Treino e os registros de desconforto continuam.
              <b>Esta ação não pode ser desfeita.</b>`,
      ok: 'Apagar histórico', perigo: true,
    });
    if (!ok) return;
    btnLimpar.disabled = true;
    const r = await api.del('sessoes.php?acao=historico');
    btnLimpar.disabled = false;
    if (!r.ok) { toast(r.erro, 'erro'); return; }
    toast(r.dados.removidos ? r.mensagem : 'Não havia treinos no histórico.');
    carregar();
  });

  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('[data-sessao]');
    if (b) abrirSessao(b.dataset.sessao);
  });

  /* ---------------------------------------------------------------------------
     Gráfico de carga por exercício (SVG desenhado na largura real da tela,
     para o texto não encolher no celular). Cada ponto é um treino e mostra a
     carga que o usuário de fato usou. A força estimada é só um cálculo, por
     isso aparece apenas no detalhe do ponto selecionado (toque/clique ou
     setas do teclado).
     ------------------------------------------------------------------------ */
  const grafico = { pts: [], sel: 0 };

  async function carregarCargas(idExercicio) {
    const alvo = raiz.querySelector('#graficoCarga');
    const r = await api.get(`cargas.php?id_exercicio=${idExercicio}`);
    if (!r.ok) { alvo.innerHTML = `<p class="ajuda">${esc(r.erro)}</p>`; return; }
    grafico.pts = r.dados.map((x) => ({
      carga: Number(x.carga_utilizada), reps: Number(x.repeticoes_feitas), series: Number(x.series_feitas),
      forca: forcaEstimada(x.carga_utilizada, x.repeticoes_feitas),
      data: Corpus.data(x.data_registro), alerta: Number(x.alerta_sobrecarga) === 1,
    }));
    grafico.sel = grafico.pts.length - 1;
    desenharCarga();
  }

  function desenharCarga() {
    const alvo = raiz.querySelector('#graficoCarga');
    const pts = grafico.pts;
    if (!alvo || !pts.length) return;

    const cargas = pts.map((p) => p.carga);
    const min = Math.min(...cargas), max = Math.max(...cargas);
    const maior = cargas.indexOf(max);
    const primeira = pts[0], ultima = pts[pts.length - 1];
    const evolucao = primeira.carga > 0 ? ((ultima.carga - primeira.carga) / primeira.carga) * 100 : 0;

    /* Destaques: o que o usuário quer saber antes de ler o gráfico */
    const resumo = `
      <div class="resumo-forca">
        <div><span>Última carga</span><b>${num(ultima.carga, 1)} kg</b><small>em ${ddmm(ultima.data)}</small></div>
        <div><span>Maior carga</span><b>${num(max, 1)} kg</b><small>em ${ddmm(pts[maior].data)}</small></div>
        <div><span>Evolução</span>
          ${pts.length > 1
            ? `<b class="${evolucao > 0.5 ? 'sobe' : evolucao < -0.5 ? 'desce' : ''}">${evolucao > 0 ? '+' : ''}${num(evolucao)}%</b><small>desde ${ddmm(primeira.data)}</small>`
            : '<b>—</b><small>registre mais treinos</small>'}
        </div>
      </div>`;

    const L = Math.max(260, alvo.clientWidth);
    const A = L < 420 ? 210 : 240;
    const M = { e: 50, d: 18, t: 30, b: 34 };
    const folga = max === min ? Math.max(2, max * 0.1) : (max - min) * 0.25;
    const y0 = Math.max(0, min - folga), y1 = max + folga;
    const x = (i) => M.e + (pts.length === 1 ? (L - M.e - M.d) / 2 : (i * (L - M.e - M.d)) / (pts.length - 1));
    const y = (v) => M.t + (1 - (v - y0) / (y1 - y0)) * (A - M.t - M.b);
    const caminho = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.carga).toFixed(1)}`).join(' ');

    /* quais pontos ganham rótulo de valor e de data, sem sobrepor */
    const sel = grafico.sel;
    const cabem = Math.max(2, Math.floor((L - M.e - M.d) / 56));
    const comRotulo = (i) => pts.length <= cabem || i === sel || i === 0 || i === pts.length - 1 || i === maior;
    const comData = (i) => pts.length <= cabem || i === 0 || i === pts.length - 1 || i === sel;
    const ancora = (i) => (pts.length > 1 && i === 0 ? 'start' : pts.length > 1 && i === pts.length - 1 ? 'end' : 'middle');

    const svg = `
      <svg width="${L}" height="${A}" viewBox="0 0 ${L} ${A}" role="img" tabindex="0"
           aria-label="Carga usada: de ${num(primeira.carga, 1)} kg para ${num(ultima.carga, 1)} kg, maior carga ${num(max, 1)} kg. Use as setas para percorrer os treinos.">
        ${[y1, (y0 + y1) / 2, y0].map((v) => `
          <line class="eixo" x1="${M.e}" x2="${L - M.d}" y1="${y(v)}" y2="${y(v)}"/>
          <text class="rot-eixo" x="${M.e - 8}" y="${y(v) + 4}" text-anchor="end">${kg(v)}</text>`).join('')}
        <line class="guia" x1="${x(sel)}" x2="${x(sel)}" y1="${M.t - 8}" y2="${A - M.b}"/>
        ${pts.length > 1 ? `<path class="area" d="${caminho} L${x(pts.length - 1)},${A - M.b} L${x(0)},${A - M.b} Z"/>` : ''}
        <path class="linha" d="${caminho}"/>
        ${pts.map((q, i) => `
          <g class="ponto${i === sel ? ' sel' : ''}${q.alerta ? ' alerta' : ''}" data-i="${i}">
            <circle class="alvo-toque" cx="${x(i)}" cy="${y(q.carga)}" r="18"/>
            ${i === maior ? `<circle class="anel-recorde" cx="${x(i)}" cy="${y(q.carga)}" r="${i === sel ? 12 : 10}"/>` : ''}
            <circle class="marca" cx="${x(i)}" cy="${y(q.carga)}" r="${i === sel ? 7 : 5}"/>
            ${comRotulo(i) ? `<text class="rot-valor" x="${x(i)}" y="${y(q.carga) - (i === maior ? 17 : 13)}" text-anchor="${ancora(i)}">${num(q.carga, 1)}</text>` : ''}
            ${comData(i) ? `<text class="rot-data" x="${x(i)}" y="${A - 10}" text-anchor="${ancora(i)}">${ddmm(q.data)}</text>` : ''}
          </g>`).join('')}
      </svg>`;

    /* Legenda só com o que aparece neste gráfico */
    const legenda = [
      '<span><i class="lg-ponto"></i>um treino</span>',
      '<span><i class="lg-recorde"></i>maior carga</span>',
      pts.some((p) => p.alerta) ? '<span><i class="lg-alerta"></i>acima do limite seguro</span>' : '',
    ].join('');

    alvo.innerHTML = `
      ${resumo}
      <div class="linha-grafico">${svg}</div>
      <div class="legenda-grafico">${legenda}</div>
      ${detalhePonto(sel)}
      <details class="explica">
        <summary>O que é a força estimada?</summary>
        <p>É uma estimativa da carga máxima que você levantaria em 1 repetição, calculada pela carga e pelas
          repetições que você fez.</p>
        <p>Ela mostra se você ficou mais forte mesmo quando a carga não muda. É só um cálculo e fica menos
          preciso acima de ${REPS_PRECISAS} repetições.</p>
      </details>`;

    const el = alvo.querySelector('svg');
    const selecionar = (i) => {
      grafico.sel = i;
      desenharCarga();
      raiz.querySelector('#graficoCarga svg').focus({ preventScroll: true });
    };
    el.addEventListener('click', (e) => {
      const g = e.target.closest('[data-i]');
      if (g) selecionar(Number(g.dataset.i));
    });
    el.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      selecionar(Math.min(pts.length - 1, Math.max(0, grafico.sel + (e.key === 'ArrowRight' ? 1 : -1))));
    });
    alvo.querySelector('details').open = grafico.explicaAberto ?? false;
    alvo.querySelector('details').addEventListener('toggle', (e) => { grafico.explicaAberto = e.target.open; });
  }

  /* Diferença em kg para o treino anterior */
  function variacao(atual, anterior) {
    const dif = Math.round((atual - anterior) * 10) / 10;
    return !dif ? '<span class="var">igual ao treino anterior</span>'
      : `<span class="var ${dif > 0 ? 'sobe' : 'desce'}">${dif > 0 ? '+' : '−'}${num(Math.abs(dif), 1)} kg em relação ao treino anterior</span>`;
  }

  /* O que foi feito no treino do ponto selecionado e, à parte, a força estimada */
  function detalhePonto(i) {
    const p = grafico.pts[i], ant = grafico.pts[i - 1];
    return `
      <div class="detalhe-ponto" aria-live="polite">
        <span class="quando">${esc(DIAS[p.data.getDay()])}, ${p.data.toLocaleDateString('pt-BR')}${i === grafico.pts.length - 1 ? ' · último treino' : ''}</span>
        <span class="valores"><b>${num(p.carga, 1)} kg</b> × ${p.reps} reps × ${p.series} séries ${ant ? variacao(p.carga, ant.carga) : ''}</span>
        ${p.forca != null ? `
          <span class="forca-ponto">
            <span>Força estimada <b> ${kg(p.forca)}</b> ${ant?.forca != null ? variacao(p.forca, ant.forca) : ''}</span>
            <small>Cálculo feito a partir da carga e das repetições${p.reps > REPS_PRECISAS ? `; com mais de ${REPS_PRECISAS} repetições fica menos preciso` : ''}.</small>
          </span>` : ''}
        ${p.alerta ? `<span class="nota-curta alerta">${icone.alerta} Acima do limite seguro (confirmado)</span>` : ''}
      </div>`;
  }

  /* Redesenha na nova largura ao girar o celular ou redimensionar a janela */
  let tRes = 0;
  window.addEventListener('resize', () => { clearTimeout(tRes); tRes = setTimeout(desenharCarga, 150); });

  carregar();
})();
