/* =============================================================================
   Histórico de evolução (RF 11)
   Resumo da semana (comparado com a anterior), volume das últimas 4 semanas,
   evolução de carga por exercício e os treinos das últimas 4 semanas,
   agrupados de Semana 1 (a mais antiga) a Semana 4 (a atual). Cada treino
   abre o detalhe com carga, repetições e séries de cada exercício.
   ============================================================================= */

(async () => {
  'use strict';

  const { api, esc, num, compacto, icone, toast, miniatura } = Corpus;

  Corpus.montarCasca({ ativa: 'evolucao.html' });
  await Corpus.exigirLogin();

  const raiz = document.getElementById('conteudo');
  const btnExportar = document.getElementById('exportar');
  btnExportar.insertAdjacentHTML('afterbegin', icone.baixar);
  const btnLimpar = document.getElementById('limpar');
  btnLimpar.insertAdjacentHTML('afterbegin', icone.lixeira);
  let dados = null;

  const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const dia = (s) => Corpus.data(s.length === 10 ? s + ' 00:00:00' : s);
  const ddmm = (d) => d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  const hora = (d) => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const intervalo = (ini, fim) => `${ddmm(dia(ini))} a ${ddmm(dia(fim))}`;
  const quando = (s) => { const d = dia(s); return `${DIAS[d.getDay()]}, ${ddmm(d)} às ${hora(d)}`; };
  const peso = (kg) => (kg >= 1000 ? `${num(kg / 1000, 1)} t` : `${num(kg)} kg`);

  async function carregar() {
    const [r, rEx] = await Promise.all([api.get('evolucao.php'), api.get('cargas.php?acao=exercicios')]);
    if (!r.ok) { raiz.innerHTML = `<div class="vazio"><b>Ops!</b>${esc(r.erro)}</div>`; return; }
    dados = r.dados;
    render(dados, rEx.ok ? rEx.dados : []);
  }

  function render({ semana, semanas, ultimos }, exercicios) {
    const { atual, anterior } = semana;

    raiz.innerHTML = `
      <section>
        <div class="linha-titulo">
          <h2 class="titulo-secao">Resumo da semana</h2>
        </div>
        <div class="metricas">
          ${metrica(icone.calendario, 'var(--destaque)', num(atual.treinos), '', 'treinos concluídos', atual.treinos - anterior.treinos, (v) => num(Math.abs(v)))}
          ${metrica(icone.peso, 'var(--ok)', atual.volume >= 1000 ? num(atual.volume / 1000, 1) : num(atual.volume), atual.volume >= 1000 ? 't' : 'kg',
                    'de carga total movida', atual.volume - anterior.volume, (v) => peso(Math.abs(v)))}
          ${metrica(icone.fogo, 'var(--alerta)', compacto(atual.kcal), 'kcal', 'de gasto calórico estimado', atual.kcal - anterior.kcal, (v) => `${num(Math.abs(v))} kcal`)}
          ${metrica(icone.relogio, 'var(--dica)', num(atual.minutos), 'min', 'de tempo de treino', atual.minutos - anterior.minutos, (v) => `${num(Math.abs(v))} min`)}
        </div>
      </section>

      <div class="grade-2">
        <section class="card">
          <div class="grafico-cabeca"><h2>Volume de treino</h2><span>Últimas 4 semanas</span></div>
          ${graficoSemanas(semanas)}
        </section>

        <section class="card">
          <div class="grafico-cabeca"><h2>Carga por exercício</h2><span>Toque em um ponto para ver os detalhes</span></div>
          ${exercicios.length ? `
            <label class="sr-only" for="exercicio">Exercício</label>
            <select id="exercicio">
              ${exercicios.map((e) => `<option value="${e.id_exercicio}">${esc(e.nome)} (${e.registros} registro${e.registros > 1 ? 's' : ''})</option>`).join('')}
            </select>
            <div class="linha-grafico" id="linhaCarga"></div>`
          : '<p class="ajuda">Registre cargas durante um treino para ver sua progressão aqui.</p>'}
        </section>
      </div>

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

  function metrica(ico, cor, valor, unidade, legenda, dif, fmt) {
    const delta = !dif ? '<span class="delta igual">igual à semana anterior</span>'
      : `<span class="delta ${dif > 0 ? 'sobe' : 'desce'}">${dif > 0 ? '+' : '−'}${fmt(dif)} vs. semana anterior</span>`;
    return `
      <div class="card metrica">
        <span class="ico-caixa" style="--cor:${cor}">${ico}</span>
        <span class="num">${valor}${unidade ? `<small>${unidade}</small>` : ''}</span>
        <span class="leg">${legenda}</span>
        ${delta}
      </div>`;
  }

  /* Barras de volume semanal: a semana atual em destaque */
  function graficoSemanas(semanas) {
    const max = Math.max(...semanas.map((s) => s.volume), 1);
    return `
      <div class="barras" role="img" aria-label="Volume de treino semanal: ${semanas.map((s) => `Semana ${s.numero} ${num(s.volume)} kg`).join(', ')}">
        ${semanas.map((s) => `
          <div class="col${s.atual ? ' atual' : ''}">
            <span class="valor">${s.volume ? peso(s.volume) : '—'}</span>
            <span class="trilho"><i style="height:${Math.max(s.volume ? 4 : 0, (s.volume / max) * 100)}%"></i></span>
            <span class="nome">Semana ${s.numero}</span>
            <span class="datas">${s.atual ? 'esta semana' : intervalo(s.semana_inicio, s.semana_fim)}</span>
          </div>`).join('')}
      </div>`;
  }

  /* Treinos de uma semana (Semana 1 = mais antiga, Semana 4 = atual) */
  function blocoSemana(s, ultimos) {
    const ini = dia(s.semana_inicio), fim = dia(s.semana_fim + ' 23:59:59');
    const lista = ultimos.filter((u) => { const d = dia(u.data_inicio); return d >= ini && d <= fim; });
    const volume = lista.reduce((t, u) => t + Number(u.volume_total), 0);
    return `
      <div class="semana-bloco${s.atual ? ' atual' : ''}">
        <div class="semana-cab">
          <div>
            <h3>Semana ${s.numero}${s.atual ? ' <span class="selo-hoje">esta semana</span>' : ''}</h3>
            <small>${intervalo(s.semana_inicio, s.semana_fim)}</small>
          </div>
          <span class="semana-total">${lista.length} treino${lista.length === 1 ? '' : 's'}${lista.length ? ` · ${peso(volume)}` : ''}</span>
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
        <span class="valor-sessao">${icone.peso} ${num(s.volume_total)} kg</span>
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
        <div><b>${num(s.volume_total)}</b><span>Kg movidos</span></div>
        <div><b>${num(s.calorias_estimadas)}</b><span>Kcal est.</span></div>
      </div>
      ${s.exercicios.length ? `<ul class="lista-detalhe">${s.exercicios.map(exercicioFeito).join('')}</ul>`
        : '<p class="ajuda">Nenhuma carga registrada neste treino.</p>'}
      <button class="btn btn-perigo-suave btn-bloco" type="button" data-remover-sessao>${icone.lixeira} Remover treino</button>`;
    ligarFechar(m);
    m.el.querySelector('[data-remover-sessao]').addEventListener('click', () => removerSessao(s, m));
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

  function exercicioFeito(e) {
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
          <small>Volume ${num(e.volume)} kg${e.kcal != null ? ` · ${num(e.kcal)} kcal` : ''}</small>
          ${Number(e.alerta_sobrecarga) ? `<span class="nota-curta alerta">${icone.alerta} Acima do limite seguro (confirmado)</span>` : ''}
          ${e.desconfortos.map((d) => `<span class="nota-curta dor">${icone.pulso} ${esc(d.local_lesao)} · ${esc(d.tipo_desconforto)} · dor ${d.intensidade_dor}/10</span>`).join('')}
        </div>
      </li>`;
  }

  function ligarFechar(m) {
    m.el.querySelectorAll('[data-fechar]').forEach((b) => b.addEventListener('click', m.fechar));
  }

  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('[data-sessao]');
    if (b) abrirSessao(b.dataset.sessao);
  });

  /* ---------------------------------------------------------------------------
     Gráfico de carga por exercício (SVG desenhado na largura real da tela,
     para o texto não encolher no celular). Toque/clique ou setas do teclado
     selecionam um ponto; o detalhe aparece logo abaixo.
     ------------------------------------------------------------------------ */
  const grafico = { pts: [], sel: 0 };

  async function carregarCargas(idExercicio) {
    const alvo = raiz.querySelector('#linhaCarga');
    const r = await api.get(`cargas.php?id_exercicio=${idExercicio}`);
    if (!r.ok) { alvo.innerHTML = `<p class="ajuda">${esc(r.erro)}</p>`; return; }
    grafico.pts = r.dados.map((x) => ({
      carga: Number(x.carga_utilizada), reps: Number(x.repeticoes_feitas), series: Number(x.series_feitas),
      data: Corpus.data(x.data_registro), alerta: Number(x.alerta_sobrecarga) === 1,
    }));
    grafico.sel = grafico.pts.length - 1;
    desenharLinha();
  }

  function desenharLinha() {
    const alvo = raiz.querySelector('#linhaCarga');
    const pts = grafico.pts;
    if (!alvo || !pts.length) return;

    const L = Math.max(260, alvo.clientWidth);
    const A = L < 420 ? 210 : 230;
    const M = { e: 46, d: 18, t: 30, b: 34 };
    const cargas = pts.map((p) => p.carga);
    const min = Math.min(...cargas), max = Math.max(...cargas);
    const folga = max === min ? Math.max(2, max * 0.1) : (max - min) * 0.2;
    const y0 = Math.max(0, min - folga), y1 = max + folga;
    const x = (i) => M.e + (pts.length === 1 ? (L - M.e - M.d) / 2 : (i * (L - M.e - M.d)) / (pts.length - 1));
    const y = (v) => M.t + (1 - (v - y0) / (y1 - y0)) * (A - M.t - M.b);
    const caminho = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.carga).toFixed(1)}`).join(' ');

    /* quais pontos ganham rótulo de valor e de data, sem sobrepor */
    const cabem = Math.max(2, Math.floor((L - M.e - M.d) / 56));
    const comRotulo = (i) => pts.length <= cabem || i === grafico.sel || i === 0 || i === pts.length - 1
      || pts[i].carga === max;
    const comData = (i) => pts.length <= cabem || i === 0 || i === pts.length - 1 || i === grafico.sel;

    const sel = grafico.sel;
    const p = pts[sel];
    const primeira = cargas[0], ultima = cargas[cargas.length - 1];
    const variacao = primeira > 0 ? ((ultima - primeira) / primeira) * 100 : 0;

    alvo.innerHTML = `
      <svg width="${L}" height="${A}" viewBox="0 0 ${L} ${A}" role="img" tabindex="0"
           aria-label="Evolução de carga: de ${num(primeira, 1)} kg para ${num(ultima, 1)} kg. Use as setas para percorrer os registros.">
        ${[y1, (y0 + y1) / 2, y0].map((v) => `
          <line class="eixo" x1="${M.e}" x2="${L - M.d}" y1="${y(v)}" y2="${y(v)}"/>
          <text class="rot-eixo" x="${M.e - 8}" y="${y(v) + 4}" text-anchor="end">${num(v)} kg</text>`).join('')}
        <line class="guia" x1="${x(sel)}" x2="${x(sel)}" y1="${M.t - 8}" y2="${A - M.b}"/>
        ${pts.length > 1 ? `<path class="area" d="${caminho} L${x(pts.length - 1)},${A - M.b} L${x(0)},${A - M.b} Z"/>` : ''}
        <path class="linha" d="${caminho}"/>
        ${pts.map((q, i) => `
          <g class="ponto${i === sel ? ' sel' : ''}${q.alerta ? ' alerta' : ''}" data-i="${i}">
            <circle class="alvo-toque" cx="${x(i)}" cy="${y(q.carga)}" r="18"/>
            <circle class="marca" cx="${x(i)}" cy="${y(q.carga)}" r="${i === sel ? 7 : 5}"/>
            ${comRotulo(i) ? `<text class="rot-valor" x="${x(i)}" y="${y(q.carga) - 13}" text-anchor="middle">${num(q.carga, 1)}</text>` : ''}
            ${comData(i) ? `<text class="rot-data" x="${x(i)}" y="${A - 10}" text-anchor="${pts.length > 1 && i === 0 ? 'start' : pts.length > 1 && i === pts.length - 1 ? 'end' : 'middle'}">${ddmm(q.data)}</text>` : ''}
          </g>`).join('')}
      </svg>
      <div class="detalhe-ponto" aria-live="polite">
        <span class="quando">${esc(DIAS[p.data.getDay()])}, ${p.data.toLocaleDateString('pt-BR')}</span>
        <span class="valores"><b>${num(p.carga, 1)} kg</b> · ${p.reps} reps × ${p.series} séries · volume ${num(p.carga * p.reps * p.series)} kg</span>
        ${p.alerta ? `<span class="nota-curta alerta">${icone.alerta} Acima do limite seguro (confirmado)</span>` : ''}
      </div>
      <div class="resumo-linha">
        <span>Atual: <b>${num(ultima, 1)} kg</b></span>
        <span>Variação: <b style="color:${variacao >= 0 ? 'var(--ok)' : 'var(--alerta)'}">${variacao >= 0 ? '+' : ''}${num(variacao, 1)}%</b></span>
        <span>Registro <b>${sel + 1}</b> de ${pts.length}</span>
      </div>`;

    const svg = alvo.querySelector('svg');
    svg.addEventListener('click', (e) => {
      const g = e.target.closest('[data-i]');
      if (!g) return;
      grafico.sel = Number(g.dataset.i);
      desenharLinha();
      raiz.querySelector('#linhaCarga svg').focus({ preventScroll: true });
    });
    svg.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      grafico.sel = Math.min(pts.length - 1, Math.max(0, grafico.sel + (e.key === 'ArrowRight' ? 1 : -1)));
      desenharLinha();
      raiz.querySelector('#linhaCarga svg').focus({ preventScroll: true });
    });
  }

  /* Redesenha na nova largura ao girar o celular ou redimensionar a janela */
  let tRes = 0;
  window.addEventListener('resize', () => { clearTimeout(tRes); tRes = setTimeout(desenharLinha, 150); });

  /* Exporta os treinos das últimas 4 semanas em CSV (abre no Excel) */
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
