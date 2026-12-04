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
