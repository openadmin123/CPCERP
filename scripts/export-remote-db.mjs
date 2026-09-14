import fs from 'node:fs/promises';
import path from 'node:path';
import mysql from 'mysql2/promise';

const envText = await fs.readFile(path.resolve('.env'), 'utf8');
const env = Object.fromEntries(
  envText
    .split(/\r?\n/)
    .filter(line => line && !line.trim().startsWith('#') && line.includes('='))
    .map(line => {
      const [key, ...rest] = line.split('=');
      return [key.trim(), rest.join('=').trim().replace(/^"|"$/g, '')];
    })
);

if (env.DB_CLIENT !== 'mysql') throw new Error('DB_CLIENT is not mysql');

const connection = await mysql.createConnection({
  host: env.DB_HOST,
  port: Number(env.DB_PORT || 3306),
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  charset: 'utf8mb4',
  timezone: 'Z',
  connectTimeout: 15000,
});

const quoteIdentifier = value => `\`${String(value).replaceAll('`', '``')}\``;
const sqlValue = value => {
  if (value === null || value === undefined) return 'NULL';
  if (Buffer.isBuffer(value)) return `X'${value.toString('hex')}'`;
  if (value instanceof Date) return connection.escape(value.toISOString().slice(0, 19).replace('T', ' '));
  return connection.escape(value);
};

const [tables] = await connection.query("SHOW FULL TABLES WHERE Table_type = 'BASE TABLE'");
const tableNames = tables.map(row => Object.values(row)[0]);
const output = [
  '-- CPCERP remote database snapshot',
  `-- Exported at ${new Date().toISOString()}`,
  '-- Source connection details are intentionally omitted.',
  'SET NAMES utf8mb4;',
  'SET FOREIGN_KEY_CHECKS=0;',
  '',
];

for (const tableName of tableNames) {
  const escapedTable = quoteIdentifier(tableName);
  const [[createRow]] = await connection.query(`SHOW CREATE TABLE ${escapedTable}`);
  const createSql = createRow['Create Table'];
  output.push(`DROP TABLE IF EXISTS ${escapedTable};`);
  output.push(`${createSql};`, '');

  const [rows] = await connection.query(`SELECT * FROM ${escapedTable}`);
  if (rows.length === 0) continue;

  const columns = Object.keys(rows[0]).map(quoteIdentifier).join(', ');
  for (const row of rows) {
    const values = Object.keys(row).map(column => sqlValue(row[column])).join(', ');
    output.push(`INSERT INTO ${escapedTable} (${columns}) VALUES (${values});`);
  }
  output.push('');
}

output.push('SET FOREIGN_KEY_CHECKS=1;', '');
await fs.mkdir(path.resolve('database'), { recursive: true });
await fs.writeFile(path.resolve('database/remote-erpcs.sql'), `${output.join('\n')}\n`, 'utf8');
await connection.end();

console.log(`Exported ${tableNames.length} tables to database/remote-erpcs.sql`);
