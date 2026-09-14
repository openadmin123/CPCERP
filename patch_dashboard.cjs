const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'server/routes/dashboard.ts');
let content = fs.readFileSync(file, 'utf8');

content = content.replace(
  "const purchases = await db('purchase_orders').select('*').where('is_archived', false);",
  "const purchases = await db('purchase_orders').select('*').where('is_archived', false).whereNotIn('status', ['canceled', '废弃阻截']);"
);

fs.writeFileSync(file, content, 'utf8');
