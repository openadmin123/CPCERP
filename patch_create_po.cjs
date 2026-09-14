const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'server/routes/orders.ts');
let content = fs.readFileSync(file, 'utf8');

const target = `    if (!success) {
      throw new Error(\`并发创建订单失败，系统已自动重试 \${MAX_RETRIES} 次，请稍后再试。\`);
    }

    res.status(201).json({ id: orderId, orderNo });`;

const replacement = `    if (!success) {
      throw new Error(\`并发创建订单失败，系统已自动重试 \${MAX_RETRIES} 次，请稍后再试。\`);
    }

    if (orderSequenceNo) {
      try {
        await syncOutboundOrder(orderSequenceNo);
      } catch (syncError) {
        console.error('[DB SYNC OUTBOUND ERROR]: 新建采购单后同步出库数据失败，但不影响订单创建:', syncError);
      }
    }

    res.status(201).json({ id: orderId, orderNo });`;

content = content.replace(target, replacement);
fs.writeFileSync(file, content, 'utf8');
