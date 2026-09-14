const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'server/routes/orders.ts');
let content = fs.readFileSync(file, 'utf8');

const target = `    const items = await db('purchase_order_items')
      .join('materials', 'purchase_order_items.material_id', '=', 'materials.id')
      .select(
        'purchase_order_items.*',
        'materials.sku as material_sku',
        'materials.name as material_name'
      )
      .where({ 'purchase_order_items.order_id': req.params.id });`;

const replacement = `    // If the ID matches a sequence number, we fetch for all orders in that sequence
    const ordersInSeq = await db('purchase_orders').where({ order_sequence_no: req.params.id }).select('id');
    const orderIds = ordersInSeq.length > 0 ? ordersInSeq.map(o => o.id) : [req.params.id];

    const items = await db('purchase_order_items')
      .join('materials', 'purchase_order_items.material_id', '=', 'materials.id')
      .select(
        'purchase_order_items.*',
        'materials.sku as material_sku',
        'materials.name as material_name'
      )
      .whereIn('purchase_order_items.order_id', orderIds);`;

content = content.replace(target, replacement);

fs.writeFileSync(file, content, 'utf8');
