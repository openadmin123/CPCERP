const fs = require('fs');
const path = require('path');

// 1. server/routes/outbound.ts
const outboundFile = path.join(__dirname, 'server/routes/outbound.ts');
let outboundContent = fs.readFileSync(outboundFile, 'utf8');
outboundContent = outboundContent.replace(
  /\.andWhereNot\('purchase_orders\.status', '废弃阻截'\)/g,
  ".whereNotIn('purchase_orders.status', ['canceled', '废弃阻截'])"
);
fs.writeFileSync(outboundFile, outboundContent, 'utf8');

// 2. server/routes/orders.ts
const ordersFile = path.join(__dirname, 'server/routes/orders.ts');
let ordersContent = fs.readFileSync(ordersFile, 'utf8');
ordersContent = ordersContent.replace(
  /\.andWhereNot\(\{ status: '废弃阻截' \}\)/g,
  ".whereNotIn('status', ['canceled', '废弃阻截'])"
);
fs.writeFileSync(ordersFile, ordersContent, 'utf8');

// 3. server/services/sync.ts
const syncFile = path.join(__dirname, 'server/services/sync.ts');
let syncContent = fs.readFileSync(syncFile, 'utf8');
syncContent = syncContent.replace(
  /\.andWhereNot\('purchase_orders\.status', '废弃阻截'\)/g,
  ".whereNotIn('purchase_orders.status', ['canceled', '废弃阻截'])"
);
fs.writeFileSync(syncFile, syncContent, 'utf8');

console.log('Filters patched successfully.');
