const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/StatusModule.tsx');
let content = fs.readFileSync(file, 'utf8');

const target = `      // Loop over each to get the total sum
      for (const item of settlementDetails) {
         const newTotal = parseFloat(item.inputCostStr);
         if (isNaN(newTotal) || newTotal < 0) {
           setMessage({ text: \`[\${item.name}] 的实际结算总价必须是大于或等于 0 的有效数字\`, type: 'error' });
           return;
         }
         totalNewCost += newTotal;
      }`;

const replacement = `      // Loop over each to get the total sum
      for (const item of settlementDetails) {
         const raw = item.inputCostStr.trim();
         const value = Number(raw);

         if (raw === '' || !Number.isFinite(value) || value < 0) {
           showToast(\`[\${item.name}] 的实际结算总价必须是大于或等于 0 的有效数字\`, 'err');
           return;
         }
         totalNewCost += value;
      }`;

content = content.replace(target, replacement);

const targetFetchAPI = `      // 1. Update the purchase order's total cost and items in DB
      await api.put(\`/orders/\${settlementTargetPO.id}/status\`, {
         status: 'completed',
         totalEstimatedCost: Number(totalNewCost.toFixed(4)),
         items: settlementDetails.map(item => ({`;

const replacementFetchAPI = `      // 1. Update the purchase order's total cost and items in DB
      await api.put(\`/orders/\${settlementTargetPO.id}/status\`, {
         status: 'completed',
         items: settlementDetails.map(item => ({`;

content = content.replace(targetFetchAPI, replacementFetchAPI);
fs.writeFileSync(file, content, 'utf8');
