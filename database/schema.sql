SET NAMES utf8mb4;

DROP DATABASE IF EXISTS corpus;
CREATE DATABASE corpus
    DEFAULT CHARACTER SET utf8mb4
    DEFAULT COLLATE utf8mb4_unicode_ci;

USE corpus;

CREATE TABLE usuario (
    id_usuario          INT           NOT NULL AUTO_INCREMENT,
    nome_usuario        VARCHAR(50)   NOT NULL,
    email               VARCHAR(100)  NOT NULL,
    senha               VARCHAR(255)  NOT NULL,
    nivel_experiencia   VARCHAR(30)   NOT NULL DEFAULT 'Iniciante',
    peso_kg             DECIMAL(5,2)  NULL,
    altura_cm           SMALLINT      NULL,
    data_cadastro       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT pk_usuario PRIMARY KEY (id_usuario),
    CONSTRAINT uk_usuario_email UNIQUE (email),
    CONSTRAINT ck_usuario_nivel CHECK (nivel_experiencia IN ('Iniciante', 'Intermediário', 'Avançado')),
    CONSTRAINT ck_usuario_peso CHECK (peso_kg IS NULL OR peso_kg BETWEEN 20 AND 400),
    CONSTRAINT ck_usuario_altura CHECK (altura_cm IS NULL OR altura_cm BETWEEN 80 AND 260)
) ENGINE = InnoDB;

CREATE TABLE grupo_muscular (
    id_grupo_muscular   INT           NOT NULL AUTO_INCREMENT,
    nome                VARCHAR(50)   NOT NULL,

    CONSTRAINT pk_grupo_muscular PRIMARY KEY (id_grupo_muscular),
    CONSTRAINT uk_grupo_muscular_nome UNIQUE (nome)
) ENGINE = InnoDB;

CREATE TABLE exercicio (
    id_exercicio          INT           NOT NULL AUTO_INCREMENT,
    nome                  VARCHAR(100)  NOT NULL,
    url_video             VARCHAR(255)  NOT NULL,
    url_thumb             VARCHAR(255)  NULL,
    instrucoes_tecnicas   TEXT          NOT NULL,
    alertas_seguranca     TEXT          NULL,
    dicas                 TEXT          NULL,
    musculos_secundarios  VARCHAR(150)  NULL,
    equipamento           VARCHAR(100)  NULL,
    nivel_dificuldade     VARCHAR(30)   NOT NULL DEFAULT 'Iniciante',
    met                   DECIMAL(4,1)  NOT NULL DEFAULT 5.0,
    id_grupo_muscular     INT           NOT NULL,

    CONSTRAINT pk_exercicio PRIMARY KEY (id_exercicio),
    CONSTRAINT fk_exercicio_grupo FOREIGN KEY (id_grupo_muscular)
        REFERENCES grupo_muscular (id_grupo_muscular),
    CONSTRAINT ck_exercicio_nivel CHECK (nivel_dificuldade IN ('Iniciante', 'Intermediário', 'Avançado')),
    CONSTRAINT ck_exercicio_met CHECK (met > 0)
) ENGINE = InnoDB;

CREATE INDEX ix_exercicio_grupo ON exercicio (id_grupo_muscular);

CREATE TABLE treino (
    id_treino      INT           NOT NULL AUTO_INCREMENT,
    nome           VARCHAR(100)  NOT NULL,
    data_criacao   DATETIME      NOT NULL,
    id_usuario     INT           NOT NULL,

    CONSTRAINT pk_treino PRIMARY KEY (id_treino),
    CONSTRAINT fk_treino_usuario FOREIGN KEY (id_usuario)
        REFERENCES usuario (id_usuario) ON DELETE CASCADE
) ENGINE = InnoDB;

CREATE TABLE item_treino (
    id_item_treino      INT   NOT NULL AUTO_INCREMENT,
    ordem_execucao      INT   NOT NULL,
    numero_series       INT   NOT NULL,
    numero_repeticoes   INT   NOT NULL,
    tempo_descanso_seg  INT   NOT NULL DEFAULT 90,
    id_treino           INT   NOT NULL,
    id_exercicio        INT   NOT NULL,

    CONSTRAINT pk_item_treino PRIMARY KEY (id_item_treino),
    CONSTRAINT fk_item_treino_treino FOREIGN KEY (id_treino)
        REFERENCES treino (id_treino) ON DELETE CASCADE,
    CONSTRAINT fk_item_treino_exercicio FOREIGN KEY (id_exercicio)
        REFERENCES exercicio (id_exercicio),
    CONSTRAINT uk_item_treino_ordem UNIQUE (id_treino, ordem_execucao),
    CONSTRAINT ck_item_treino_series CHECK (numero_series BETWEEN 1 AND 20),
    CONSTRAINT ck_item_treino_reps CHECK (numero_repeticoes BETWEEN 1 AND 25),
    CONSTRAINT ck_item_treino_descanso CHECK (tempo_descanso_seg BETWEEN 0 AND 600)
) ENGINE = InnoDB;

CREATE TABLE sessao_treino (
    id_sessao            INT           NOT NULL AUTO_INCREMENT,
    nome_treino          VARCHAR(100)  NOT NULL,
    data_inicio          DATETIME      NOT NULL,
    data_fim             DATETIME      NULL,
    duracao_min          INT           NULL,
    volume_total         DOUBLE        NOT NULL DEFAULT 0,
    calorias_estimadas   DOUBLE        NOT NULL DEFAULT 0,
    status               VARCHAR(20)   NOT NULL DEFAULT 'Em andamento',
    id_usuario           INT           NOT NULL,
    id_treino            INT           NULL,

    CONSTRAINT pk_sessao_treino PRIMARY KEY (id_sessao),
    CONSTRAINT fk_sessao_usuario FOREIGN KEY (id_usuario)
        REFERENCES usuario (id_usuario) ON DELETE CASCADE,
    CONSTRAINT fk_sessao_treino FOREIGN KEY (id_treino)
        REFERENCES treino (id_treino) ON DELETE SET NULL,
    CONSTRAINT ck_sessao_status CHECK (status IN ('Em andamento', 'Finalizado'))
) ENGINE = InnoDB;

