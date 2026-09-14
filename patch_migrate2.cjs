const knex = require('knex');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config();

const db = knex({
  client: 'mysql2',
  connection: {
    host: process.env.DB_HOST,
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
  }
});

async function run() {
  try {
    const hasOrderSequenceNo = await db.schema.hasColumn('outbound_orders', 'order_sequence_no');
    if (!hasOrderSequenceNo) {
      await db.schema.alterTable('outbound_orders', (table) => {
        table.string('order_sequence_no').nullable();
      });
      console.log("Column added");
    }

    const records = await db('outbound_orders').select('*');
    for (const r of records) {
      if (!r.order_sequence_no && r.po_id) {
        const po = await db('purchase_orders').where({ id: r.po_id }).first();
        if (po && po.order_sequence_no) {
          await db('outbound_orders').where({ id: r.id }).update({ order_sequence_no: po.order_sequence_no });
        }
      }
    }
    console.log('Migration done');
  } catch(e) {
    console.error(e);
  } finally {
    db.destroy();
  }
}
run();
