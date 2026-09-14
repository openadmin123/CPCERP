const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'server/routes/orders.ts');
let content = fs.readFileSync(file, 'utf8');

const target = `      if (shouldRecalculateTotal) {
        const allItems = await trx('purchase_order_items').where({ order_id: req.params.id });
        const realTotalCost = allItems.reduce((sum, i) => sum + (Number(i.total_cost) || 0), 0);
        await trx('purchase_orders')
          .where({ id: req.params.id })
          .update({ total_estimated_cost: realTotalCost });
      }

      // Handle stock reversion if status changed to/from 'canceled'`;

const replacement = `      if (shouldRecalculateTotal) {
        const allItems = await trx('purchase_order_items').where({ order_id: req.params.id });
        const realTotalCost = allItems.reduce((sum, i) => sum + (Number(i.total_cost) || 0), 0);
        await trx('purchase_orders')
          .where({ id: req.params.id })
          .update({ total_estimated_cost: realTotalCost });
      }

      // 事务内原子级更新产品历史价格 (仅从非 completed 变成 completed 时)
      if (currentOrder.status !== 'completed' && normalizedStatus === 'completed' && currentOrder.product_id) {
        const targetProd = await trx('products').where({ id: currentOrder.product_id }).first();
        if (targetProd) {
          const allItems = await trx('purchase_order_items').where({ order_id: req.params.id });
          const realTotalCost = allItems.reduce((sum, i) => sum + (Number(i.total_cost) || 0), 0);
          const qPairs = currentOrder.quantity_pairs || 1;
          const newLatestPurchasePrice = Number((realTotalCost / qPairs).toFixed(4));

          let pHistory = [];
          if (targetProd.price_history) {
            try {
              pHistory = typeof targetProd.price_history === 'string' 
                ? JSON.parse(targetProd.price_history) 
                : targetProd.price_history;
              if (!Array.isArray(pHistory)) pHistory = [];
            } catch (e) {
              pHistory = [];
            }
          }

          pHistory.push({
            date: new Date().toISOString(),
            previousCost: targetProd.latest_purchase_price || 0,
            newCost: newLatestPurchasePrice,
            reason: \`核销单 [\${currentOrder.order_no}] 结算更新 (纯材料总价 ÷ \${qPairs}双)\`
          });

          await trx('products').where({ id: targetProd.id }).update({
            latest_purchase_price: newLatestPurchasePrice,
            price_history: JSON.stringify(pHistory)
          });
        }
      }

      // Handle stock reversion if status changed to/from 'canceled'`;

content = content.replace(target, replacement);
fs.writeFileSync(file, content, 'utf8');
