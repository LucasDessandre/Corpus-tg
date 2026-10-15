/* =============================================================================
   Perfil — dados do usuário, histórico de lesões (RF 9) e saída da conta.
   ============================================================================= */

(async () => {
  'use strict';

  const { api, esc, num, icone, nivelClasse, iniciais, toast } = Corpus;

  const topo = Corpus.montarCasca({
    ativa: 'perfil.html',
    acoes: `<button class="btn-icone" id="config" aria-label="Editar dados pessoais">${icone.engrenagem}</button>`,
  });
  topo.querySelector('.logo-beta').remove();

  await Corpus.exigirLogin();
  const raiz = document.getElementById('conteudo');
  let perfil = null;

  async function carregar() {
    const r = await api.get('perfil.php');
    if (!r.ok) { raiz.innerHTML = `<div class="vazio"><b>Ops!</b>${esc(r.erro)}</div>`; return; }
    perfil = r.dados;
    render();
  }

  function render() {
    raiz.innerHTML = `
      <section class="perfil-topo">
        <div class="avatar" aria-hidden="true">${esc(iniciais(perfil.nome_usuario))}</div>
        <h1>${esc(perfil.nome_usuario)}</h1>
        <span class="email">${esc(perfil.email)}</span>
        <span class="selo-nivel ${nivelClasse(perfil.nivel_experiencia)}">${esc(perfil.nivel_experiencia)}</span>
      </section>

      <div class="duas-colunas">
        <div class="card metrica" style="text-align:center">
          <span class="num">${perfil.peso_kg ? num(perfil.peso_kg, 1) + ' <small>kg</small>' : '—'}</span>
          <span class="leg" style="color:var(--t3)">Peso atual</span>
        </div>
        <div class="card metrica" style="text-align:center">
          <span class="num">${perfil.altura_cm ? perfil.altura_cm + ' <small>cm</small>' : '—'}</span>
          <span class="leg" style="color:var(--t3)">Altura</span>
        </div>
      </div>

      <nav class="menu-lista" aria-label="Opções da conta">
        <button class="menu-item" data-acao="editar">${icone.usuario}<span>Editar dados pessoais</span>${icone.chevron.replace('<svg', '<svg class="chev"')}</button>
        <button class="menu-item" data-acao="lesoes">${icone.pulso}<span>Histórico de lesões</span>${icone.chevron.replace('<svg', '<svg class="chev"')}</button>
        <button class="menu-item" data-acao="ajuda">${icone.ajuda}<span>Ajuda e suporte</span>${icone.chevron.replace('<svg', '<svg class="chev"')}</button>
        <button class="menu-item sair" data-acao="sair">${icone.sair}<span>Sair da conta</span></button>
      </nav>

      <p class="ajuda" style="text-align:center">O conteúdo do Corpus tem finalidade educativa e não substitui a avaliação de um profissional de educação física ou de saúde.</p>`;
  }

  /* ---------------------------------------------------------------------------
     Editar dados pessoais
     ------------------------------------------------------------------------ */
  function editar() {
    const m = Corpus.abrirModal(`
      <h2>Editar dados pessoais</h2>
      <form class="form" id="formPerfil" novalidate>
        <div class="campo">
          <label for="nome">Nome</label>
          <input type="text" id="nome" maxlength="50" value="${esc(perfil.nome_usuario)}" required>
        </div>
        <div class="campo">
          <label for="nivel">Nível de experiência</label>
          <select id="nivel">
            ${['Iniciante', 'Intermediário', 'Avançado'].map((n) => `<option${n === perfil.nivel_experiencia ? ' selected' : ''}>${n}</option>`).join('')}
          </select>
        </div>
        <div class="duas-colunas">
          <div class="campo">
            <label for="peso">Peso (kg)</label>
            <input type="number" id="peso" min="20" max="400" step="0.1" inputmode="decimal" value="${perfil.peso_kg ?? ''}">
          </div>
          <div class="campo">
            <label for="altura">Altura (cm)</label>
            <input type="number" id="altura" min="80" max="260" step="1" inputmode="numeric" value="${perfil.altura_cm ?? ''}">
          </div>
        </div>
        <p class="ajuda">Peso e altura são usados no cálculo do gasto calórico.</p>
        <div class="acoes">
          <button class="btn btn-secundario" type="button" data-cancelar>Cancelar</button>
          <button class="btn btn-primario" type="submit">Salvar</button>
        </div>
      </form>`);

    const f = m.el.querySelector('#formPerfil');
    m.el.querySelector('[data-cancelar]').addEventListener('click', m.fechar);
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await api.put('perfil.php', {
        nome_usuario: f.nome.value.trim(),
        nivel_experiencia: f.nivel.value,
        peso_kg: f.peso.value === '' ? null : Number(f.peso.value),
        altura_cm: f.altura.value === '' ? null : Number(f.altura.value),
      });
      if (!r.ok) { toast(r.erro, 'erro'); return; }
      perfil = r.dados;
      m.fechar();
      render();
      toast(r.mensagem);
    });
  }

  /* ---------------------------------------------------------------------------
     Histórico de lesões (RF 9)
     ------------------------------------------------------------------------ */
  async function lesoes() {
    const r = await api.get('lesoes.php');
    if (!r.ok) { toast(r.erro, 'erro'); return; }
    const lista = r.dados;
    const m = Corpus.abrirModal(`
      <h2>Histórico de lesões</h2>
      ${lista.length ? `
        <p>${lista.length} relato${lista.length > 1 ? 's' : ''} de desconforto registrado${lista.length > 1 ? 's' : ''}.</p>
        <div class="menu-lista">
          ${lista.map((l) => `
            <div class="lesao">
              <div class="lesao-topo"><b>${esc(l.local_lesao)} · ${esc(l.tipo_desconforto)}</b><span class="dor">${l.intensidade_dor}/10</span></div>
              <span>${l.exercicio ? esc(l.exercicio) : 'Sem exercício vinculado'}${l.carga_relacionada != null ? ` · ${num(l.carga_relacionada, 1)} kg` : ''}</span>
              ${l.observacoes ? `<span>${esc(l.observacoes)}</span>` : ''}
              <small>${Corpus.data(l.data_registro).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</small>
            </div>`).join('')}
        </div>`
      : '<p>Nenhum desconforto registrado. Use o botão "Senti dor" durante o treino quando precisar.</p>'}
      <button class="btn btn-secundario btn-bloco" data-fechar>Fechar</button>`);
    m.el.querySelector('[data-fechar]').addEventListener('click', m.fechar);
  }

  function ajuda() {
    const m = Corpus.abrirModal(`
      <h2>Ajuda e suporte</h2>
      <p><b>Biblioteca:</b> toque em um exercício para ver o vídeo, o passo a passo, os alertas e as dicas.</p>
      <p><b>Meu Treino:</b> monte sua rotina, ajuste séries e repetições e veja a estimativa de calorias.</p>
      <p><b>Durante o treino:</b> registre a carga de cada exercício. Se ela subir mais de 30% em relação à anterior, o Corpus avisa sobre o risco de lesão.</p>
      <p><b>Senti dor:</b> registre o local e a intensidade. Dor forte ou persistente? Pare e procure um profissional.</p>
      <p class="ajuda">Corpus — Trabalho de Graduação, Fatec Araçatuba, 2026.</p>
      <button class="btn btn-secundario btn-bloco" data-fechar>Fechar</button>`);
    m.el.querySelector('[data-fechar]').addEventListener('click', m.fechar);
  }

  raiz.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-acao]');
    if (!b) return;
    const acao = b.dataset.acao;
    if (acao === 'editar') editar();
    if (acao === 'lesoes') lesoes();
    if (acao === 'ajuda') ajuda();
    if (acao === 'sair' && await Corpus.confirmar({ titulo: 'Sair da conta?', texto: 'Você precisará fazer login novamente.', ok: 'Sair', perigo: true })) {
      Corpus.sair();
    }
  });
  document.getElementById('config').addEventListener('click', () => perfil && editar());

  carregar();
})();
