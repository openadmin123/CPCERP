const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'server/db.ts');
let content = fs.readFileSync(file, 'utf8');

const tableCreation = `    const hasPlmProducts = await db.schema.hasTable('plm_products');
    if (!hasPlmProducts) {
      await db.schema.createTable('plm_products', (table) => {
        table.string('id').primary();
        table.string('sku').notNullable().unique();
        table.string('last_code').nullable();
        table.string('image_url').nullable();
        table.text('materials_data').nullable();
        table.text('statuses_data').nullable();
        table.string('current_status_name').defaultTo('未开始');
        table.datetime('status_updated_at').nullable();
        table.decimal('progress_percent', 5, 2).defaultTo(0);
        table.decimal('factory_price', 12, 4).defaultTo(0);
        table.integer('fitting_count').defaultTo(0);
        table.text('fitting_summary').nullable();
        table.text('rectification_records_json').nullable();
        table.timestamps(true, true);
      });
    } else {
      const hasFittingCount = await db.schema.hasColumn('plm_products', 'fitting_count');
      if (!hasFittingCount) {
        await db.schema.alterTable('plm_products', (table) => {
          table.integer('fitting_count').defaultTo(0);
          table.text('fitting_summary').nullable();
          table.text('rectification_records_json').nullable();
        });
      }
    }`;

content = content.replace(/    const hasPlmProducts = await db\.schema\.hasTable\('plm_products'\);\n    if \(!hasPlmProducts\) \{\n      await db\.schema\.createTable\('plm_products', \(table\) => \{\n        table\.string\('id'\)\.primary\(\);\n        table\.string\('sku'\)\.notNullable\(\)\.unique\(\);\n        table\.string\('last_code'\)\.nullable\(\);\n        table\.string\('image_url'\)\.nullable\(\);\n        table\.text\('materials_data'\)\.nullable\(\);\n        table\.text\('statuses_data'\)\.nullable\(\);\n        table\.string\('current_status_name'\)\.defaultTo\('未开始'\);\n        table\.datetime\('status_updated_at'\)\.nullable\(\);\n        table\.decimal\('progress_percent', 5, 2\)\.defaultTo\(0\);\n        table\.decimal\('factory_price', 12, 4\)\.defaultTo\(0\);\n        table\.timestamps\(true, true\);\n      \}\);\n    \}/g, tableCreation);

fs.writeFileSync(file, content, 'utf8');
console.log('Patched db.ts for PLM columns');
