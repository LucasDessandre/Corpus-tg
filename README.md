# Corpus — Treine certo, evolua sempre

Plataforma web de apoio a praticantes de musculação, com foco na prevenção de lesões.
Trabalho de Graduação — Fatec Araçatuba, ADS, 2026 — Heitor Scavassa Barbosa e Lucas Grauth Dessandre.

**Stack:** HTML5, CSS3 e JavaScript puro no front-end · API em PHP 8 com PDO · MySQL/MariaDB (XAMPP).

## Funcionalidades

- **Biblioteca de exercícios** com vídeo de execução, orientações técnicas, alertas de segurança e dicas, filtrada por grupo muscular (RF 3 a 6).
- **Meu Treino:** montagem de rotinas com séries, repetições e descanso, com estimativa de duração e de gasto calórico (RF 7 e 8).
- **Treino em andamento:** registro de carga e repetições com alertas de sobrecarga e relato de desconforto (RF 9 e 10).
- **Evolução:** resumo da semana, séries por grupo muscular, gráfico de carga e histórico dos treinos (RF 11), com remoção de um treino e limpeza do histórico (RF 12 e 13).
- **Perfil:** dados pessoais, peso e altura, e o histórico de lesões e desconfortos.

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

   Se o banco foi criado antes do limite de 25 repetições por série, rode também o `database\migracao_reps_25.sql`.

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
    ├── demo.sql          usuário de demonstração (opcional)
    └── migracao_reps_25.sql  atualiza bancos antigos para o limite de 25 repetições
tools/versionar.py        atualiza a versão de CSS e JS nas páginas
```

## API

Todas as respostas são JSON: `{ "ok": true, "mensagem": "...", "dados": ... }` ou `{ "ok": false, "erro": "..." }`.

| Endpoint | Métodos | Uso |
|---|---|---|
| `auth.php?acao=cadastro\|login\|logout\|sessao` | POST / GET | RF 1, RF 2 |
| `perfil.php` | GET, PUT (`?acao=peso`) | dados pessoais, peso e altura |
| `exercicios.php[?grupo=ID\|?id=ID]` | GET | RF 3, RF 4 |
| `treinos.php` | GET, POST, DELETE | RF 8; `?acao=adicionar` para o botão da biblioteca |
| `sessoes.php` | GET (`?acao=detalhe`), POST `?acao=iniciar\|finalizar`, DELETE (`?acao=historico`) | treino em andamento, histórico, RF 12 e RF 13 |
| `cargas.php` | GET, POST | RF 10: devolve **409** com `alerta_sobrecarga` quando o registro passa de um limite e ainda não foi confirmado |
| `lesoes.php` | GET, POST | RF 9 e histórico de desconfortos do Perfil |
| `inicio.php` | GET | painel da tela inicial |
| `evolucao.php` | GET | RF 11 |

## Regras principais

- **RF 10, limite seguro:** calculado em tempo real na tela e repetido na API (`api/_funcoes.php`). Os limites de 30%, 12% e 25% foram definidos a partir da literatura sobre progressão de carga e risco de lesão (American College of Sports Medicine, 2009; Gabbett, 2016), como explicado na seção 3.1 do TG.
  1. **Salto de carga:** carga mais de **30%** acima da última sessão do exercício → janela de confirmação.
  2. **Progressão semanal:** o volume total (VTT = carga × repetições × séries) do **grupo muscular** na semana é comparado com a base, que é o **maior VTT entre as duas semanas anteriores** (assim a volta de uma semana de descarga não conta como aumento). Acima de **12%** → aviso discreto; no registro que faz a semana atingir **25%** → janela de confirmação (uma vez por grupo por semana).
  3. **Faixa semanal por nível:** séries do grupo muscular na semana acima do teto do nível do usuário → aviso discreto. Faixas: iniciante 8–12, intermediário 10–16, avançado 12–20 (Popp, 2026). O Meu Treino mostra as séries planejadas por grupo em relação à faixa.
  4. **Conferência de repetições:** mais que o **dobro da meta** do treino → janela de confirmação, para pegar erros de digitação e saltos bruscos de esforço. Cada série aceita no máximo **25 repetições**, tanto na meta do treino quanto no registro.

  Quando o usuário confirma, o registro fica marcado em `alerta_sobrecarga = 1`. Os limites são constantes no início de `api/_funcoes.php`.
- **RF 9, desconforto:** o relato guarda o local, o tipo, a intensidade (1 a 10), observações, o exercício e a carga em uso. Com intensidade 7 ou mais, a tela orienta a interromper o exercício e procurar um profissional de saúde. Os relatos aparecem no detalhe do treino e no Perfil.
- **RF 12 e RF 13, remover treino e limpar histórico:** apagam só os dados de desempenho (sessão, cargas, gasto calórico e, no RF 13, o resumo semanal), sempre com confirmação. Os treinos montados continuam, e os **relatos de desconforto nunca são apagados**: as ligações deles com o exercício e a carga usam `ON DELETE SET NULL`, então o relato fica guardado mesmo sem o registro de origem.
- **RF 11, métricas de evolução:** o volume é mostrado em **séries por semana**, no total e por grupo muscular sobre a faixa do nível (mesmo critério da camada 3). O gráfico de cada exercício mostra a **carga realmente usada** em cada treino; ao tocar num ponto aparece também a **força estimada (1RM)** pela fórmula de Epley, `carga × (1 + reps ÷ 30)` (com 1 repetição, a própria carga), que é só um cálculo. Acima de 12 repetições a estimativa é indicada como menos precisa (LeSuer et al., 1997). A tonelagem (VTT) não aparece na tela, porque nela 1 rep com 100 kg vale o mesmo que 100 reps com 1 kg; ela continua sendo usada só na camada 2 do RF 10. A fórmula fica em `assets/js/corpus.js` (`forcaEstimada`).
- **RF 7, gasto calórico:** `kcal = MET × peso (kg) × tempo (h)`, com `tempo = séries × (repetições × 3 s + descanso) / 60`. O MET de cada exercício fica na tabela `exercicio`. Sem peso informado, o cálculo usa 70 kg. A mesma fórmula está em `assets/js/corpus.js` e em `api/_funcoes.php`.
- **RNF 03, segurança:** senhas com `password_hash` (bcrypt), consultas com prepared statements, sessão PHP com cookie `httponly` e `SameSite=Lax`, escrita só via JSON (bloqueia envio de formulários de outros sites), transações em salvar treino e finalizar sessão, e `.htaccess` bloqueando arquivos internos.

## Documentação

O Dicionário de Dados, o DED e o Diagrama de Classes do documento do TG seguem o `database/schema.sql`. Os campos que surgiram com as telas do protótipo, como peso e altura do usuário, MET do exercício, tempo de descanso e a tabela `sessao_treino`, já estão no documento.

## Vídeos

Os 13 exercícios da biblioteca usam vídeos próprios, em `assets/videos`. A coluna `exercicio.url_video` aceita um arquivo local (`assets/videos/x.mp4`) ou um link do YouTube (`watch?v=`, `youtu.be/` ou `shorts/`). Com link do YouTube, a biblioteca usa o player incorporado (RF 5). Para trocar um vídeo, basta atualizar a coluna no banco.
