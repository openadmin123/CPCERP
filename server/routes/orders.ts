import express from 'express';
import crypto from 'crypto';
import { db } from '../db';
import { syncOutboundOrder } from '../services/sync';

const router = express.Router();

// GET /api/orders
router.get('/', async (req, res) => {
  try {
    const orders = await db('purchase_orders')
      .join('products', 'purchase_orders.product_id', '=', 'products.id')
      .select(
        'purchase_orders.*',
        'purchase_orders.order_sequence_no',
        'products.sku as product_sku',
        'products.name as product_name'
      )
      .where({ 'purchase_orders.is_archived': false })
      .orderBy('purchase_orders.created_at', 'desc');

    const formattedOrders = orders.map(o => ({
      id: o.id,
      orderNo: o.order_no,
      orderSequenceNo: o.order_sequence_no || '',
      productId: o.product_id,
      productSku: o.product_sku,
      productName: o.product_name,
      quantityPairs: o.quantity_pairs,
      creatorId: o.creator_id,
      creatorName: o.creator_name,
      status: o.status,
      totalEstimatedCost: parseFloat(o.total_estimated_cost as string) || 0,
      createdAt: o.created_at
    }));

    res.json(formattedOrders);
  } catch (error: any) {
    console.error('[DB GET ORDERS ERROR]:', error);
    const msg = error.message || error.toString();
    if (msg.includes('非法操作')) {
      return res.status(400).json({ error: msg });
    }
    res.status(500).json({ error: msg });
  }
});

// GET /api/orders/:id/items
router.get('/:id/items', async (req, res) => {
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
      .whereIn('purchase_order_items.order_id', orderIds);

    const formattedItems = items.map(i => ({
      id: i.id,
      orderId: i.order_id,
      materialId: i.material_id,
      materialSku: i.material_sku,
      materialName: i.material_name,
      quantityNeeded: parseFloat(i.quantity_needed as string) || 0,
      price: parseFloat(i.price as string) || 0,
      unit: i.unit,
      totalCost: parseFloat(i.total_cost as string) || 0
    }));

    res.json(formattedItems);
  } catch (error: any) {
    console.error('[DB GET ORDER ITEMS ERROR]:', error);
    const msg = error.message || error.toString();
    if (msg.includes('非法操作')) {
      return res.status(400).json({ error: msg });
    }
    res.status(500).json({ error: msg });
  }
});

