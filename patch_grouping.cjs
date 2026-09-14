const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/OutboundModule.tsx');
let content = fs.readFileSync(file, 'utf8');

const targetLoadData = `      setOutboundOrders(Array.isArray(ordersRes.data) ? ordersRes.data : []);`;

const replacementLoadData = `      const rawOrders = Array.isArray(ordersRes.data) ? ordersRes.data : [];
      const map = new Map();
      rawOrders.forEach(po => {
        const seq = po.orderSequenceNo || po.orderNo;
        if (!map.has(seq)) {
          map.set(seq, {
            ...po,
            id: seq, // use seq as the ID for API calls
            originalOrderNos: [po.orderNo],
            mergedQuantity: new BigNumber(po.quantityPairs || 0),
            mergedCost: new BigNumber(po.totalEstimatedCost || 0),
            itemsBySku: {
              [po.productSku]: {
                ...po,
                quantityPairs: new BigNumber(po.quantityPairs || 0),
                totalEstimatedCost: new BigNumber(po.totalEstimatedCost || 0)
              }
            }
          });
        } else {
          const existing = map.get(seq);
          if (!existing.originalOrderNos.includes(po.orderNo)) {
            existing.originalOrderNos.push(po.orderNo);
          }
          existing.mergedQuantity = existing.mergedQuantity.plus(po.quantityPairs || 0);
          existing.mergedCost = existing.mergedCost.plus(po.totalEstimatedCost || 0);
          
          if (existing.itemsBySku[po.productSku]) {
            existing.itemsBySku[po.productSku].quantityPairs = existing.itemsBySku[po.productSku].quantityPairs.plus(po.quantityPairs || 0);
            existing.itemsBySku[po.productSku].totalEstimatedCost = existing.itemsBySku[po.productSku].totalEstimatedCost.plus(po.totalEstimatedCost || 0);
          } else {
            existing.itemsBySku[po.productSku] = {
              ...po,
              quantityPairs: new BigNumber(po.quantityPairs || 0),
              totalEstimatedCost: new BigNumber(po.totalEstimatedCost || 0)
            };
          }
        }
      });
      
      const groupedOrders = Array.from(map.values()).map(g => {
        const skus = Object.values(g.itemsBySku);
        g.quantityPairs = g.mergedQuantity.toNumber();
        g.totalEstimatedCost = g.mergedCost.toNumber();
        g.orderNo = g.originalOrderNos.join(', ');
        g.productSku = skus.map((i: any) => i.productSku).join(' | ');
        g.productName = skus.map((i: any) => i.productName).join(' | ');
        return g;
      });
      
      setOutboundOrders(groupedOrders);`;

content = content.replace(targetLoadData, replacementLoadData);

fs.writeFileSync(file, content, 'utf8');
