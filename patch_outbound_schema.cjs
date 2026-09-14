const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'server/db.ts');
let content = fs.readFileSync(file, 'utf8');

const cachingLogic = `
    try {
      const hasOrderNos = await db.schema.hasColumn('outbound_orders', 'order_nos');
      if (!hasOrderNos) {
        await db.schema.alterTable('outbound_orders', (table) => {
          table.text('order_nos').nullable();
          table.text('product_skus').nullable();
          table.text('product_names').nullable();
          table.decimal('total_quantity_pairs', 12, 4).defaultTo(0);
          table.decimal('total_estimated_cost', 12, 4).defaultTo(0);
          table.string('latest_po_created_at').nullable();
        });
      }
    } catch(e) {
      console.warn('Caching columns error', e);
    }
`;

content = content.replace("const hasActionLogs = await db.schema.hasTable('action_logs');", cachingLogic + "\n    const hasActionLogs = await db.schema.hasTable('action_logs');");

fs.writeFileSync(file, content, 'utf8');
