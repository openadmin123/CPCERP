const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'server/routes/orders.ts');
let content = fs.readFileSync(file, 'utf8');

const target = `router.put('/:id/status', async (req, res) => {
  const { status, totalEstimatedCost, items } = req.body;

  const normalizedStatus = status === '废弃阻截' ? 'canceled' : status;
  const validStatuses = ['pending', 'processing', 'completed', 'canceled'];

  if (typeof normalizedStatus !== 'string' || !validStatuses.includes(normalizedStatus)) {
    return res.status(400).json({
      error: \`非法操作：不支持的单据状态 [\${String(status)}]\`
    });
  }

  try {
    await db.transaction(async (trx) => {
      // Fetch current order to check status change
      const currentOrder = await trx('purchase_orders').where({ id: req.params.id }).first();
      if (!currentOrder) {
        throw new Error('Order not found');
      }

      const updateData: any = { status: normalizedStatus, updated_at: trx.fn.now() };
      if (totalEstimatedCost !== undefined) {
        updateData.total_estimated_cost = parseFloat(totalEstimatedCost) || 0;
      }
      await trx('purchase_orders')
        .where({ id: req.params.id })
        .update(updateData);
        
      if (items && Array.isArray(items)) {
        for (const item of items) {
          if (item.id && item.totalCost !== undefined) {
            const newTotalCost = parseFloat(item.totalCost);
            if (isNaN(newTotalCost) || newTotalCost < 0) {
              throw new Error(\`非法操作：无效的结算总金额 [id: \${item.id}]\`);
            }
            
            // Recalculate the unit price to maintain data integrity
            const currentItem = await trx('purchase_order_items').where({ id: item.id }).first();
            if (currentItem && currentItem.quantity_needed > 0) {
              const newPrice = newTotalCost / currentItem.quantity_needed;
              await trx('purchase_order_items')
                .where({ id: item.id })
                .update({ 
                  total_cost: newTotalCost,
                  price: newPrice 
                });
            } else {
              await trx('purchase_order_items')
                .where({ id: item.id })
                .update({ total_cost: newTotalCost });
            }
          }
        }
      }

      // Handle stock reversion if status changed to/from 'canceled'`;

const replacement = `router.put('/:id/status', async (req, res) => {
  const { status, items } = req.body;

  const normalizedStatus = status === '废弃阻截' ? 'canceled' : status;
  const validStatuses = ['pending', 'processing', 'completed', 'canceled'];

  if (typeof normalizedStatus !== 'string' || !validStatuses.includes(normalizedStatus)) {
    return res.status(400).json({
      error: \`非法操作：不支持的单据状态 [\${String(status)}]\`
    });
  }

  if (items && Array.isArray(items)) {
    for (const item of items) {
      if (item.id && item.totalCost !== undefined) {
        const val = Number(item.totalCost);
        if (!Number.isFinite(val) || val < 0) {
          return res.status(400).json({ error: \`非法操作：无效的结算总金额 [id: \${item.id}]\` });
        }
      }
    }
  }

  try {
    await db.transaction(async (trx) => {
      // Fetch current order to check status change
      const currentOrder = await trx('purchase_orders').where({ id: req.params.id }).first();
      if (!currentOrder) {
        throw new Error('Order not found');
      }

      await trx('purchase_orders')
        .where({ id: req.params.id })
        .update({ status: normalizedStatus, updated_at: trx.fn.now() });
        
      let shouldRecalculateTotal = false;

      if (items && Array.isArray(items)) {
        for (const item of items) {
          if (item.id && item.totalCost !== undefined) {
            shouldRecalculateTotal = true;
            const newTotalCost = Number(item.totalCost);
            
            const currentItem = await trx('purchase_order_items')
              .where({ id: item.id, order_id: req.params.id })
              .first();
              
            if (!currentItem) {
              throw new Error(\`非法操作：未找到属于该订单的明细 [id: \${item.id}]\`);
            }
            if (currentItem.quantity_needed <= 0) {
              throw new Error(\`非法操作：明细数量必须大于0才能重新定价 [id: \${item.id}]\`);
            }

            const newPrice = newTotalCost / currentItem.quantity_needed;
            await trx('purchase_order_items')
              .where({ id: item.id })
              .update({ 
                total_cost: newTotalCost,
                price: newPrice 
              });
          }
        }
      }

      if (shouldRecalculateTotal) {
        const allItems = await trx('purchase_order_items').where({ order_id: req.params.id });
        const realTotalCost = allItems.reduce((sum, i) => sum + (Number(i.total_cost) || 0), 0);
        await trx('purchase_orders')
          .where({ id: req.params.id })
          .update({ total_estimated_cost: realTotalCost });
      }

      // Handle stock reversion if status changed to/from 'canceled'`;

content = content.replace(target, replacement);

const targetCatch = `    res.status(500).json({ error: error.message || error.toString() });
  }
});`;

const replacementCatch = `    const msg = error.message || error.toString();
    if (msg.includes('非法操作')) {
      return res.status(400).json({ error: msg });
    }
    res.status(500).json({ error: msg });
  }
});`;

content = content.replace(targetCatch, replacementCatch);

fs.writeFileSync(file, content, 'utf8');
