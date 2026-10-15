-- =============================================================================
-- CORPUS: dados de demonstração (opcional)
-- Cria um usuário com 3 treinos e ~3 semanas de histórico, para apresentar
-- as telas de Início e Evolução já preenchidas. As datas são relativas ao
-- dia em que o script roda. Pode ser executado de novo: recria o usuário.
--
--     E-mail: demo@corpus.local
--     Senha : corpus123
-- =============================================================================

SET NAMES utf8mb4;
USE corpus;

DELETE FROM usuario WHERE email = 'demo@corpus.local';

INSERT INTO usuario (nome_usuario, email, senha, nivel_experiencia, peso_kg, altura_cm, data_cadastro)
VALUES ('Atleta Demo', 'demo@corpus.local',
        '$2y$10$Ur2MZrSBosq.5vrm5/OCmOpKxGo1Qf7sdI.Ln72l74Mb3bl3lVvby',
        'Intermediário', 78.5, 178, NOW() - INTERVAL 30 DAY);
SET @u = LAST_INSERT_ID();

-- Treinos ---------------------------------------------------------------------
INSERT INTO treino (nome, data_criacao, id_usuario) VALUES ('Treino A — Peito e Tríceps', NOW() - INTERVAL 30 DAY, @u);
SET @ta = LAST_INSERT_ID();
INSERT INTO treino (nome, data_criacao, id_usuario) VALUES ('Treino B — Costas e Bíceps', NOW() - INTERVAL 30 DAY, @u);
SET @tb = LAST_INSERT_ID();
INSERT INTO treino (nome, data_criacao, id_usuario) VALUES ('Treino C — Pernas e Ombros', NOW() - INTERVAL 30 DAY, @u);
SET @tc = LAST_INSERT_ID();

INSERT INTO item_treino (ordem_execucao, numero_series, numero_repeticoes, id_treino, id_exercicio) VALUES
    (1, 4, 10, @ta, 1),  (2, 3, 12, @ta, 2),  (3, 3, 12, @ta, 12),
    (1, 4, 10, @tb, 5),  (2, 4, 10, @tb, 4),  (3, 3, 12, @tb, 11),
    (1, 4, 10, @tc, 7),  (2, 4, 12, @tc, 8),  (3, 3, 12, @tc, 10);

-- Sessões: dias atrás, treino e passo da progressão de carga -----------------
CREATE TEMPORARY TABLE plano (dias INT, id_treino INT, passo INT);
INSERT INTO plano VALUES
    (23, @ta, 0), (21, @tb, 0), (19, @tc, 0),
    (16, @ta, 1), (14, @tb, 1), (12, @tc, 1),
    ( 9, @ta, 2), ( 7, @tb, 2), ( 5, @tc, 2),
    ( 2, @ta, 3), ( 1, @tb, 3);

INSERT INTO sessao_treino (nome_treino, data_inicio, data_fim, duracao_min, status, id_usuario, id_treino)
SELECT t.nome,
       TIMESTAMP(CURDATE() - INTERVAL p.dias DAY, '18:15:00'),
       TIMESTAMP(CURDATE() - INTERVAL p.dias DAY, '18:15:00') + INTERVAL (42 + p.passo * 3) MINUTE,
       42 + p.passo * 3, 'Finalizado', @u, t.id_treino
  FROM plano p JOIN treino t ON t.id_treino = p.id_treino;

-- Carga inicial e incremento por sessão de cada exercício
CREATE TEMPORARY TABLE base (id_exercicio INT, carga DOUBLE, inc DOUBLE);
INSERT INTO base VALUES
    (1, 40, 2.5), (2, 12, 1), (12, 20, 2.5),
    (5, 45, 2.5), (4, 35, 2.5), (11, 20, 2),
    (7, 50, 5),   (8, 120, 10), (10, 6, 1);

INSERT INTO registro_carga
    (carga_utilizada, repeticoes_feitas, series_feitas, alerta_sobrecarga, data_registro, id_usuario, id_exercicio, id_sessao)
SELECT b.carga + b.inc * p.passo, it.numero_repeticoes, it.numero_series, 0,
       s.data_inicio + INTERVAL (it.ordem_execucao * 12) MINUTE, @u, it.id_exercicio, s.id_sessao
  FROM sessao_treino s
  JOIN plano p        ON p.id_treino = s.id_treino
                     AND s.data_inicio = TIMESTAMP(CURDATE() - INTERVAL p.dias DAY, '18:15:00')
  JOIN item_treino it ON it.id_treino = s.id_treino
  JOIN base b         ON b.id_exercicio = it.id_exercicio
 WHERE s.id_usuario = @u;

-- Gasto calórico (mesma fórmula da aplicação) ---------------------------------
INSERT INTO gasto_caloricos
    (tipo_exercicio, tempo_atividade, intensidade, resultado, data_registro, id_usuario, id_exercicio, id_sessao)
SELECT CONCAT('Musculação (', g.nome, ')'),
       ROUND(rc.series_feitas * (rc.repeticoes_feitas * 3 + 90) / 60, 1),
       CASE WHEN e.met < 4 THEN 'Leve' WHEN e.met < 6 THEN 'Moderada' ELSE 'Vigorosa' END,
       ROUND(e.met * 78.5 * (rc.series_feitas * (rc.repeticoes_feitas * 3 + 90) / 60) / 60, 1),
       rc.data_registro, @u, rc.id_exercicio, rc.id_sessao
  FROM registro_carga rc
  JOIN exercicio e      ON e.id_exercicio = rc.id_exercicio
  JOIN grupo_muscular g ON g.id_grupo_muscular = e.id_grupo_muscular
 WHERE rc.id_usuario = @u;

-- Totais das sessões ----------------------------------------------------------
UPDATE sessao_treino s
  JOIN (SELECT id_sessao, SUM(carga_utilizada * repeticoes_feitas * series_feitas) AS v
          FROM registro_carga WHERE id_usuario = @u GROUP BY id_sessao) x ON x.id_sessao = s.id_sessao
   SET s.volume_total = x.v;

UPDATE sessao_treino s
  JOIN (SELECT id_sessao, SUM(resultado) AS k
          FROM gasto_caloricos WHERE id_usuario = @u GROUP BY id_sessao) y ON y.id_sessao = s.id_sessao
   SET s.calorias_estimadas = y.k;

-- Histórico semanal (semana começa na segunda) ------------------------------
INSERT INTO historico_evolucao (data_registro, semana_inicio, volume_treino_semanal, treinos_concluidos, id_usuario)
SELECT MAX(data_fim),
       DATE(data_inicio) - INTERVAL WEEKDAY(data_inicio) DAY,
       SUM(volume_total), COUNT(*), @u
  FROM sessao_treino
 WHERE id_usuario = @u AND status = 'Finalizado'
 GROUP BY DATE(data_inicio) - INTERVAL WEEKDAY(data_inicio) DAY;

-- Um relato de desconforto -----------------------------------------------------
INSERT INTO registro_lesao
    (local_lesao, tipo_desconforto, intensidade_dor, observacoes, carga_relacionada, data_registro, id_usuario, id_exercicio)
VALUES ('Coluna lombar', 'Desconforto articular', 4, 'Senti ao final da última série.', 40,
        TIMESTAMP(CURDATE() - INTERVAL 7 DAY, '18:50:00'), @u, 4);

DROP TEMPORARY TABLE plano;
DROP TEMPORARY TABLE base;
