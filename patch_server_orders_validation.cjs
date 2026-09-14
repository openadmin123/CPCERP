const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'server/routes/orders.ts');
let content = fs.readFileSync(file, 'utf8');

const target = `      if (items && Array.isArray(items)) {
        for (const item of items) {
          if (item.id && item.totalCost !== undefined) {
            await trx('purchase_order_items')
              .where({ id: item.id })
              .update({ total_cost: parseFloat(item.totalCost) || 0 });
          }
        }
      }`;

const replacement = `      if (items && Array.isArray(items)) {
        for (const item of items) {
          if (item.id && item.totalCost !== undefined) {
            const newTotalCost = parseFloat(item.totalCost);
            if (isNaN(newTotalCost) || newTotalCost < 0) {
              throw new Error(\`非法操作：无效的结算总金额 [id: \${item.id}]\`);
            }
            
            // Recalculate the unit price to maintain data integrity
            const currentItem = await trx('purchase_order_items').where({ id: item.id }).first();
            if (currentItem && currentItem.quantity_needed > 0) {
              const newPrice = newTotalCost / currentItem.quantity_needed;
              await trx('purchase_order_items')
                .where({ id: item.id })
                .update({ 
                  total_cost: newTotalCost,
                  price: newPrice 
                });
            } else {
              await trx('purchase_order_items')
                .where({ id: item.id })
                .update({ total_cost: newTotalCost });
            }
          }
        }
      }`;

content = content.replace(target, replacement);
fs.writeFileSync(file, content, 'utf8');
