# Corpus — Treine certo, evolua sempre

Plataforma web de apoio a praticantes de musculação, com foco na prevenção de lesões.
Trabalho de Graduação — Fatec Araçatuba, ADS, 2026 — Heitor Scavassa Barbosa e Lucas Grauth Dessandre.

**Stack:** HTML5, CSS3 e JavaScript puro no front-end · API em PHP 8 com PDO · MySQL/MariaDB (XAMPP).

## Como rodar

1. No painel do XAMPP, inicie o **Apache** e o **MySQL**.
2. Crie o banco e carregue a biblioteca de exercícios:

   ```bash
   C:\xampp\mysql\bin\mysql.exe -u root --default-character-set=utf8mb4 < database\schema.sql
   C:\xampp\mysql\bin\mysql.exe -u root --default-character-set=utf8mb4 < database\seed.sql
   ```

   O `--default-character-set=utf8mb4` é obrigatório; sem ele os acentos ficam corrompidos.
   No phpMyAdmin, também dá para importar os dois arquivos, nessa ordem.

3. (Opcional) Carregue a conta de demonstração, com cerca de 3 semanas de histórico:

   ```bash
   C:\xampp\mysql\bin\mysql.exe -u root --default-character-set=utf8mb4 < database\demo.sql
   ```

   Login: `demo@corpus.local` · senha: `corpus123`

4. Acesse **http://localhost/Corpus/**

> ⚠️ O `schema.sql` apaga e recria o banco `corpus`. Rode-o só na instalação inicial.

Usuário e senha do MySQL ficam em `api/config.php` (padrão do XAMPP: `root`, sem senha).

### Depois de alterar CSS ou JS

Os navegadores guardam CSS e JS em cache, e uma página nova pode rodar com um script antigo e quebrar.
Depois de editar qualquer arquivo em `assets/css` ou `assets/js`, atualize a versão nas páginas:

```bash
python tools/versionar.py
```

O script troca o `?v=...` de todas as referências nos `.html`, o que obriga o navegador a baixar os arquivos de novo. O `.htaccess` da raiz também manda o navegador revalidar HTML, CSS e JS a cada acesso.

## Estrutura

```
Corpus/
├── index.html            Início (treino do dia, resumo da semana)
├── login.html            RF 2
├── cadastro.html         RF 1
├── biblioteca.html       RF 3, 4, 5, 6
├── meu-treino.html       RF 7, 8
├── acompanhamento.html   RF 9, 10 (treino em andamento)
├── evolucao.html         RF 11
├── perfil.html           dados pessoais e histórico de lesões
├── assets/
│   ├── css/corpus.css
│   ├── js/corpus.js      núcleo: cliente da API, casca, modais, cálculo calórico
│   ├── js/paginas/*.js   um script por tela
│   ├── videos/           vídeos de execução (do protótipo)
│   └── thumbs/           miniaturas
├── api/                  um arquivo PHP por recurso (JSON)
│   ├── _bootstrap.php    conexão PDO, sessão, respostas e validação
│   ├── _funcoes.php      regras de negócio (calorias, alerta de carga, finalizar sessão)
│   └── config.php        credenciais do banco
└── database/
    ├── schema.sql        criação das tabelas
    ├── seed.sql          grupos musculares e 13 exercícios
    └── demo.sql          usuário de demonstração (opcional)
```

## API

Todas as respostas são JSON: `{ "ok": true, "mensagem": "...", "dados": ... }` ou `{ "ok": false, "erro": "..." }`.

| Endpoint | Métodos | Uso |
|---|---|---|
| `auth.php?acao=cadastro\|login\|logout\|sessao` | POST / GET | RF 1, RF 2 |
| `perfil.php` | GET, PUT | dados pessoais, peso e altura |
| `exercicios.php[?grupo=ID\|?id=ID]` | GET | RF 3, RF 4 |
| `treinos.php` | GET, POST, DELETE | RF 8; `?acao=adicionar` para o botão da biblioteca |
| `sessoes.php` | GET, POST `?acao=iniciar\|finalizar` | treino em andamento |
| `cargas.php` | GET, POST | RF 10: devolve **409** com `alerta_sobrecarga` quando a carga sobe mais de 30% |
| `lesoes.php` | GET, POST | RF 9 |
| `inicio.php` | GET | painel da tela inicial |
| `evolucao.php` | GET | RF 11 |

## Regras principais