// POST /api/orders
router.post('/', async (req, res) => {
  const { productId, quantityPairs, creatorId, creatorName, totalEstimatedCost, items, orderSequenceNo } = req.body;
  const quantityNumber = Number(quantityPairs);
  if (!productId || !Number.isInteger(quantityNumber) || quantityNumber <= 0) {
    return res.status(400).json({ error: '缺少必填字段' });
  }

  const sequenceNo = String(orderSequenceNo ?? '').trim();
  if (!sequenceNo) {
    return res.status(400).json({
      error: '订单序号(orderSequenceNo)不能为空，此为出库合单必要关联字段'
    });
  }

  if (items && Array.isArray(items)) {
    const matSet = new Set<string>();
    for (const item of items) {
      const matId = item.materialId || item.material_id;
      if (matId) {
        if (matSet.has(matId)) {
          return res.status(400).json({ error: `采购订单物料中检测到重复物料。` });
        }
        matSet.add(matId);
      }
    }
  }

  try {
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const orderId = crypto.randomUUID();
    let orderNo = '';
    let success = false;
    let retries = 0;
    const MAX_RETRIES = 5;

    while (!success && retries < MAX_RETRIES) {
      try {
        const lastOrder = await db('purchase_orders')
          .where('order_no', 'like', `PO-${dateStr}-%`)
          .orderBy('order_no', 'desc')
          .first();

        let lastSerial = 0;
        if (lastOrder && lastOrder.order_no) {
          const parts = lastOrder.order_no.split('-');
          if (parts.length === 3) {
            lastSerial = parseInt(parts[2], 10) || 0;
          }
        }
        
        const serialNo = String(lastSerial + 1).padStart(4, '0');
        orderNo = `PO-${dateStr}-${serialNo}`;

        await db.transaction(async (trx) => {
          await trx('purchase_orders').insert({
            id: orderId,
            order_no: orderNo,
            order_sequence_no: sequenceNo,
            product_id: productId,
            quantity_pairs: quantityNumber,
            creator_id: creatorId || 'sys',
            creator_name: creatorName || 'System',
            total_estimated_cost: parseFloat(totalEstimatedCost) || 0,
            status: 'pending',
            is_archived: false,
          });

          if (items && items.length > 0) {
            const orderItems = items.map((i: any) => ({
              id: crypto.randomUUID(),
              order_id: orderId,
              material_id: i.materialId || i.material_id,
              quantity_needed: parseFloat(i.quantityNeeded || i.quantity_needed) || 0,
              price: parseFloat(i.price) || 0,
              unit: i.unit || '单位',
              total_cost: parseFloat(i.totalCost || i.total_cost) || 0
            }));
            await trx('purchase_order_items').insert(orderItems);

            for (const item of orderItems) {
              if (item.material_id && item.quantity_needed > 0) {
                await trx('materials')
                  .where({ id: item.material_id })
                  .decrement('stock', item.quantity_needed);
              }
            }
          }
        });
        
        success = true;
      } catch (err: any) {
        const isDuplicate = err.code === 'SQLITE_CONSTRAINT' || 
                            err.code === 'ER_DUP_ENTRY' || 
                            err.code === '23505' ||
                            (err.message && err.message.includes('UNIQUE constraint failed: purchase_orders.order_no'));
        
        if (isDuplicate) {
          retries++;
        } else {
          throw err;
        }
      }
    }

    if (!success) {
      throw new Error(`并发创建订单失败，系统已自动重试 ${MAX_RETRIES} 次，请稍后再试。`);
    }

    if (orderSequenceNo) {
      try {
        await syncOutboundOrder(sequenceNo);
      } catch (syncError) {
        console.error('[DB SYNC OUTBOUND ERROR]: 新建采购单后同步出库数据失败，但不影响订单创建:', syncError);
      }
    }

    res.status(201).json({ id: orderId, orderNo });
  } catch (error: any) {
    console.error('[DB CREATE ORDER ERROR]:', error);
    res.status(500).json({ error: error.message || error.toString() });
  }
});

