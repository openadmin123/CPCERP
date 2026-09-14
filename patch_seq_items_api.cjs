const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'server/routes/orders.ts');
let content = fs.readFileSync(file, 'utf8');

// 1. 新增明确基于 sequence_no 聚合的明细接口
const targetGetItems = `router.get('/:id/items', async (req, res) => {
  try {
    // If the ID matches a sequence number, we fetch for all orders in that sequence
    const ordersInSeq = await db('purchase_orders')
      .where({ order_sequence_no: req.params.id })
      .whereNotIn('status', ['canceled', '废弃阻截'])
      .select('id');
    const orderIds = ordersInSeq.length > 0 ? ordersInSeq.map(o => o.id) : [req.params.id];

    const items = await db('purchase_order_items')
      .join('materials', 'purchase_order_items.material_id', '=', 'materials.id')
      .select(
        'purchase_order_items.*',
        'materials.sku as material_sku',
        'materials.name as material_name'
      )
      .whereIn('purchase_order_items.order_id', orderIds);`;

const replacementGetItems = `// 明确分离按单号查明细 (PO 追踪模块使用)
router.get('/:id/items', async (req, res) => {
  try {
    const items = await db('purchase_order_items')
      .join('materials', 'purchase_order_items.material_id', '=', 'materials.id')
      .select(
        'purchase_order_items.*',
        'materials.sku as material_sku',
        'materials.name as material_name'
      )
      .where('purchase_order_items.order_id', req.params.id);`;

content = content.replace(targetGetItems, replacementGetItems);

// 插入专门按 sequence_no 聚合明细的接口
const insertSeqItemsAPI = `
// 明确分离按序列号查聚合明细 (出库打印模块使用)
router.get('/sequence/:seq_no/items', async (req, res) => {
  try {
    const ordersInSeq = await db('purchase_orders')
      .where({ order_sequence_no: req.params.seq_no })
      .whereNotIn('status', ['canceled'])
      .select('id');
      
    if (ordersInSeq.length === 0) {
       return res.json([]);
    }
    
    const orderIds = ordersInSeq.map(o => o.id);

    const items = await db('purchase_order_items')
      .join('materials', 'purchase_order_items.material_id', '=', 'materials.id')
      .select(
        'purchase_order_items.*',
        'materials.sku as material_sku',
        'materials.name as material_name'
      )
      .whereIn('purchase_order_items.order_id', orderIds);

    const formattedItems = items.map(i => ({
      id: i.id,
      orderId: i.order_id,
      materialId: i.material_id,
      materialSku: i.material_sku,
      materialName: i.material_name,
      quantityNeeded: parseFloat(i.quantity_needed) || 0,
      price: parseFloat(i.price) || 0,
      unit: i.unit,
      totalCost: parseFloat(i.total_cost) || 0
    }));

    res.json(formattedItems);
  } catch (err: any) {
    console.error('[DB GET SEQUENCE ITEMS ERROR]:', err);
    res.status(500).json({ error: err.message || err.toString() });
  }
});

`;

// 找到 router.get('/:id/items', ...) 之前的位置插入
content = content.replace("router.get('/:id/items', async (req, res) => {", insertSeqItemsAPI + "router.get('/:id/items', async (req, res) => {");

fs.writeFileSync(file, content, 'utf8');
