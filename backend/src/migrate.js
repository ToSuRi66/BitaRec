import { pool } from './db.js';

const MIGRATIONS = [
    {
        id: '001_sync_base_columns',
        description: 'Garanteix es_natural a cebos, viento_dir(30) a tiradas i altura_fondo a tirada_especies',
        statements: [
            `ALTER TABLE cebos
                ADD COLUMN IF NOT EXISTS es_natural BOOLEAN NOT NULL DEFAULT TRUE AFTER nombre`,
            `UPDATE cebos SET es_natural = FALSE WHERE nombre = 'Vinilo'`,
            `ALTER TABLE tiradas
                MODIFY COLUMN viento_dir VARCHAR(30) NULL`,
            `ALTER TABLE tirada_especies
                ADD COLUMN IF NOT EXISTS altura_fondo ENUM('Fondo', 'Medio fondo') NOT NULL DEFAULT 'Fondo' AFTER talla`,
        ],
    },
    {
        id: '002_talla_inferior_minima',
        description: 'Afegeix el valor "Inferior minima" a l\'ENUM talla de tirada_especies',
        statements: [
            `ALTER TABLE tirada_especies
                MODIFY COLUMN talla ENUM('Inferior minima', 'Pequeño', 'Mediano', 'Grande') NOT NULL DEFAULT 'Mediano'`,
        ],
    },
    {
        id: '003_puntos_nombre_tipo_fondo',
        description: 'Afegeix nombre i tipo_fondo opcionals a la taula puntos',
        statements: [
            `ALTER TABLE puntos
                ADD COLUMN IF NOT EXISTS nombre VARCHAR(80) NULL AFTER numero_sonda`,
            `ALTER TABLE puntos
                ADD COLUMN IF NOT EXISTS tipo_fondo VARCHAR(30) NULL AFTER profundidad_m`,
        ],
    },
    {
        id: '004_tiradas_cielo_estado',
        description: 'Afegeix cielo_estado (Sol, Mig ennuvolat, Ennuvolat, Pluja, Boira) a tiradas',
        statements: [
            `ALTER TABLE tiradas
                ADD COLUMN IF NOT EXISTS cielo_estado VARCHAR(30) NULL AFTER marea_estado`,
        ],
    },
    {
        id: '005_multiselect_talla_altura',
        description: 'Converteix talla i altura_fondo de tirada_especies a SET per permetre multiselecció',
        statements: [
            `ALTER TABLE tirada_especies
                MODIFY COLUMN talla VARCHAR(100) NOT NULL DEFAULT 'Mediano',
                MODIFY COLUMN altura_fondo VARCHAR(50) NOT NULL DEFAULT 'Fondo'`,
            `ALTER TABLE tirada_especies
                MODIFY COLUMN talla SET('Inferior minima', 'Pequeño', 'Mediano', 'Grande') NOT NULL DEFAULT 'Mediano',
                MODIFY COLUMN altura_fondo SET('Fondo', 'Medio fondo') NOT NULL DEFAULT 'Fondo'`,
        ],
    },
    {
        id: '006_tiradas_modalidad_foto',
        description: 'Afegeix modalidad (tècnica de pesca) i foto_archivo opcionals a la taula tiradas',
        statements: [
            `ALTER TABLE tiradas
                ADD COLUMN IF NOT EXISTS modalidad VARCHAR(30) NULL AFTER cebo_id`,
            `ALTER TABLE tiradas
                ADD COLUMN IF NOT EXISTS foto_archivo VARCHAR(120) NULL AFTER notas`,
        ],
    },
];

export async function runMigrations() {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS schema_migrations (
            id VARCHAR(64) PRIMARY KEY,
            applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    const [appliedRows] = await pool.query('SELECT id FROM schema_migrations');
    const applied = new Set(appliedRows.map((row) => row.id));

    let newlyApplied = 0;

    for (const migration of MIGRATIONS) {
        if (applied.has(migration.id)) continue;

        for (const sql of migration.statements) {
            await pool.query(sql);
        }

        await pool.query('INSERT INTO schema_migrations (id) VALUES (?)', [migration.id]);
        console.log(`[migrate] Aplicada ${migration.id}: ${migration.description}`);
        newlyApplied += 1;
    }

    if (newlyApplied === 0) {
        console.log(`[migrate] Esquema al dia (${applied.size} migracions aplicades).`);
    }
}
