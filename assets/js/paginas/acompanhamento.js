/* =============================================================================
   Acompanhamento do treino em andamento
     RF 10  limite seguro em três camadas, calculado em tempo real:
            1. carga > 30% da última sessão do exercício        → janela
            2. volume semanal (VTT) do grupo muscular > 12% da base → aviso;
               ao cruzar 25%                                     → janela
            3. séries semanais do grupo acima da faixa do nível   → aviso
            Os limites vêm da API (api/_funcoes.php), que repete a validação.
     RF 9   botão "Senti dor" → registro do desconforto vinculado à carga
   ============================================================================= */

(async () => {
  'use strict';

  const { api, esc, num, icone, miniatura, toast } = Corpus;

  Corpus.montarCasca({});
  await Corpus.exigirLogin();

  const raiz = document.getElementById('conteudo');
  const btnFinalizar = document.getElementById('finalizar');
  const cronometro = document.getElementById('cronometro');
  const idSessao = Number(new URLSearchParams(location.search).get('sessao'));

  cronometro.innerHTML = `${icone.relogio}<span>00:00</span>`;
  btnFinalizar.insertAdjacentHTML('afterbegin', icone.bandeira);

  let sessao = null;

  /* ---------------------------------------------------------------------------
     Carregamento
     ------------------------------------------------------------------------ */
  function semSessao(titulo, texto, link, rotulo) {
    document.querySelector('.cabecalho-acoes').hidden = true;
    raiz.innerHTML = `<div class="vazio"><b>${titulo}</b>${texto}<br><a class="btn btn-primario" href="${link}">${rotulo}</a></div>`;
  }

  async function carregar() {
    if (!idSessao) { location.replace('meu-treino.html'); return; }
    const r = await api.get(`sessoes.php?id=${idSessao}`);
    if (!r.ok) { semSessao('Treino não encontrado', esc(r.erro), 'index.html', 'Voltar ao início'); return; }
    sessao = r.dados;

    if (sessao.status !== 'Em andamento') {
      semSessao('Este treino já foi finalizado', 'Confira o resultado na página de evolução.', 'evolucao.html', 'Ver evolução');
      return;
    }

    document.getElementById('titulo').textContent = sessao.nome_treino;
    iniciarCronometro(sessao.segundos_decorridos);
    render();
    atualizarCards();
    btnFinalizar.disabled = false;
  }

  function render() {
    const L = sessao.limites;
    raiz.innerHTML = `
      <div class="card dica-seguranca">
        <span class="ico-caixa" style="--cor:var(--alerta)">${icone.escudo}</span>
        <p><b>Progressão segura:</b> o Corpus avisa quando a carga sobe mais de ${num(L.carga)}% em relação à última sessão,
          quando o volume semanal (carga × repetições × séries) de um grupo muscular passa de ${num(L.volume_aviso)}% acima
          das semanas anteriores e quando as séries da semana passam da faixa recomendada para o nível
          ${esc(L.nivel)} (${L.faixa_series[0]} a ${L.faixa_series[1]} séries por grupo).</p>
      </div>

      ${sessao.itens.length
        ? `<div class="grade-registros">${sessao.itens.map(cardHTML).join('')}</div>`
        : '<div class="vazio"><b>Treino sem exercícios</b>O treino desta sessão foi excluído ou esvaziado.</div>'}

      <button class="btn btn-secundario btn-bloco" type="button" data-finalizar>${icone.bandeira} Finalizar treino</button>`;
  }

  function cardHTML(item) {
    const ultima = item.ultima_carga?.carga_utilizada;
    const reg = item.registro;
    return `
      <article class="card registro${reg ? ' salvo' : ''}" data-id="${item.id_exercicio}">
        <div class="registro-topo">
          ${miniatura(item)}
          <div>
            <h3>${esc(item.nome)}</h3>
            <small>Meta: ${item.numero_series} × ${item.numero_repeticoes} reps · Última carga: ${ultima != null ? num(ultima, 1) + ' kg' : '—'}</small>
          </div>
          <button class="btn-dor" type="button" data-dor>${icone.alerta} Senti dor</button>
        </div>
        <div class="registro-campos">
          <div class="campo">
            <label for="carga-${item.id_exercicio}">Carga (kg)</label>
            <input type="number" id="carga-${item.id_exercicio}" data-carga inputmode="decimal" min="0" max="1000" step="0.5"
                   placeholder="${ultima != null ? num(ultima, 1) : '0'}" value="${reg ? reg.carga_utilizada : ''}">
          </div>
          <div class="campo">
            <label for="reps-${item.id_exercicio}">Reps feitas</label>
            <input type="number" id="reps-${item.id_exercicio}" data-reps inputmode="numeric" min="0" max="200"
                   value="${reg ? reg.repeticoes_feitas : item.numero_repeticoes}">
          </div>
          <button class="btn btn-primario btn-salvar" type="button" data-salvar>${rotuloSalvar(!!reg)}</button>
        </div>
        <p class="info-volume" data-info></p>
        <ul class="avisos-carga" data-aviso hidden></ul>
      </article>`;
  }

  const rotuloSalvar = (salvo) => `${icone.check} ${salvo ? 'Salvo' : 'Salvar'}`;
  const itemDoCard = (card) => sessao.itens.find((i) => i.id_exercicio === Number(card.dataset.id));

  /* ---------------------------------------------------------------------------
     Cronômetro
     ------------------------------------------------------------------------ */
  function iniciarCronometro(segundosIniciais) {
    const el = cronometro.querySelector('span');
    const inicio = Date.now() - segundosIniciais * 1000;
    const tique = () => {
      const s = Math.floor((Date.now() - inicio) / 1000);
      const h = Math.floor(s / 3600);
      const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
      const ss = String(s % 60).padStart(2, '0');
      el.textContent = h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
    };
    tique();
    setInterval(tique, 1000);
  }

  /* ---------------------------------------------------------------------------
     RF 10 — limite seguro, calculado em tempo real
     Mesmas regras de api/_funcoes.php (analisarVolume / nivelVolume).
     ------------------------------------------------------------------------ */
  const grupoDe = (item) => sessao.volume_grupos.find((g) => g.id_grupo_muscular === item.id_grupo_muscular);
  const vttRegistro = (item) => item.registro
    ? item.registro.carga_utilizada * item.registro.repeticoes_feitas * (item.registro.series_feitas ?? item.numero_series)
    : 0;
  const seriesRegistro = (item) => (item.registro ? (item.registro.series_feitas ?? item.numero_series) : 0);

  /* Camada 1: percentual de aumento da carga sobre a última sessão (ou null) */
  function aumentoCarga(item, carga) {
    const ultima = item.ultima_carga?.carga_utilizada;
    if (!ultima || ultima <= 0 || !(carga > 0)) return null;
    const a = ((carga - ultima) / ultima) * 100;
    return a > sessao.limites.carga ? a : null;
  }

  /* Camadas 2 e 3: volume e séries da semana do grupo, com o valor digitado.
     preenchido = há carga digitada (0 vale, para exercícios com o peso do corpo). */
  function analisarVolume(item, carga, reps, preenchido = true) {
    const g = grupoDe(item);
    const L = sessao.limites;
    const outrosDaSessao = sessao.itens.filter((i) => i !== item && i.id_grupo_muscular === item.id_grupo_muscular);
    const vttSessao = outrosDaSessao.reduce((s, i) => s + vttRegistro(i), 0);
    const seriesSessao = outrosDaSessao.reduce((s, i) => s + seriesRegistro(i), 0);
    const conta = preenchido && reps > 0;

    const antes = g.volume_outras + vttSessao + vttRegistro(item);
    const depois = g.volume_outras + vttSessao + (conta ? carga * reps * item.numero_series : 0);
    const series = g.series_outras + seriesSessao + (conta ? item.numero_series : 0);

    let nivel = 'ok', pct = null;
    if (g.volume_base > 0) {
      const pAntes = (antes / g.volume_base - 1) * 100;
      pct = (depois / g.volume_base - 1) * 100;
      if (pct > L.volume_janela && pAntes <= L.volume_janela) nivel = 'janela';
      else if (pct > L.volume_aviso) nivel = 'aviso';
    }
    return {
      grupo: g.grupo, base: g.volume_base, semana: depois, pct, nivel,
      series, faixa: L.faixa_series, acima: series > L.faixa_series[1],
    };
  }

  function analisar(item, carga, reps, preenchido = true) {
    return { carga: aumentoCarga(item, carga), volume: analisarVolume(item, carga, reps, preenchido) };
  }

  /* Linha informativa e avisos discretos de um cartão */
  function atualizarCard(card) {
    const item = itemDoCard(card);
    const campo = card.querySelector('[data-carga]').value;
    const carga = campo === '' ? 0 : Number(campo);
    const reps = Number(card.querySelector('[data-reps]').value) || 0;
    const a = analisar(item, carga, reps, campo !== '');
    const v = a.volume;
    const L = sessao.limites;
    const mostraPct = v.pct !== null && v.semana > 0;

    card.querySelector('[data-info]').innerHTML =
      `<b>${esc(v.grupo)}</b> nesta semana: ${num(v.semana)} kg de volume` +
      (v.base > 0 ? ` (base ${num(v.base)} kg${mostraPct ? `, ${v.pct >= 0 ? '+' : ''}${num(v.pct)}%` : ''})` : ' (sem semana anterior para comparar)') +
      ` · ${v.series} séries (faixa ${v.faixa[0]}–${v.faixa[1]})`;

    const avisos = [];
    if (a.carga !== null) {
      avisos.push(`Carga ${num(a.carga)}% acima da última sessão (limite ${num(L.carga)}%).`);
    }
    if (v.pct !== null && v.pct > L.volume_aviso) {
      avisos.push(`Volume semanal de ${esc(v.grupo)} ${num(v.pct)}% acima da base (aviso a partir de ${num(L.volume_aviso)}%; confirmação acima de ${num(L.volume_janela)}%).`);
    }
    if (v.acima) {
      avisos.push(`${v.series} séries de ${esc(v.grupo)} nesta semana, acima da faixa recomendada para o nível ${esc(L.nivel)} (${v.faixa[0]}–${v.faixa[1]}).`);
    }
    const lista = card.querySelector('[data-aviso]');
    lista.hidden = !avisos.length;
    lista.innerHTML = avisos.map((t) => `<li>${icone.alerta}<span>${t}</span></li>`).join('');
  }

  /* Salvar um exercício muda o volume dos outros do mesmo grupo */
  function atualizarCards() {
    raiz.querySelectorAll('.registro').forEach(atualizarCard);
  }

  raiz.addEventListener('input', (e) => {
    const card = e.target.closest('.registro');
    if (!card) return;
    card.classList.remove('salvo');
    card.querySelector('[data-salvar]').innerHTML = rotuloSalvar(false);
    atualizarCard(card);
  });

  /* Janela de confirmação (cenário alternativo A) com os motivos */
  function alertaSobrecarga(motivos) {
    return new Promise((resolve) => {
      let escolha = 'reduzir';
      const m = Corpus.abrirModal(`
        <h2>${icone.alerta} Aumento acima do limite seguro</h2>
        <ul class="motivos">${motivos.map((t) => `<li>${t}</li>`).join('')}</ul>
        <p><b>Aviso:</b> aumentos bruscos de carga ou de volume são a principal causa de lesões articulares e tendinopatias. Recomendamos uma progressão gradual.</p>
        <div class="acoes">
          <button class="btn btn-fantasma" data-r="reduzir" autofocus>Vou reduzir</button>
          <button class="btn btn-primario" data-r="manter">Manter carga</button>
        </div>`, 'modal-alerta');
      m.el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-r]');
        if (!b) return;
        escolha = b.dataset.r;
        m.fechar();
      });
      m.fundo.addEventListener('fechado', () => resolve(escolha));
    });
  }

  async function salvar(card, confirmar = false) {
    const item = itemDoCard(card);
    const inputCarga = card.querySelector('[data-carga]');
    const carga = inputCarga.value === '' ? NaN : Number(inputCarga.value);
    const reps = Number(card.querySelector('[data-reps]').value);

    if (!(carga >= 0)) { toast('Informe a carga utilizada.', 'erro'); inputCarga.focus(); return; }
    if (!(reps >= 0)) { toast('Informe as repetições feitas.', 'erro'); return; }

    /* Cenário alternativo A: aumento acima do limite → confirmação antes de salvar */
    if (!confirmar) {
      const a = analisar(item, carga, reps);
      const motivos = motivosJanela(a.carga, a.volume);
      if (motivos.length) {
        if (!(await confirmarSobrecarga(card, item, motivos, a.carga !== null))) return;
        confirmar = true;
      }
    }

    const botao = card.querySelector('[data-salvar]');
    botao.disabled = true;
    const r = await api.post('cargas.php', {
      id_sessao: idSessao, id_exercicio: item.id_exercicio,
      carga_utilizada: carga, repeticoes_feitas: reps, confirmar_sobrecarga: confirmar,
    });
    botao.disabled = false;

    if (!r.ok) {
      /* A API repete a validação: se o alerta passou batido aqui (por exemplo,
         outro treino salvo em paralelo), ela devolve 409 com os números dela. */
      if (r.alerta_sobrecarga) {
        const motivos = motivosJanela(r.aumento_percentual, r.volume && { ...r.volume, pct: r.volume.aumento_percentual });
        if (await confirmarSobrecarga(card, item, motivos, r.aumento_percentual !== null)) return salvar(card, true);
        return;
      }
      toast(r.erro, 'erro');
      return;
    }

    item.registro = r.dados;
    card.classList.add('salvo');
    botao.innerHTML = rotuloSalvar(true);
    atualizarCards();
    toast(r.mensagem);   // Msg10
  }

  function motivosJanela(pctCarga, volume) {
    const L = sessao.limites;
    const motivos = [];
    if (pctCarga !== null && pctCarga !== undefined) {
      motivos.push(`A carga está <b>${num(pctCarga)}%</b> acima da última sessão (limite ${num(L.carga)}%).`);
    }
    if (volume && volume.nivel === 'janela') {
      motivos.push(`O volume semanal de <b>${esc(volume.grupo)}</b> ficaria <b>${num(volume.pct)}%</b> acima das semanas anteriores (limite ${num(L.volume_janela)}%).`);
    }
    return motivos;
  }

  /* Mostra a janela; "Vou reduzir" sugere um valor e devolve false */
  async function confirmarSobrecarga(card, item, motivos, porCarga) {
    const escolha = await alertaSobrecarga(motivos);
    if (escolha !== 'reduzir') return true;
    const inputCarga = card.querySelector('[data-carga]');
    if (porCarga && item.ultima_carga) {
      const sugerida = Math.round(item.ultima_carga.carga_utilizada * 1.1 * 2) / 2;   // +10%, múltiplo de 0,5
      inputCarga.value = sugerida;
      toast(`Sugestão: ${num(sugerida, 1)} kg (+10%). Ajuste e salve.`);
    } else {
      toast('Reduza a carga ou as repetições para manter o volume da semana dentro do limite.');
    }
    inputCarga.dispatchEvent(new Event('input', { bubbles: true }));
    inputCarga.focus();
    return false;
  }

  /* ---------------------------------------------------------------------------
     RF 9 — Registrar desconforto
     ------------------------------------------------------------------------ */
  const LOCAIS = ['Ombro', 'Cotovelo', 'Punho', 'Pescoço', 'Coluna lombar', 'Coluna torácica', 'Peitoral', 'Quadril', 'Joelho', 'Tornozelo', 'Outro'];
  const TIPOS = ['Dor aguda (pontada)', 'Dor muscular', 'Desconforto articular', 'Formigamento', 'Estalo com dor'];

  function registrarDor(card) {
    const item = itemDoCard(card);
    const cargaDigitada = card.querySelector('[data-carga]').value;
    const carga = item.registro?.carga_utilizada ?? (cargaDigitada !== '' ? Number(cargaDigitada) : null);

    const m = Corpus.abrirModal(`
      <h2>${icone.alerta} Registrar desconforto</h2>
      <p>Informe o local e a intensidade da dor sentida em <b>${esc(item.nome)}</b>${carga != null ? ` com <b>${num(carga, 1)} kg</b>` : ''}. O relato fica no seu histórico.</p>
      <form class="form" id="formDor" novalidate>
        <div class="campo">
          <label for="local">Local da dor</label>
          <select id="local" required>
            <option value="" selected disabled>Onde doeu?</option>
            ${LOCAIS.map((l) => `<option>${l}</option>`).join('')}
          </select>
        </div>
        <div class="campo">
          <label for="tipo">Tipo de desconforto</label>
          <select id="tipo" required>
            ${TIPOS.map((t) => `<option>${t}</option>`).join('')}
          </select>
        </div>
        <div class="campo">
          <label for="intensidade">Intensidade da dor (1 a 10): <span class="intensidade-valor" id="valorDor">5</span></label>
          <input type="range" id="intensidade" min="1" max="10" value="5">
        </div>
        <div class="campo">
          <label for="obs">Observações (opcional)</label>
          <textarea id="obs" maxlength="1000" placeholder="Ex.: senti na última série"></textarea>
        </div>
        <div class="acoes">
          <button class="btn btn-fantasma" type="button" data-cancelar>Cancelar</button>
          <button class="btn btn-perigo" type="submit">Salvar relato</button>
        </div>
      </form>`, 'modal-perigo');

    const f = m.el.querySelector('#formDor');
    f.intensidade.addEventListener('input', () => { m.el.querySelector('#valorDor').textContent = f.intensidade.value; });
    m.el.querySelector('[data-cancelar]').addEventListener('click', m.fechar);

    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!f.local.value) { toast('Selecione onde doeu.', 'erro'); f.local.focus(); return; }
      const r = await api.post('lesoes.php', {
        local_lesao: f.local.value,
        tipo_desconforto: f.tipo.value,
        intensidade_dor: Number(f.intensidade.value),
        observacoes: f.obs.value.trim() || null,
        id_exercicio: item.id_exercicio,
        carga_relacionada: carga,
        id_registro_carga: item.registro?.id_registro_carga ?? null,
      });
      if (!r.ok) { toast(r.erro || 'Erro ao processar o relato de sintoma.', 'erro'); return; }  // Msg9
      m.fechar();
      toast(r.mensagem);                                                                         // Msg9
      if (Number(f.intensidade.value) >= 7) {
        Corpus.confirmar({
          titulo: 'Dor intensa',
          texto: 'Interrompa este exercício. Se a dor persistir, procure um profissional de saúde antes de voltar a treinar esta região.',
          ok: 'Entendi', cancelar: 'Fechar',
        });
      }
    });
  }

  /* ---------------------------------------------------------------------------
     Finalizar
     ------------------------------------------------------------------------ */
  async function finalizar() {
    const pendentes = sessao.itens.filter((i) => !i.registro).length;
    const ok = await Corpus.confirmar({
      titulo: 'Finalizar treino?',
      texto: pendentes
        ? `${pendentes} exercício${pendentes > 1 ? 's' : ''} ainda sem carga salva. Só os exercícios salvos entram no histórico.`
        : 'Suas cargas serão somadas ao histórico de evolução.',
      ok: 'Finalizar',
    });
    if (!ok) return;

    btnFinalizar.disabled = true;
    const r = await api.post('sessoes.php?acao=finalizar', { id_sessao: idSessao });
    if (!r.ok) { btnFinalizar.disabled = false; toast(r.erro, 'erro'); return; }

    if (r.dados.descartada) {
      toast(r.mensagem);
      setTimeout(() => location.replace('index.html'), 1200);
      return;
    }

    const d = r.dados;
    const m = Corpus.abrirModal(`
      <h2>${icone.bandeira} Treino finalizado</h2>
      <p>Bom trabalho! Resumo da sessão:</p>
      <div class="card indicadores">
        <div><b>${d.duracao_min} min</b><span>Duração</span></div>
        <div><b>${num(d.volume_total)}</b><span>Kg movidos</span></div>
        <div><b>${num(d.calorias_estimadas)}</b><span>Kcal est.</span></div>
      </div>
      <a class="btn btn-primario btn-bloco" href="evolucao.html">Ver minha evolução</a>`);
    m.fundo.addEventListener('fechado', () => location.replace('evolucao.html'));
  }

  /* ---------------------------------------------------------------------------
     Eventos
     ------------------------------------------------------------------------ */
  raiz.addEventListener('click', (e) => {
    if (e.target.closest('[data-finalizar]')) { finalizar(); return; }
    const card = e.target.closest('.registro');
    if (!card) return;
    if (e.target.closest('[data-salvar]')) salvar(card);
    if (e.target.closest('[data-dor]')) registrarDor(card);
  });

  raiz.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.matches('.registro input')) salvar(e.target.closest('.registro'));
  });

  btnFinalizar.addEventListener('click', finalizar);

  carregar();
})();
