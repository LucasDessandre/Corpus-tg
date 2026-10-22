/* =============================================================================
   Minha conta — dados pessoais, histórico de lesões (RF 9) e saída da conta.
   ============================================================================= */

(async () => {
  'use strict';

  const { api, esc, num, icone, nivelClasse, iniciais, toast } = Corpus;

  Corpus.montarCasca({ ativa: 'perfil.html' });
  await Corpus.exigirLogin();

  const raiz = document.getElementById('conteudo');
  let perfil = null;

  async function carregar() {
    const [r, rLesoes] = await Promise.all([api.get('perfil.php'), api.get('lesoes.php')]);
    if (!r.ok) { raiz.innerHTML = `<div class="vazio"><b>Ops!</b>${esc(r.erro)}</div>`; return; }
    perfil = r.dados;
    render(rLesoes.ok ? rLesoes.dados : []);
  }

  function render(lesoes) {
    raiz.innerHTML = `
      <div class="grade-perfil">
        <aside class="card cartao-perfil">
          <div class="avatar" aria-hidden="true">${esc(iniciais(perfil.nome_usuario))}</div>
          <div>
            <h2>${esc(perfil.nome_usuario)}</h2>
            <span class="email">${esc(perfil.email)}</span>
          </div>
          <span class="selo-nivel ${nivelClasse(perfil.nivel_experiencia)}">${esc(perfil.nivel_experiencia)}</span>
          <div class="duas-colunas">
            <div class="dado"><b>${perfil.peso_kg ? num(perfil.peso_kg, 1) + '<small>kg</small>' : '—'}</b><span>Peso</span></div>
            <div class="dado"><b>${perfil.altura_cm ? perfil.altura_cm + '<small>cm</small>' : '—'}</b><span>Altura</span></div>
          </div>
          <button class="btn btn-perigo-suave" type="button" id="sair">${icone.sair} Sair da conta</button>
        </aside>

        <div class="coluna">
          <section class="card">
            <h2 class="titulo-secao">Dados pessoais</h2>
            <form class="form" id="formPerfil" novalidate>
              <div class="duas-colunas">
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
                <div class="campo">
                  <label for="peso">Peso (kg)</label>
                  <input type="number" id="peso" min="20" max="400" step="0.1" inputmode="decimal" value="${perfil.peso_kg ?? ''}">
                </div>
                <div class="campo">
                  <label for="altura">Altura (cm)</label>
                  <input type="number" id="altura" min="80" max="260" step="1" inputmode="numeric" value="${perfil.altura_cm ?? ''}">
                </div>
              </div>
              <div class="linha-titulo" style="margin:0">
                <span class="ajuda">O e-mail de acesso não pode ser alterado.</span>
                <button class="btn btn-primario" type="submit">${icone.salvar} Salvar alterações</button>
              </div>
            </form>
          </section>

          <section class="card">
            <div class="linha-titulo">
              <h2 class="titulo-secao">Histórico de lesões e desconfortos</h2>
              <span class="ajuda">${lesoes.length} relato${lesoes.length === 1 ? '' : 's'}</span>
            </div>
            ${lesoes.length ? `
              <div class="lista-lesoes">
                ${lesoes.map((l) => `
                  <div class="lesao">
                    <div class="lesao-topo"><b>${esc(l.local_lesao)} · ${esc(l.tipo_desconforto)}</b><span class="dor">${l.intensidade_dor}/10</span></div>
                    <span>${l.exercicio ? esc(l.exercicio) : 'Sem exercício vinculado'}${l.carga_relacionada != null ? ` · ${num(l.carga_relacionada, 1)} kg` : ''}</span>
                    ${l.observacoes ? `<span>${esc(l.observacoes)}</span>` : ''}
                    <small>${Corpus.data(l.data_registro).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</small>
                  </div>`).join('')}
              </div>`
            : '<p class="ajuda">Nenhum desconforto registrado. Use o botão "Senti dor" durante o treino quando precisar.</p>'}
          </section>

          <section class="card">
            <h2 class="titulo-secao">Como usar o Corpus</h2>
            <ul class="ajuda-lista">
              <li><span class="ico-caixa">${icone.livro}</span><span><b>Biblioteca:</b> abra a ficha de um exercício para ver o vídeo, o passo a passo, os alertas e as dicas.</span></li>
              <li><span class="ico-caixa">${icone.calendario}</span><span><b>Meu Treino:</b> monte sua rotina, ajuste séries e repetições e veja a estimativa de calorias.</span></li>
              <li><span class="ico-caixa" style="--cor:var(--alerta)">${icone.alerta}</span><span><b>Durante o treino:</b> registre a carga de cada exercício. O Corpus avisa quando a carga sobe mais de 30% em relação à sessão anterior, quando o volume semanal de um grupo muscular passa de 12% acima das semanas anteriores e quando as séries da semana passam da faixa recomendada para o seu nível.</span></li>
              <li><span class="ico-caixa" style="--cor:var(--perigo)">${icone.pulso}</span><span><b>Senti dor:</b> registre o local e a intensidade. Dor forte ou persistente? Pare e procure um profissional.</span></li>
            </ul>
          </section>
        </div>
      </div>`;

    raiz.querySelector('#sair').addEventListener('click', async () => {
      if (await Corpus.confirmar({ titulo: 'Sair da conta?', texto: 'Você precisará fazer login novamente.', ok: 'Sair', perigo: true })) {
        Corpus.sair();
      }
    });

    const f = raiz.querySelector('#formPerfil');
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const botao = f.querySelector('[type=submit]');
      botao.disabled = true;
      const r = await api.put('perfil.php', {
        nome_usuario: f.nome.value.trim(),
        nivel_experiencia: f.nivel.value,
        peso_kg: f.peso.value === '' ? null : Number(f.peso.value),
        altura_cm: f.altura.value === '' ? null : Number(f.altura.value),
      });
      botao.disabled = false;
      if (!r.ok) { toast(r.erro, 'erro'); return; }
      toast(r.mensagem);
      carregar();
      const chip = document.querySelector('#chipUsuario');
      if (chip) {
        chip.querySelector('.av').textContent = iniciais(r.dados.nome_usuario);
        chip.querySelector('.nome').textContent = r.dados.nome_usuario.split(' ')[0];
      }
    });
  }

  carregar();
})();
