const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/StatusModule.tsx');
let content = fs.readFileSync(file, 'utf8');

const target = `      // Loop over each to get the total sum
      for (const item of settlementDetails) {
         const newTotal = parseFloat(item.inputCostStr) || 0;
         totalNewCost += newTotal;
      }`;

const replacement = `      // Loop over each to get the total sum
      for (const item of settlementDetails) {
         const newTotal = parseFloat(item.inputCostStr);
         if (isNaN(newTotal) || newTotal < 0) {
           setMessage({ text: \`[\${item.name}] 的实际结算总价必须是大于或等于 0 的有效数字\`, type: 'error' });
           return;
         }
         totalNewCost += newTotal;
      }`;

content = content.replace(target, replacement);
fs.writeFileSync(file, content, 'utf8');
