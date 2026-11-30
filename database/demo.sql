SET NAMES utf8mb4;
USE corpus;

DELETE FROM usuario WHERE email = 'demo@corpus.local';

SET @seg = CURDATE() - INTERVAL WEEKDAY(CURDATE()) DAY;
SET @inicio = TIMESTAMP(@seg - INTERVAL 22 DAY, '20:00:00');

INSERT INTO usuario (nome_usuario, email, senha, nivel_experiencia, peso_kg, altura_cm, data_cadastro)
VALUES ('Atleta Demo', 'demo@corpus.local',
        '$2y$10$Ur2MZrSBosq.5vrm5/OCmOpKxGo1Qf7sdI.Ln72l74Mb3bl3lVvby',
        'Iniciante', 78.5, 178, @inicio);
SET @u = LAST_INSERT_ID();

INSERT INTO treino (nome, data_criacao, id_usuario) VALUES ('Treino A — Peito e Tríceps', @inicio, @u);
SET @ta = LAST_INSERT_ID();
INSERT INTO treino (nome, data_criacao, id_usuario) VALUES ('Treino B — Costas e Bíceps', @inicio, @u);
SET @tb = LAST_INSERT_ID();
INSERT INTO treino (nome, data_criacao, id_usuario) VALUES ('Treino C — Pernas e Ombros', @inicio, @u);
SET @tc = LAST_INSERT_ID();

INSERT INTO item_treino (ordem_execucao, numero_series, numero_repeticoes, id_treino, id_exercicio) VALUES
    (1, 4, 10, @ta, 1),  (2, 4, 12, @ta, 2),  (3, 3, 12, @ta, 12),
    (1, 4, 10, @tb, 5),  (2, 4, 10, @tb, 4),  (3, 3, 12, @tb, 11),
    (1, 4, 10, @tc, 7),  (2, 4, 12, @tc, 8),  (3, 3, 10, @tc, 9),  (4, 3, 12, @tc, 10);

CREATE TEMPORARY TABLE plano (semana INT, id_treino INT, inicio DATETIME);
INSERT INTO plano VALUES
    (1, @ta, TIMESTAMP(@seg - INTERVAL 21 DAY, '18:15:00')),
    (1, @tb, TIMESTAMP(@seg - INTERVAL 19 DAY, '18:15:00')),
    (1, @tc, TIMESTAMP(@seg - INTERVAL 17 DAY, '18:15:00')),
    (2, @ta, TIMESTAMP(@seg - INTERVAL 14 DAY, '18:15:00')),
    (2, @tb, TIMESTAMP(@seg - INTERVAL 12 DAY, '18:15:00')),
    (2, @tc, TIMESTAMP(@seg - INTERVAL 10 DAY, '18:15:00')),
    (3, @ta, TIMESTAMP(@seg - INTERVAL  7 DAY, '18:15:00')),
    (3, @tb, TIMESTAMP(@seg - INTERVAL  5 DAY, '18:15:00')),
    (3, @tc, TIMESTAMP(@seg - INTERVAL  3 DAY, '18:15:00'));

INSERT INTO sessao_treino (nome_treino, data_inicio, data_fim, duracao_min, status, id_usuario, id_treino)
SELECT t.nome, p.inicio, p.inicio + INTERVAL (42 + p.semana * 3) MINUTE,
       42 + p.semana * 3, 'Finalizado', @u, t.id_treino
  FROM plano p JOIN treino t ON t.id_treino = p.id_treino;

CREATE TEMPORARY TABLE cargas (id_exercicio INT, semana INT, carga DOUBLE, alerta TINYINT);
INSERT INTO cargas VALUES
    (1, 1, 30, 0),   (1, 2, 32.5, 0),  (1, 3, 35, 0),
    (2, 1, 10, 0),   (2, 2, 11, 0),    (2, 3, 12, 0),
    (12, 1, 15, 0),  (12, 2, 17.5, 0), (12, 3, 20, 0),
    (5, 1, 40, 0),   (5, 2, 42.5, 0),  (5, 3, 45, 0),
    (4, 1, 30, 0),   (4, 2, 32.5, 0),  (4, 3, 35, 0),
    (11, 1, 15, 0),  (11, 2, 17.5, 0), (11, 3, 20, 0),
    (7, 1, 40, 0),   (7, 2, 45, 0),    (7, 3, 50, 0),
    (8, 1, 100, 0),  (8, 2, 140, 1),   (8, 3, 115, 0),
    (9, 1, 10, 0),   (9, 2, 11, 0),    (9, 3, 12, 0),
    (10, 1, 5, 0),   (10, 2, 6, 0),    (10, 3, 7, 0);

INSERT INTO registro_carga
    (carga_utilizada, repeticoes_feitas, series_feitas, alerta_sobrecarga, data_registro, id_usuario, id_exercicio, id_sessao)
SELECT c.carga, it.numero_repeticoes, it.numero_series, c.alerta,
       s.data_inicio + INTERVAL (it.ordem_execucao * 11) MINUTE, @u, it.id_exercicio, s.id_sessao
  FROM sessao_treino s
  JOIN plano p        ON p.id_treino = s.id_treino AND p.inicio = s.data_inicio
  JOIN item_treino it ON it.id_treino = s.id_treino
  JOIN cargas c       ON c.id_exercicio = it.id_exercicio AND c.semana = p.semana
 WHERE s.id_usuario = @u;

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

UPDATE sessao_treino s
  JOIN (SELECT id_sessao, SUM(carga_utilizada * repeticoes_feitas * series_feitas) AS v
          FROM registro_carga WHERE id_usuario = @u GROUP BY id_sessao) x ON x.id_sessao = s.id_sessao
   SET s.volume_total = x.v;

UPDATE sessao_treino s
  JOIN (SELECT id_sessao, SUM(resultado) AS k
          FROM gasto_caloricos WHERE id_usuario = @u GROUP BY id_sessao) y ON y.id_sessao = s.id_sessao
   SET s.calorias_estimadas = y.k;

INSERT INTO historico_evolucao (data_registro, semana_inicio, volume_treino_semanal, treinos_concluidos, id_usuario)
SELECT MAX(data_fim),
       DATE(data_inicio) - INTERVAL WEEKDAY(data_inicio) DAY,
       SUM(volume_total), COUNT(*), @u
  FROM sessao_treino
 WHERE id_usuario = @u AND status = 'Finalizado'
 GROUP BY DATE(data_inicio) - INTERVAL WEEKDAY(data_inicio) DAY;

SELECT rc.id_registro_carga, rc.data_registro INTO @rc_lesao, @dt_lesao
  FROM registro_carga rc
  JOIN sessao_treino s ON s.id_sessao = rc.id_sessao
 WHERE rc.id_usuario = @u AND rc.id_exercicio = 4 AND s.data_inicio = TIMESTAMP(@seg - INTERVAL 5 DAY, '18:15:00');

INSERT INTO registro_lesao
    (local_lesao, tipo_desconforto, intensidade_dor, observacoes, carga_relacionada, data_registro,
     id_usuario, id_exercicio, id_registro_carga)
VALUES ('Coluna lombar', 'Desconforto articular', 4, 'Senti ao final da última série.', 35,
        @dt_lesao + INTERVAL 5 MINUTE, @u, 4, @rc_lesao);

DROP TEMPORARY TABLE plano;
DROP TEMPORARY TABLE cargas;
