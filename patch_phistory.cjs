const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'server/routes/orders.ts');
let content = fs.readFileSync(file, 'utf8');

const target = `          let pHistory = [];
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
          });`;

const replacement = `          let pHistory = [];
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
          
          // 防重复追加：剔除由当前单据产生的历史记录
          pHistory = pHistory.filter(h => h.orderId !== req.params.id && !(h.reason && h.reason.includes(\`[\${currentOrder.order_no}]\`)));

          pHistory.push({
            orderId: req.params.id,
            date: new Date().toISOString(),
            previousCost: targetProd.latest_purchase_price || 0,
            newCost: newLatestPurchasePrice,
            reason: \`核销单 [\${currentOrder.order_no}] 结算更新 (纯材料总价 ÷ \${qPairs}双)\`
          });`;

content = content.replace(target, replacement);

fs.writeFileSync(file, content, 'utf8');
