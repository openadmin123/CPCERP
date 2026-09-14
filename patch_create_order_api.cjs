const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'server/routes/orders.ts');
let content = fs.readFileSync(file, 'utf8');

const target = `  if (!productId || !quantityPairs) {
    return res.status(400).json({ error: '缺少必填字段' });
  }`;

const replacement = `  if (!productId || !quantityPairs) {
    return res.status(400).json({ error: '缺少必填字段' });
  }

  const sequenceNo = String(orderSequenceNo ?? '').trim();
  if (!sequenceNo) {
    return res.status(400).json({
      error: '订单序号(orderSequenceNo)不能为空，此为出库合单必要关联字段'
    });
  }`;

content = content.replace(target, replacement);

const targetInsert = `            order_sequence_no: orderSequenceNo || '',`;
const replacementInsert = `            order_sequence_no: sequenceNo,`;

content = content.replace(targetInsert, replacementInsert);

const targetSync = `        await syncOutboundOrder(orderSequenceNo);`;
const replacementSync = `        await syncOutboundOrder(sequenceNo);`;

content = content.replace(targetSync, replacementSync);

fs.writeFileSync(file, content, 'utf8');
