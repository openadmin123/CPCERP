const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'server/routes/orders.ts');
let content = fs.readFileSync(file, 'utf8');

const deleteRoute = `
// DELETE /api/orders/:id
router.delete('/:id', async (req, res) => {
  try {
    const order = await db('purchase_orders').where({ id: req.params.id }).first();
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }
    
    await db('purchase_orders').where({ id: req.params.id }).del();
    
    if (order.order_sequence_no) {
      await syncOutboundOrder(order.order_sequence_no);
    }
    
    res.json({ message: '删除成功' });
  } catch (error: any) {
    console.error('[DB DELETE ORDER ERROR]:', error);
    res.status(500).json({ error: error.message || error.toString() });
  }
});
`;

if (!content.includes("router.delete('/:id'")) {
  content += deleteRoute;
  fs.writeFileSync(file, content, 'utf8');
}
