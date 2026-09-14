const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'server/services/sync.ts');
let content = fs.readFileSync(file, 'utf8');

const target = `  const existing = await db('outbound_orders')
    .where('order_sequence_no', orderSequenceNo)
    .first();

  if (existing) {
    await db('outbound_orders')
      .where('order_sequence_no', orderSequenceNo)
      .update({
        order_nos: orderNos,
        product_skus: skus,
        product_names: names,
        total_quantity_pairs: totalQty.toNumber(),
        total_estimated_cost: totalCost.toNumber(),
        latest_po_created_at: latestCreatedAt,
        updated_at: db.fn.now()
      });
  } else {
    
    await db('outbound_orders').insert({
      id: crypto.randomUUID(),
      order_sequence_no: orderSequenceNo,
      order_nos: orderNos,
      product_skus: skus,
      product_names: names,
      total_quantity_pairs: totalQty.toNumber(),
      total_estimated_cost: totalCost.toNumber(),
      latest_po_created_at: latestCreatedAt
    });
  }`;

const replacement = `  // 由于当前数据库 order_sequence_no 还未加上 UNIQUE 约束，暂不使用 UPSERT 以避免语法冲突。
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
  });`;

content = content.replace(target, replacement);

fs.writeFileSync(file, content, 'utf8');
