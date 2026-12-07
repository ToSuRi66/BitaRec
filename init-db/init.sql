-- Asegurar la base de datos y cotejamiento UTF8 para tildes y caracteres marinos
CREATE DATABASE IF NOT EXISTS bitarec_db
    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE bitarec_db;

-- 1. Catálogo extensible de Cebos y Mezclas
CREATE TABLE IF NOT EXISTS cebos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(60) NOT NULL UNIQUE,
    es_natural BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Catálogo extensible de Peces / Especies
CREATE TABLE IF NOT EXISTS especies (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(60) NOT NULL UNIQUE,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Marcas fijas de la Sonda / Plotter
CREATE TABLE IF NOT EXISTS puntos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    numero_sonda INT NOT NULL UNIQUE,
    nombre VARCHAR(80) NULL,
    latitud DECIMAL(10, 7) NOT NULL,
    longitud DECIMAL(10, 7) NOT NULL,
    profundidad_m DECIMAL(5, 1) NULL,
    tipo_fondo VARCHAR(30) NULL,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Registro de la parada/tirada de pesca (deriva, meteo y cebo usado)
CREATE TABLE IF NOT EXISTS tiradas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    punto_id INT NOT NULL,
    cebo_id INT NOT NULL,
    modalidad VARCHAR(30) NULL,
    fecha_hora DATETIME DEFAULT CURRENT_TIMESTAMP,
    rumbo_grados SMALLINT UNSIGNED NULL,
    velocidad_nudos DECIMAL(3, 1) NULL,
    viento_dir VARCHAR(30) NULL,
    viento_nudos DECIMAL(3, 1) NULL,
    mar_estado VARCHAR(30) NULL,
    marea_estado VARCHAR(20) NULL,
    cielo_estado VARCHAR(30) NULL,
    peso_total_kg DECIMAL(5, 2) NULL,
    notas TEXT NULL,
    foto_archivo VARCHAR(120) NULL,
    CONSTRAINT fk_tirada_punto FOREIGN KEY (punto_id)
        REFERENCES puntos(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_tirada_cebo FOREIGN KEY (cebo_id)
        REFERENCES cebos(id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_tiradas_fecha ON tiradas(fecha_hora);

-- 5. Relación cualitativa de especies por parada
CREATE TABLE IF NOT EXISTS tirada_especies (
    tirada_id INT NOT NULL,
    especie_id INT NOT NULL,
    actividad ENUM('Poco', 'Normal', 'Mucho') NOT NULL DEFAULT 'Normal',
    talla SET('Inferior minima', 'Pequeño', 'Mediano', 'Grande') NOT NULL DEFAULT 'Mediano',
    altura_fondo SET('Fondo', 'Medio fondo') NOT NULL DEFAULT 'Fondo',
    PRIMARY KEY (tirada_id, especie_id),
    CONSTRAINT fk_te_tirada FOREIGN KEY (tirada_id)
        REFERENCES tiradas(id) ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_te_especie FOREIGN KEY (especie_id)
        REFERENCES especies(id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Semilla inicial con datos de prueba
INSERT IGNORE INTO cebos (nombre, es_natural) VALUES
    ('Gamba', TRUE),
    ('Calamar', TRUE),
    ('Gamba / Calamar', TRUE),
    ('Sardina', TRUE),
    ('Coreano', TRUE),
    ('Vinilo', FALSE);

INSERT IGNORE INTO especies (nombre) VALUES
    ('Serrano'), ('Araña'), ('Doncella'), ('Sargo'), ('Pajel'), ('Dorada');
