const BigNumber = require('bignumber.js');

const rawOrders = [
  { id: 1, orderSequenceNo: 'S-1', orderNo: 'P-1', productSku: 'SKU1', productName: 'A', quantityPairs: 100, totalEstimatedCost: 1000 },
  { id: 2, orderSequenceNo: 'S-1', orderNo: 'P-2', productSku: 'SKU1', productName: 'A', quantityPairs: 200, totalEstimatedCost: 2000 },
  { id: 3, orderSequenceNo: 'S-1', orderNo: 'P-3', productSku: 'SKU2', productName: 'B', quantityPairs: 150, totalEstimatedCost: 1500 }
];

const map = new Map();
rawOrders.forEach(po => {
  const seq = po.orderSequenceNo || po.orderNo; // Fallback just in case
  if (!map.has(seq)) {
    map.set(seq, {
      ...po,
      id: seq, // use seq as id for keys and api calls
      originalIds: [po.id],
      orderNos: [po.orderNo],
      quantityPairs: new BigNumber(po.quantityPairs),
      totalEstimatedCost: new BigNumber(po.totalEstimatedCost),
      // we need to handle multiple SKUs maybe? The table has productSku and productName.
      // If a sequence has multiple SKUs, we can join them or array them.
      // Task 4 says: "Secondary Merging (SKU Level): Inside each '序号' group, if items share the exact same SKU, mathematically merge them using bignumber.js"
      itemsBySku: {
        [po.productSku]: { ...po, quantityPairs: new BigNumber(po.quantityPairs), totalEstimatedCost: new BigNumber(po.totalEstimatedCost) }
      }
    });
  } else {
    const existing = map.get(seq);
    existing.originalIds.push(po.id);
    existing.orderNos.push(po.orderNo);
    existing.quantityPairs = existing.quantityPairs.plus(po.quantityPairs);
    existing.totalEstimatedCost = existing.totalEstimatedCost.plus(po.totalEstimatedCost);
    
    if (existing.itemsBySku[po.productSku]) {
      existing.itemsBySku[po.productSku].quantityPairs = existing.itemsBySku[po.productSku].quantityPairs.plus(po.quantityPairs);
      existing.itemsBySku[po.productSku].totalEstimatedCost = existing.itemsBySku[po.productSku].totalEstimatedCost.plus(po.totalEstimatedCost);
    } else {
      existing.itemsBySku[po.productSku] = { ...po, quantityPairs: new BigNumber(po.quantityPairs), totalEstimatedCost: new BigNumber(po.totalEstimatedCost) };
    }
  }
});

const grouped = Array.from(map.values()).map(g => {
  g.quantityPairs = g.quantityPairs.toNumber();
  g.totalEstimatedCost = g.totalEstimatedCost.toNumber();
  g.orderNo = g.orderNos.join(', ');
  g.productSku = Object.values(g.itemsBySku).map(i => i.productSku).join(' | ');
  g.productName = Object.values(g.itemsBySku).map(i => i.productName).join(' | ');
  // You can also just keep it simple if sequences usually have 1 SKU, but we handle multiple by joining strings
  return g;
});
console.log(grouped);