- **RF 10, limite seguro (três camadas):** calculado em tempo real na tela e repetido na API (`api/_funcoes.php`).
  1. **Salto de carga:** carga mais de **30%** acima da última sessão do exercício → janela de confirmação.
  2. **Progressão semanal:** o volume total (VTT = carga × repetições × séries) do **grupo muscular** na semana é comparado com a base, que é o **maior VTT entre as duas semanas anteriores** (assim a volta de uma semana de descarga não conta como aumento). Acima de **12%** → aviso discreto; no registro que faz a semana atingir **25%** → janela de confirmação (uma vez por grupo por semana).
  3. **Faixa semanal por nível:** séries do grupo muscular na semana acima do teto do nível do usuário → aviso discreto. Faixas: iniciante 8–12, intermediário 10–16, avançado 12–20 (Baz-Valle et al., 2022; Teixeira et al., 2018). O Meu Treino mostra as séries planejadas por grupo em relação à faixa.

  Quando o usuário confirma, o registro fica marcado em `alerta_sobrecarga = 1`. Os limites são constantes no início de `api/_funcoes.php`.
- **RF 11, métricas de evolução:** o volume é mostrado em **séries por semana**, no total e por grupo muscular sobre a faixa do nível (mesmo critério da camada 3). O gráfico de cada exercício mostra a **carga realmente usada** em cada treino; ao tocar num ponto aparece também a **força estimada (1RM)** pela fórmula de Epley, `carga × (1 + reps ÷ 30)` (com 1 repetição, a própria carga), que é só um cálculo. Acima de 12 repetições a estimativa é indicada como menos precisa (LeSuer et al., 1997). A tonelagem (VTT) não aparece na tela, porque nela 1 rep com 100 kg vale o mesmo que 100 reps com 1 kg; ela continua sendo usada só na camada 2 do RF 10. A fórmula fica em `assets/js/corpus.js` (`forcaEstimada`).
- **RF 7, gasto calórico:** `kcal = MET × peso (kg) × tempo (h)`, com `tempo = séries × (repetições × 3 s + descanso) / 60`. O MET de cada exercício fica na tabela `exercicio`. Sem peso informado, o cálculo usa 70 kg. A mesma fórmula está em `assets/js/corpus.js` e em `api/_funcoes.php`.
- **RNF 03, segurança:** senhas com `password_hash` (bcrypt), consultas com prepared statements, sessão PHP com cookie `httponly` e `SameSite=Lax`, escrita só via JSON (bloqueia envio de formulários de outros sites), transações em salvar treino e finalizar sessão, e `.htaccess` bloqueando arquivos internos.

## Complementos ao modelo de dados do TG

As telas do protótipo usam informações que não estavam no Dicionário de Dados. Esses campos foram acrescentados e estão marcados com `[COMPLEMENTO]` no `schema.sql`. Vale atualizar o dicionário, o DED e o diagrama de classes do documento.

| Tabela | Acréscimo | Motivo |
|---|---|---|
| `usuario` | `peso_kg`, `altura_cm`, `data_cadastro` | tela Perfil e cálculo calórico |
| `exercicio` | `nivel_dificuldade`, `musculos_secundarios`, `dicas`, `equipamento`, `url_thumb`, `met` | selos, aba "Dicas" e RF 7 |
| `item_treino` | `tempo_descanso_seg` | caso de uso "Montar Treino" e estimativa de duração |
| `registro_carga` | `repeticoes_feitas`, `series_feitas`, `alerta_sobrecarga`, `id_sessao` | campo "Reps feitas", volume de treino, rastreio do RF 10 |
| `registro_lesao` | `carga_relacionada`, `id_registro_carga` | RF 9 pede a "carga exata que gerou o desconforto" |
| `historico_evolucao` | `semana_inicio`, `treinos_concluidos` | uma linha por semana, usada no gráfico |
| `gasto_caloricos` | `data_registro`, `id_sessao` | somar calorias por período |
| **`sessao_treino`** (nova) | início, fim, duração, volume, calorias, status | "Últimos registros", "dias seguidos", "treinos concluídos" |

Também é preciso corrigir no **diagrama de classes** os atributos de `gasto_caloricos`, que estão como `nomeJogador`, `posicao`, `raridade` e `forca`. Os corretos estão na Tabela 24.

## Vídeos

`exercicio.url_video` aceita um arquivo local (`assets/videos/x.mp4`) ou um link do YouTube (`watch?v=`, `youtu.be/` ou `shorts/`). Com link do YouTube, a biblioteca usa o player incorporado (RF 5). Para trocar um vídeo, basta atualizar a coluna no banco.
