USE corpus;

ALTER TABLE item_treino
    DROP CONSTRAINT ck_item_treino_reps,
    ADD CONSTRAINT ck_item_treino_reps CHECK (numero_repeticoes BETWEEN 1 AND 25);

ALTER TABLE registro_carga
    DROP CONSTRAINT ck_registro_carga_reps,
    ADD CONSTRAINT ck_registro_carga_reps CHECK (repeticoes_feitas BETWEEN 0 AND 25);
