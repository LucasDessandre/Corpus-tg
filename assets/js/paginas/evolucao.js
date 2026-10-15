/* =============================================================================
   Histórico de evolução (RF 11)
   Resumo do mês, volume das últimas 4 semanas, evolução de carga por
   exercício e tabela dos últimos treinos finalizados.
   ============================================================================= */

(async () => {
  'use strict';

  const { api, esc, num, compacto, icone, toast } = Corpus;

  Corpus.montarCasca({ ativa: 'evolucao.html' });
  await Corpus.exigirLogin();

  const raiz = document.getElementById('conteudo');
  const btnExportar = document.getElementById('exportar');
  btnExportar.insertAdjacentHTML('afterbegin', icone.baixar);
  let dados = null;

  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

  async function carregar() {
    const [r, rEx] = await Promise.all([api.get('evolucao.php'), api.get('cargas.php?acao=exercicios')]);
    if (!r.ok) { raiz.innerHTML = `<div class="vazio"><b>Ops!</b>${esc(r.erro)}</div>`; return; }
    dados = r.dados;
    render(dados, rEx.ok ? rEx.dados : []);
  }

  function render({ mes, semanas, ultimos }, exercicios) {
    const nomeMes = MESES[new Date().getMonth()];

    raiz.innerHTML = `
      <section>
        <h2 class="titulo-secao">Resumo de ${nomeMes}</h2>
        <div class="metricas">
          ${metrica(icone.calendario, 'var(--destaque)', mes.treinos, '', 'treinos concluídos')}
          ${metrica(icone.peso, 'var(--ok)', mes.volume >= 1000 ? num(mes.volume / 1000, 1) : num(mes.volume), mes.volume >= 1000 ? 't' : 'kg', 'de carga total movida')}
          ${metrica(icone.fogo, 'var(--alerta)', compacto(mes.kcal), 'kcal', 'de gasto calórico estimado')}
        </div>
      </section>

      <div class="grade-2">
        <section class="card">
          <div class="grafico-cabeca"><h2>Volume de treino</h2><span>Últimas 4 semanas</span></div>
          ${graficoSemanas(semanas)}
        </section>

        <section class="card">
          <div class="grafico-cabeca"><h2>Carga por exercício</h2><span>Progressão registrada</span></div>
          ${exercicios.length ? `
            <label class="sr-only" for="exercicio">Exercício</label>
            <select id="exercicio">
              ${exercicios.map((e) => `<option value="${e.id_exercicio}">${esc(e.nome)} (${e.registros} registro${e.registros > 1 ? 's' : ''})</option>`).join('')}
            </select>
            <div class="linha-grafico" id="linhaCarga" style="margin-top:18px"></div>`
          : '<p class="ajuda">Registre cargas durante um treino para ver sua progressão aqui.</p>'}
        </section>
      </div>

      <section>
        <h2 class="titulo-secao">Últimos treinos</h2>
        ${ultimos.length ? tabela(ultimos)
          : '<div class="vazio"><b>Nenhum registro de atividade encontrado.</b>Finalize um treino para começar seu histórico.</div>'}
      </section>`;

    const sel = raiz.querySelector('#exercicio');
    if (sel) {
      sel.addEventListener('change', () => carregarCargas(sel.value));
      carregarCargas(sel.value);
    }
  }

  function metrica(ico, cor, valor, unidade, legenda) {
    return `
      <div class="card metrica">
        <span class="ico-caixa" style="--cor:${cor}">${ico}</span>
        <span class="num">${valor}${unidade ? `<small>${unidade}</small>` : ''}</span>
        <span class="leg">${legenda}</span>
      </div>`;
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
            <span class="nome">${s.rotulo === 'Atual' ? 'Esta semana' : s.rotulo.replace('Sem', 'Semana')}</span>
          </div>`).join('')}
      </div>`;
  }

  function tabela(ultimos) {
    return `
      <div class="card tabela-caixa">
        <table class="tabela">
          <thead>
            <tr><th>Data</th><th>Treino</th><th class="num-col">Duração</th><th class="num-col">Volume</th><th class="num-col">Calorias</th><th>Status</th></tr>
          </thead>
          <tbody>
            ${ultimos.map((s) => `
              <tr>
                <td class="data">${esc(Corpus.dataRelativa(s.data_inicio))}</td>
                <td class="principal">${esc(s.nome_treino)}</td>
                <td class="num-col" data-rotulo="Duração">${s.duracao_min ?? '—'} min</td>
                <td class="num-col" data-rotulo="Volume">${num(s.volume_total)} kg</td>
                <td class="num-col" data-rotulo="Calorias">${num(s.calorias_estimadas)} kcal</td>
                <td class="status"><span class="selo-ok">Finalizado</span></td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>`;
  }

  /* Linha de evolução de carga de um exercício (SVG puro) */
  async function carregarCargas(idExercicio) {
    const alvo = raiz.querySelector('#linhaCarga');
    const r = await api.get(`cargas.php?id_exercicio=${idExercicio}`);
    if (!r.ok) { alvo.innerHTML = `<p class="ajuda">${esc(r.erro)}</p>`; return; }
    const pts = r.dados.map((x) => ({ carga: Number(x.carga_utilizada), data: Corpus.data(x.data_registro), alerta: Number(x.alerta_sobrecarga) === 1 }));

    const L = 420, A = 170, M = { e: 36, d: 12, t: 12, b: 24 };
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
  btnExportar.addEventListener('click', () => {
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