CREATE INDEX ix_sessao_usuario_data ON sessao_treino (id_usuario, data_inicio);

CREATE TABLE registro_carga (
    id_registro_carga   INT        NOT NULL AUTO_INCREMENT,
    carga_utilizada     DOUBLE     NOT NULL,
    repeticoes_feitas   INT        NOT NULL,
    series_feitas       INT        NOT NULL DEFAULT 1,
    alerta_sobrecarga   TINYINT(1) NOT NULL DEFAULT 0,
    data_registro       DATETIME   NOT NULL,
    id_usuario          INT        NOT NULL,
    id_exercicio        INT        NOT NULL,
    id_sessao           INT        NULL,

    CONSTRAINT pk_registro_carga PRIMARY KEY (id_registro_carga),
    CONSTRAINT fk_registro_carga_usuario FOREIGN KEY (id_usuario)
        REFERENCES usuario (id_usuario) ON DELETE CASCADE,
    CONSTRAINT fk_registro_carga_exercicio FOREIGN KEY (id_exercicio)
        REFERENCES exercicio (id_exercicio),
    CONSTRAINT fk_registro_carga_sessao FOREIGN KEY (id_sessao)
        REFERENCES sessao_treino (id_sessao) ON DELETE CASCADE,
    CONSTRAINT ck_registro_carga_carga CHECK (carga_utilizada >= 0 AND carga_utilizada <= 1000),
    CONSTRAINT ck_registro_carga_reps CHECK (repeticoes_feitas BETWEEN 0 AND 25)
) ENGINE = InnoDB;

CREATE INDEX ix_registro_carga_usuario_ex ON registro_carga (id_usuario, id_exercicio, data_registro);

CREATE TABLE registro_lesao (
    id_registro_lesao   INT           NOT NULL AUTO_INCREMENT,
    local_lesao         VARCHAR(100)  NOT NULL,
    tipo_desconforto    VARCHAR(100)  NOT NULL,
    intensidade_dor     INT           NOT NULL,
    observacoes         TEXT          NULL,
    carga_relacionada   DOUBLE        NULL,
    data_registro       DATETIME      NOT NULL,
    id_usuario          INT           NOT NULL,
    id_exercicio        INT           NULL,
    id_registro_carga   INT           NULL,

    CONSTRAINT pk_registro_lesao PRIMARY KEY (id_registro_lesao),
    CONSTRAINT fk_registro_lesao_usuario FOREIGN KEY (id_usuario)
        REFERENCES usuario (id_usuario) ON DELETE CASCADE,
    CONSTRAINT fk_registro_lesao_exercicio FOREIGN KEY (id_exercicio)
        REFERENCES exercicio (id_exercicio) ON DELETE SET NULL,
    CONSTRAINT fk_registro_lesao_carga FOREIGN KEY (id_registro_carga)
        REFERENCES registro_carga (id_registro_carga) ON DELETE SET NULL,
    CONSTRAINT ck_registro_lesao_intensidade CHECK (intensidade_dor BETWEEN 1 AND 10)
) ENGINE = InnoDB;

CREATE TABLE historico_evolucao (
    id_historico            INT       NOT NULL AUTO_INCREMENT,
    data_registro           DATETIME  NOT NULL,
    semana_inicio           DATE      NOT NULL,
    volume_treino_semanal   DOUBLE    NOT NULL,
    treinos_concluidos      INT       NOT NULL DEFAULT 0,
    id_usuario              INT       NOT NULL,

    CONSTRAINT pk_historico_evolucao PRIMARY KEY (id_historico),
    CONSTRAINT fk_historico_usuario FOREIGN KEY (id_usuario)
        REFERENCES usuario (id_usuario) ON DELETE CASCADE,
    CONSTRAINT uk_historico_semana UNIQUE (id_usuario, semana_inicio)
) ENGINE = InnoDB;

CREATE TABLE gasto_caloricos (
    id_gasto_calorico   INT           NOT NULL AUTO_INCREMENT,
    tipo_exercicio      VARCHAR(100)  NOT NULL,
    tempo_atividade     DOUBLE        NOT NULL,
    intensidade         VARCHAR(30)   NOT NULL,
    resultado           DOUBLE        NOT NULL,
    data_registro       DATETIME      NOT NULL,
    id_usuario          INT           NOT NULL,
    id_exercicio        INT           NOT NULL,
    id_sessao           INT           NULL,

    CONSTRAINT pk_gasto_caloricos PRIMARY KEY (id_gasto_calorico),
    CONSTRAINT fk_gasto_usuario FOREIGN KEY (id_usuario)
        REFERENCES usuario (id_usuario) ON DELETE CASCADE,
    CONSTRAINT fk_gasto_exercicio FOREIGN KEY (id_exercicio)
        REFERENCES exercicio (id_exercicio),
    CONSTRAINT fk_gasto_sessao FOREIGN KEY (id_sessao)
        REFERENCES sessao_treino (id_sessao) ON DELETE CASCADE,
    CONSTRAINT ck_gasto_valores CHECK (tempo_atividade >= 0 AND resultado >= 0)
) ENGINE = InnoDB;
