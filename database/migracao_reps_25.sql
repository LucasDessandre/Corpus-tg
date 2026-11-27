-- =============================================================================
-- Migração: limite de 25 repetições por série (meta do treino e reps feitas).
-- Para bancos criados antes da mudança; o schema.sql já vem com o novo limite.
-- Antes de rodar, confira se não há valores acima de 25:
--   SELECT COUNT(*) FROM registro_carga WHERE repeticoes_feitas > 25;
--   SELECT COUNT(*) FROM item_treino    WHERE numero_repeticoes > 25;
-- =============================================================================
USE corpus;

ALTER TABLE item_treino
    DROP CONSTRAINT ck_item_treino_reps,
    ADD CONSTRAINT ck_item_treino_reps CHECK (numero_repeticoes BETWEEN 1 AND 25);

ALTER TABLE registro_carga
    DROP CONSTRAINT ck_registro_carga_reps,
    ADD CONSTRAINT ck_registro_carga_reps CHECK (repeticoes_feitas BETWEEN 0 AND 25);
