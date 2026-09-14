const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'server/db.ts');
let content = fs.readFileSync(file, 'utf8');

// Fix SKU Unique
content = content.replace(
  /table\.string\('sku'\)\.notNullable\(\);/,
  "table.string('sku').notNullable().unique();"
);

// Fix TEXT defaults for MySQL compatibility
content = content.replace(
  /table\.text\('materials_data'\)\.defaultTo\('\[\]'\);/,
  "table.text('materials_data').nullable();"
);
content = content.replace(
  /table\.text\('statuses_data'\)\.defaultTo\('\[\]'\);/,
  "table.text('statuses_data').nullable();"
);

fs.writeFileSync(file, content, 'utf8');
console.log('db.ts patched');
