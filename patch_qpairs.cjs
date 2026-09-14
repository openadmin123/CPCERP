const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'server/routes/orders.ts');
let content = fs.readFileSync(file, 'utf8');

const target = `          const allItems = await trx('purchase_order_items').where({ order_id: req.params.id });
          const realTotalCost = allItems.reduce((sum, i) => sum + (Number(i.total_cost) || 0), 0);
          const qPairs = currentOrder.quantity_pairs || 1;
          const newLatestPurchasePrice = Number((realTotalCost / qPairs).toFixed(4));

          let pHistory = [];`;

const replacement = `          const allItems = await trx('purchase_order_items').where({ order_id: req.params.id });
          const realTotalCost = allItems.reduce((sum, i) => sum + (Number(i.total_cost) || 0), 0);
          
          const qPairs = Number(currentOrder.quantity_pairs);
          if (!Number.isFinite(qPairs) || qPairs <= 0) {
            throw new Error('非法操作：采购双数无效');
          }
          
          const newLatestPurchasePrice = Number((realTotalCost / qPairs).toFixed(4));

          let pHistory = [];`;

content = content.replace(target, replacement);

fs.writeFileSync(file, content, 'utf8');
