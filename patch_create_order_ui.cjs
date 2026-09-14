const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/PurchasingModule.tsx');
let content = fs.readFileSync(file, 'utf8');

const target = `  const executePurchase = async () => {
    if (!activeProduct || structuredBOM.length === 0) return;
    
    try {`;

const replacement = `  const executePurchase = async () => {
    if (!activeProduct || structuredBOM.length === 0) return;
    
    const sequenceNo = orderSequenceNo.trim();
    if (!sequenceNo) {
      showToast('订单序号不能为空，此为出库关联必要字段', 'err');
      return;
    }
    
    try {`;

content = content.replace(target, replacement);

const targetLabel = `<label className="text-sm font-semibold text-slate-700 dark:text-slate-300">订单序号 (选填)</label>`;
const replacementLabel = `<label className="text-sm font-semibold text-slate-700 dark:text-slate-300">订单序号 (必填 - 用于出库合单)</label>`;

content = content.replace(targetLabel, replacementLabel);

fs.writeFileSync(file, content, 'utf8');
