-- Asegurar la base de datos y cotejamiento UTF8 para tildes y caracteres marinos
CREATE DATABASE IF NOT EXISTS bitarec_db
CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE bitarec_db;

-- 1. Catálogo extensible de Cebos y Mezclas
CREATE TABLE IF NOT EXISTS cebos (
                                     id INT AUTO_INCREMENT PRIMARY KEY,
                                     nombre VARCHAR(60) NOT NULL UNIQUE,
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
                                      latitud DECIMAL(10, 7) NOT NULL,
    longitud DECIMAL(10, 7) NOT NULL,
    profundidad_m DECIMAL(5, 1) NULL,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_puntos_numero ON puntos(numero_sonda);

-- 4. Registro de la parada/tirada de pesca (deriva, meteo y cebo usado)
CREATE TABLE IF NOT EXISTS tiradas (
                                       id INT AUTO_INCREMENT PRIMARY KEY,
                                       punto_id INT NOT NULL,
                                       cebo_id INT NOT NULL,
                                       fecha_hora DATETIME DEFAULT CURRENT_TIMESTAMP,
                                       rumbo_grados SMALLINT UNSIGNED NULL,
                                       velocidad_nudos DECIMAL(3, 1) NULL,
    viento_dir VARCHAR(10) NULL,
    viento_nudos DECIMAL(3, 1) NULL,
    mar_estado VARCHAR(30) NULL,
    marea_estado VARCHAR(20) NULL,
    peso_total_kg DECIMAL(5, 2) NULL,
    notas TEXT NULL,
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
    talla ENUM('Pequeño', 'Mediano', 'Grande') NOT NULL DEFAULT 'Mediano',
    PRIMARY KEY (tirada_id, especie_id),
    CONSTRAINT fk_te_tirada FOREIGN KEY (tirada_id)
    REFERENCES tiradas(id) ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_te_especie FOREIGN KEY (especie_id)
    REFERENCES especies(id) ON UPDATE CASCADE ON DELETE RESTRICT
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Semilla inicial con datos de prueba
INSERT IGNORE INTO cebos (nombre) VALUES
('Gamba'), ('Calamar'), ('Gamba / Calamar'), ('Sardina'), ('Coreano'), ('Vinilo');

INSERT IGNORE INTO especies (nombre) VALUES
('Serrano'), ('Araña'), ('Doncella'), ('Sargo'), ('Pajel'), ('Dorada');