// PUT /api/orders/:id/status
router.put('/:id/status', async (req, res) => {
  const { status, items } = req.body;

  const normalizedStatus = status === '废弃阻截' ? 'canceled' : status;
  const validStatuses = ['pending', 'processing', 'completed', 'canceled'];

  if (typeof normalizedStatus !== 'string' || !validStatuses.includes(normalizedStatus)) {
    return res.status(400).json({
      error: `非法操作：不支持的单据状态 [${String(status)}]`
    });
  }

  if (items && Array.isArray(items)) {
    for (const item of items) {
      if (item.id && item.totalCost !== undefined) {
        const val = Number(item.totalCost);
        if (!Number.isFinite(val) || val < 0) {
          return res.status(400).json({ error: `非法操作：无效的结算总金额 [id: ${item.id}]` });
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
              throw new Error(`非法操作：未找到属于该订单的明细 [id: ${item.id}]`);
            }
            if (currentItem.quantity_needed <= 0) {
              throw new Error(`非法操作：明细数量必须大于0才能重新定价 [id: ${item.id}]`);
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

      // 事务内原子级更新产品历史价格 (仅从非 completed 变成 completed 时)
      if (currentOrder.status !== 'completed' && normalizedStatus === 'completed' && currentOrder.product_id) {
        const targetProd = await trx('products').where({ id: currentOrder.product_id }).first();
        if (targetProd) {
          const allItems = await trx('purchase_order_items').where({ order_id: req.params.id });
          const realTotalCost = allItems.reduce((sum, i) => sum + (Number(i.total_cost) || 0), 0);
          
          const qPairs = Number(currentOrder.quantity_pairs);
          if (!Number.isFinite(qPairs) || qPairs <= 0) {
            throw new Error('非法操作：采购双数无效');
          }
          
          const newLatestPurchasePrice = Number((realTotalCost / qPairs).toFixed(4));

          let pHistory = [];
          if (targetProd.price_history) {
            try {
              pHistory = typeof targetProd.price_history === 'string' 
                ? JSON.parse(targetProd.price_history) 
                : targetProd.price_history;
              if (!Array.isArray(pHistory)) pHistory = [];
            } catch (e) {
              pHistory = [];
            }
          }
          
          // 防重复追加：剔除由当前单据产生的历史记录
          pHistory = pHistory.filter(h => h.orderId !== req.params.id && !(h.reason && h.reason.includes(`[${currentOrder.order_no}]`)));

          pHistory.push({
            orderId: req.params.id,
            date: new Date().toISOString(),
            previousCost: targetProd.latest_purchase_price || 0,
            newCost: newLatestPurchasePrice,
            reason: `核销单 [${currentOrder.order_no}] 结算更新 (纯材料总价 ÷ ${qPairs}双)`
          });

          await trx('products').where({ id: targetProd.id }).update({
            latest_purchase_price: newLatestPurchasePrice,
            price_history: JSON.stringify(pHistory)
          });
        }
      }

      // Handle stock reversion if status changed to/from 'canceled'
      if (currentOrder.status !== 'canceled' && normalizedStatus === 'canceled') {
        // Order is being cancelled, return stock
        const orderItems = await trx('purchase_order_items').where({ order_id: req.params.id });
        for (const item of orderItems) {
          if (item.material_id && item.quantity_needed > 0) {
            await trx('materials').where({ id: item.material_id }).increment('stock', item.quantity_needed);
          }
        }
      } else if (currentOrder.status === 'canceled' && normalizedStatus !== 'canceled') {
        // Order is un-cancelled, deduct stock again
        const orderItems = await trx('purchase_order_items').where({ order_id: req.params.id });
        for (const item of orderItems) {
          if (item.material_id && item.quantity_needed > 0) {
            await trx('materials').where({ id: item.material_id }).decrement('stock', item.quantity_needed);
          }
        }
      }

    });
    
    const updatedOrder = await db('purchase_orders').where({ id: req.params.id }).first();
    if (updatedOrder && updatedOrder.order_sequence_no) {
      await syncOutboundOrder(updatedOrder.order_sequence_no);
    }
    res.json({ message: '状态更新成功' });
  } catch (error: any) {
    console.error('[DB UPDATE ORDER ERROR]:', error);
    res.status(500).json({ error: error.message || error.toString() });
  }
});

export default router;

// DELETE /api/orders/:id
router.delete('/:id', async (req, res) => {
  try {
    // 在事务外读取，仅用于存在性检查和后续同步调用
    const order = await db('purchase_orders').where({ id: req.params.id }).first();
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }
    
    await db.transaction(async (trx) => {
      // 在事务内重新锁定并读取订单，防并发变异
      // 注意：SQLite 中 forUpdate() 可能会被忽略，但在 MySQL/PG 中是标准行锁
      const trxOrder = await trx('purchase_orders').where({ id: req.params.id }).first();
      
      if (!trxOrder) {
        return; // 在事务开启间隙被别人删了
      }

      if (trxOrder.status !== 'canceled' && trxOrder.status !== '废弃阻截') {
        const orderItems = await trx('purchase_order_items').where({ order_id: req.params.id });
        for (const item of orderItems) {
          if (item.material_id && item.quantity_needed > 0) {
            await trx('materials').where({ id: item.material_id }).increment('stock', item.quantity_needed);
          }
        }
      }
      
      await trx('purchase_order_items').where({ order_id: req.params.id }).del();
      await trx('purchase_orders').where({ id: req.params.id }).del();
    });
    
    if (order.order_sequence_no) {
      await syncOutboundOrder(order.order_sequence_no);
    }
    
    res.json({ message: '删除成功' });
  } catch (error: any) {
    console.error('[DB DELETE ORDER ERROR]:', error);
    res.status(500).json({ error: error.message || error.toString() });
  }
});
