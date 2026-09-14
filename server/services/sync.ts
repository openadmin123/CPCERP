import crypto from 'crypto';
import { db } from '../db';
import BigNumber from 'bignumber.js';

export async function syncOutboundOrder(orderSequenceNo: string) {
  if (!orderSequenceNo) return;
  
  // Exclude '废弃阻截'
  const validOrders = await db('purchase_orders')
    .join('products', 'purchase_orders.product_id', '=', 'products.id')
    .where('purchase_orders.order_sequence_no', orderSequenceNo)
    .whereNotIn('purchase_orders.status', ['canceled', '废弃阻截'])
    .select(
      'purchase_orders.order_no',
      'purchase_orders.quantity_pairs',
      'purchase_orders.total_estimated_cost',
      'purchase_orders.created_at',
      'products.sku as product_sku',
      'products.name as product_name'
    )
    .orderBy('purchase_orders.created_at', 'desc');

  if (validOrders.length === 0) {
    // If no valid orders, we might want to clean up outbound order or just zero it out
    // Actually, keeping the financials might be desired, but quantities = 0
    await db('outbound_orders')
      .where('order_sequence_no', orderSequenceNo)
      .update({
        order_nos: '',
        product_skus: '',
        product_names: '',
        total_quantity_pairs: 0,
        total_estimated_cost: 0,
        latest_po_created_at: null
      }).catch(() => {});
    return;
  }

  const orderNos = validOrders.map(o => o.order_no).join(', ');
  const skus = Array.from(new Set(validOrders.map(o => o.product_sku))).join(' | ');
  const names = Array.from(new Set(validOrders.map(o => o.product_name))).join(' | ');
  
  let totalQty = new BigNumber(0);
  let totalCost = new BigNumber(0);
  
  for (const o of validOrders) {
    totalQty = totalQty.plus(o.quantity_pairs || 0);
    totalCost = totalCost.plus(o.total_estimated_cost || 0);
  }
  
  const latestCreatedAt = validOrders[0].created_at;

  // 由于当前数据库 order_sequence_no 还未加上 UNIQUE 约束，暂不使用 UPSERT 以避免语法冲突。
  // 改为在事务中加锁进行排他查询与写入，防范并发重复创建。
  await db.transaction(async (trx) => {
    // 强制获取排他锁 (forUpdate)
    const existing = await trx('outbound_orders')
      .where('order_sequence_no', orderSequenceNo)
      .forUpdate()
      .first();

    if (existing) {
      await trx('outbound_orders')
        .where('order_sequence_no', orderSequenceNo)
        .update({
          order_nos: orderNos,
          product_skus: skus,
          product_names: names,
          total_quantity_pairs: totalQty.toNumber(),
          total_estimated_cost: totalCost.toNumber(),
          latest_po_created_at: latestCreatedAt,
          updated_at: trx.fn.now()
        });
    } else {
      await trx('outbound_orders').insert({
        id: crypto.randomUUID(),
        order_sequence_no: orderSequenceNo,
        order_nos: orderNos,
        product_skus: skus,
        product_names: names,
        total_quantity_pairs: totalQty.toNumber(),
        total_estimated_cost: totalCost.toNumber(),
        latest_po_created_at: latestCreatedAt
      });
    }
  });
}
