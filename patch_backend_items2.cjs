const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'server/routes/orders.ts');
let content = fs.readFileSync(file, 'utf8');

const target = `const ordersInSeq = await db('purchase_orders').where({ order_sequence_no: req.params.id }).select('id');`;

const replacement = `const ordersInSeq = await db('purchase_orders')
      .where({ order_sequence_no: req.params.id })
      .andWhereNot({ status: '废弃阻截' })
      .select('id');`;

content = content.replace(target, replacement);

fs.writeFileSync(file, content, 'utf8');
