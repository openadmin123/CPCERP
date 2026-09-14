const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'server/routes/orders.ts');
let content = fs.readFileSync(file, 'utf8');

const target = `      if (trxOrder.status !== 'canceled' && trxOrder.status !== '废弃阻截') {
        const orderItems = await trx('purchase_order_items').where({ order_id: req.params.id });
        for (const item of orderItems) {
          if (item.material_id && item.quantity_needed > 0) {
            await trx('materials').where({ id: item.material_id }).increment('stock', item.quantity_needed);
          }
        }
      }
      
      await trx('purchase_orders').where({ id: req.params.id }).del();`;

const replacement = `      if (trxOrder.status !== 'canceled' && trxOrder.status !== '废弃阻截') {
        const orderItems = await trx('purchase_order_items').where({ order_id: req.params.id });
        for (const item of orderItems) {
          if (item.material_id && item.quantity_needed > 0) {
            await trx('materials').where({ id: item.material_id }).increment('stock', item.quantity_needed);
          }
        }
      }
      
      await trx('purchase_order_items').where({ order_id: req.params.id }).del();
      await trx('purchase_orders').where({ id: req.params.id }).del();`;

content = content.replace(target, replacement);

fs.writeFileSync(file, content, 'utf8');
