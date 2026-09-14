const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'server/db.ts');
let content = fs.readFileSync(file, 'utf8');

const target1 = `      await db.schema.createTable('outbound_orders', (table) => {
        table.string('id').primary();
        table.string('po_id').references('id').inTable('purchase_orders').onDelete('CASCADE').unique();
        table.text('markup_data').defaultTo('[]');
        table.boolean('is_printed').defaultTo(false);
        table.string('outbound_date').nullable();
        table.string('invoice_no').nullable();
        table.boolean('is_invoiced').defaultTo(false);
        table.boolean('is_paid').defaultTo(false);
        table.boolean('is_financials_locked').defaultTo(false);
        table.string('shipping_img_url').nullable();
        table.string('payment_img_url').nullable();
        table.text('receipt_img_urls').nullable();
        table.timestamps(true, true);
      });`;

const replacement1 = `      await db.schema.createTable('outbound_orders', (table) => {
        table.string('id').primary();
        table.string('order_sequence_no').nullable().unique();
        table.text('markup_data').defaultTo('[]');
        table.boolean('is_printed').defaultTo(false);
        table.string('outbound_date').nullable();
        table.string('invoice_no').nullable();
        table.boolean('is_invoiced').defaultTo(false);
        table.boolean('is_paid').defaultTo(false);
        table.boolean('is_financials_locked').defaultTo(false);
        table.string('shipping_img_url').nullable();
        table.string('payment_img_url').nullable();
        table.text('receipt_img_urls').nullable();
        table.text('order_nos').nullable();
        table.text('product_skus').nullable();
        table.text('product_names').nullable();
        table.decimal('total_quantity_pairs', 12, 4).defaultTo(0);
        table.decimal('total_estimated_cost', 12, 4).defaultTo(0);
        table.string('latest_po_created_at').nullable();
        table.timestamps(true, true);
      });`;

content = content.replace(target1, replacement1);

const target2 = `    try {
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
    }`;

// Remove the duplicate block if it's there twice (it is there twice)
let index1 = content.indexOf(target2);
let index2 = content.indexOf(target2, index1 + 1);

if (index2 !== -1) {
  content = content.substring(0, index2) + content.substring(index2 + target2.length);
}

fs.writeFileSync(file, content, 'utf8');
