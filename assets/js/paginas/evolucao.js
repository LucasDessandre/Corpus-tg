/* =============================================================================
   Histórico de evolução (RF 11)
   Resumo do mês, volume das últimas 4 semanas, evolução de carga por
   exercício e últimos treinos finalizados.
   ============================================================================= */

(async () => {
  'use strict';

  const { api, esc, num, compacto, icone, toast } = Corpus;

  Corpus.montarCasca({
    ativa: 'evolucao.html',
    acoes: `<button class="btn-icone" id="exportar" aria-label="Baixar histórico em planilha (CSV)">${icone.baixar}</button>`,
  });

  await Corpus.exigirLogin();
  const raiz = document.getElementById('conteudo');
  let dados = null;

  async function carregar() {
    const [r, rEx] = await Promise.all([api.get('evolucao.php'), api.get('cargas.php?acao=exercicios')]);
    if (!r.ok) { raiz.innerHTML = `<div class="vazio"><b>Ops!</b>${esc(r.erro)}</div>`; return; }
    dados = r.dados;
    render(dados, rEx.ok ? rEx.dados : []);
  }

  function render({ mes, semanas, ultimos }, exercicios) {
    raiz.innerHTML = `
      <section>
        <h1 class="rotulo">Resumo mensal</h1>
        <div class="duas-colunas">
          <div class="card metrica">
            <span class="ico" aria-hidden="true">🏋️</span>
            <span class="num">${mes.treinos} <small>treino${mes.treinos === 1 ? '' : 's'}</small></span>
            <span class="leg">Concluídos</span>
          </div>
          <div class="card metrica">
            <span class="ico" aria-hidden="true">🔥</span>
            <span class="num">${compacto(mes.kcal)} <small>kcal</small></span>
            <span class="leg">Gasto est.</span>
          </div>
        </div>
      </section>

      <section class="card">
        <div class="grafico-cabeca"><h2>Volume de treino</h2><span>Últimas 4 semanas</span></div>
        ${graficoSemanas(semanas)}
      </section>

      <section class="card">
        <div class="grafico-cabeca"><h2>Carga por exercício</h2></div>
        ${exercicios.length ? `
          <label class="sr-only" for="exercicio">Exercício</label>
          <select id="exercicio">
            ${exercicios.map((e) => `<option value="${e.id_exercicio}">${esc(e.nome)} (${e.registros})</option>`).join('')}
          </select>
          <div class="linha-grafico" id="linhaCarga" style="margin-top:16px"></div>`
        : '<p class="ajuda">Registre cargas durante um treino para ver sua progressão aqui.</p>'}
      </section>

      <section>
        <h2 class="rotulo">Últimos registros</h2>
        <div class="lista-treino">
          ${ultimos.length ? ultimos.map(sessaoHTML).join('')
            : '<div class="vazio"><b>Nenhum registro de atividade encontrado.</b>Finalize um treino para começar seu histórico.</div>'}
        </div>
      </section>`;

    const sel = raiz.querySelector('#exercicio');
    if (sel) {
      sel.addEventListener('change', () => carregarCargas(sel.value));
      carregarCargas(sel.value);
    }
  }

  /* Barras de volume semanal: a semana atual em destaque */
  function graficoSemanas(semanas) {
    const max = Math.max(...semanas.map((s) => s.volume), 1);
    return `
      <div class="barras" role="img" aria-label="Volume de treino semanal: ${semanas.map((s) => `${s.rotulo} ${num(s.volume)} kg`).join(', ')}">
        ${semanas.map((s, i) => `
          <div class="col${i === semanas.length - 1 ? ' atual' : ''}">
            <span class="valor">${s.volume ? compacto(s.volume) + ' kg' : '—'}</span>
            <span class="trilho"><i style="height:${Math.max(s.volume ? 4 : 0, (s.volume / max) * 100)}%"></i></span>
            <span class="nome">${s.rotulo}</span>
          </div>`).join('')}
      </div>`;
  }

  function sessaoHTML(s) {
    return `
      <article class="card sessao">
        <div class="sessao-topo">
          <div><small>${esc(Corpus.dataRelativa(s.data_inicio))}</small><h3>${esc(s.nome_treino)}</h3></div>
          <span class="selo-ok">Finalizado</span>
        </div>
        <div class="sessao-dados">
          <span>${icone.relogio} ${s.duracao_min ?? '—'} min</span>
          <span>${icone.peso} ${num(s.volume_total)} kg</span>
          <span>🔥 ${num(s.calorias_estimadas)} kcal</span>
        </div>
      </article>`;
  }

  /* Linha de evolução de carga de um exercício (SVG puro) */
  async function carregarCargas(idExercicio) {
    const alvo = raiz.querySelector('#linhaCarga');
    const r = await api.get(`cargas.php?id_exercicio=${idExercicio}`);
    if (!r.ok) { alvo.innerHTML = `<p class="ajuda">${esc(r.erro)}</p>`; return; }
    const pts = r.dados.map((x) => ({ carga: Number(x.carga_utilizada), data: Corpus.data(x.data_registro), alerta: Number(x.alerta_sobrecarga) === 1 }));

    const L = 320, A = 130, M = { e: 34, d: 10, t: 12, b: 22 };
    const cargas = pts.map((p) => p.carga);
    const min = Math.min(...cargas), max = Math.max(...cargas);
    const folga = max === min ? Math.max(1, max * 0.1) : (max - min) * 0.15;
    const y0 = Math.max(0, min - folga), y1 = max + folga;
    const x = (i) => M.e + (pts.length === 1 ? (L - M.e - M.d) / 2 : (i * (L - M.e - M.d)) / (pts.length - 1));
    const y = (v) => M.t + (1 - (v - y0) / (y1 - y0)) * (A - M.t - M.b);
    const caminho = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.carga).toFixed(1)}`).join(' ');
    const fmtData = (d) => d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

    const primeira = cargas[0], ultima = cargas[cargas.length - 1];
    const variacao = primeira > 0 ? ((ultima - primeira) / primeira) * 100 : 0;

    alvo.innerHTML = `
      <svg viewBox="0 0 ${L} ${A}" role="img" aria-label="Evolução de carga: de ${num(primeira, 1)} kg para ${num(ultima, 1)} kg">
        ${[y1, (y0 + y1) / 2, y0].map((v) => `
          <line class="eixo" x1="${M.e}" x2="${L - M.d}" y1="${y(v)}" y2="${y(v)}"/>
          <text x="${M.e - 6}" y="${y(v) + 4}" text-anchor="end">${num(v)}</text>`).join('')}
        ${pts.length > 1 ? `<path class="area" d="${caminho} L${x(pts.length - 1)},${A - M.b} L${x(0)},${A - M.b} Z"/>` : ''}
        <path class="linha" d="${caminho}"/>
        ${pts.map((p, i) => `<circle class="${p.alerta ? 'alerta' : ''}" cx="${x(i)}" cy="${y(p.carga)}" r="4"><title>${fmtData(p.data)}: ${num(p.carga, 1)} kg${p.alerta ? ' (manteve após alerta)' : ''}</title></circle>`).join('')}
        <text x="${x(0)}" y="${A - 4}" text-anchor="${pts.length > 1 ? 'start' : 'middle'}">${fmtData(pts[0].data)}</text>
        ${pts.length > 1 ? `<text x="${x(pts.length - 1)}" y="${A - 4}" text-anchor="end">${fmtData(pts[pts.length - 1].data)}</text>` : ''}
      </svg>
      <div class="resumo-linha">
        <span>Atual: <b>${num(ultima, 1)} kg</b></span>
        <span>Variação: <b style="color:${variacao >= 0 ? 'var(--ok)' : 'var(--alerta)'}">${variacao >= 0 ? '+' : ''}${num(variacao, 1)}%</b></span>
        <span>${pts.length} registro${pts.length > 1 ? 's' : ''}</span>
      </div>`;
  }

  /* Exporta os últimos treinos em CSV (abre no Excel) */
  document.getElementById('exportar').addEventListener('click', () => {
    if (!dados?.ultimos.length) { toast('Nenhum registro de atividade encontrado.', 'erro'); return; }
    const linhas = [['Data', 'Treino', 'Duração (min)', 'Volume (kg)', 'Calorias (kcal)']]
      .concat(dados.ultimos.map((s) => [s.data_inicio, s.nome_treino, s.duracao_min, s.volume_total, s.calorias_estimadas]));
    const csv = linhas.map((l) => l.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(';')).join('\r\n');
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `corpus-historico-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  carregar();
})();
