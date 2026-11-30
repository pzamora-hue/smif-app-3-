const fs = require('fs');
const path = require('path');
const pool = require('../db');

const ARCHIVOS_SQL = ['schema.sql', 'entregas.sql', 'rls.sql'];

module.exports = async function initDb() {
  await pool.query('SELECT 1');
  for (const nombre of ARCHIVOS_SQL) {
    const sql = fs.readFileSync(path.join(__dirname, '..', 'sql', nombre), 'utf8');
    await pool.query(sql);
  }
  console.log('Conexión a PostgreSQL verificada y tablas listas.');
};
