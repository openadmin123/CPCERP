const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/OutboundModule.tsx');
let content = fs.readFileSync(file, 'utf8');

// 1. mergeOrderItems update
const target1 = `  const mergeOrderItems = (details: any[]) => {
    const map = new Map();
    for (const d of details) {
      const mid = d.materialId || d.material_id;
      if (map.has(mid)) {
        const existing = map.get(mid);
        existing.quantityNeeded = new BigNumber(existing.quantityNeeded).plus(d.quantityNeeded || 0).toNumber();
        existing.totalCost = new BigNumber(existing.totalCost).plus(d.totalCost || 0).toNumber();
      } else {
        map.set(mid, { ...d, quantityNeeded: new BigNumber(d.quantityNeeded || 0).toNumber(), totalCost: new BigNumber(d.totalCost || 0).toNumber() });
      }
    }
    return Array.from(map.values());
  };`;

const replace1 = `  const mergeOrderItems = (details: any[]) => {
    const map = new Map();
    for (const d of details) {
      const mid = d.materialId || d.material_id;
      if (map.has(mid)) {
        const existing = map.get(mid);
        existing.quantityNeeded = new BigNumber(existing.quantityNeeded).plus(d.quantityNeeded || 0).toNumber();
        existing.totalCost = new BigNumber(existing.totalCost).plus(d.totalCost || 0).toNumber();
        existing.price = existing.quantityNeeded > 0 
          ? new BigNumber(existing.totalCost).dividedBy(existing.quantityNeeded).toNumber() 
          : 0;
      } else {
        map.set(mid, { 
          ...d, 
          quantityNeeded: new BigNumber(d.quantityNeeded || 0).toNumber(), 
          totalCost: new BigNumber(d.totalCost || 0).toNumber(),
          price: new BigNumber(d.price || 0).toNumber()
        });
      }
    }
    return Array.from(map.values());
  };`;
content = content.replace(target1, replace1);

// 2. handleOpenShipModal updates
const target2 = `  const handleOpenShipModal = async (po: any) => {
    try {
      const res = await api.get(\`/orders/\${po.id}/items\`);
      const details = mergeOrderItems(Array.isArray(res.data) ? res.data : []);
      setShipTargetPO(po);
      
      const savedMarkup = Array.isArray(po.markupData) ? po.markupData : [];

      setShipDetails(details.map(d => {
        const mat = materials.find(m => m.id === (d.materialId || d.material_id));
        const inboundPrice = mat?.price || 0;`;

const replace2 = `  const handleOpenShipModal = async (po: any) => {
    try {
      const ordersRes = await api.get('/orders');
      const seqOrders = ordersRes.data.filter((o: any) => o.orderSequenceNo === po.id && o.status !== 'canceled' && o.status !== '废弃阻截');
      const allCompleted = seqOrders.length > 0 && seqOrders.every((o: any) => o.status === 'completed');
      if (!allCompleted) {
        showToast('该系列存在未核销完成的采购单，正式生成出库单前必须确保核销完毕', 'err');
        return;
      }

      const res = await api.get(\`/orders/\${po.id}/items\`);
      const details = mergeOrderItems(Array.isArray(res.data) ? res.data : []);
      
      const hasZeroQty = details.some(d => d.quantityNeeded <= 0 || new BigNumber(d.quantityNeeded).isNaN());
      if (hasZeroQty) {
        showToast('存在数量为0或无效的物料合并项，无法进行出库定价', 'err');
        return;
      }

      setShipTargetPO(po);
      
      const savedMarkup = Array.isArray(po.markupData) ? po.markupData : [];

      setShipDetails(details.map(d => {
        const inboundPrice = d.price || 0;
        const totalCost = d.totalCost || 0;`;
content = content.replace(target2, replace2);

// 3. handleOpenShipModal shipDetails map
const target3 = `        return {
          id: d.id,
          name: d.materialName,
          sku: d.materialSku,
          inboundPrice,
          qty: d.quantityNeeded,
          unit: d.unit,
          materialId: d.materialId,
          profitInput,
          outboundPrice
        };`;
const replace3 = `        return {
          id: d.id,
          name: d.materialName,
          sku: d.materialSku,
          inboundPrice,
          totalCost,
          qty: d.quantityNeeded,
          unit: d.unit,
          materialId: d.materialId,
          profitInput,
          outboundPrice
        };`;
content = content.replace(target3, replace3);

// 4. handleOpenFinModal updates
const target4 = `  const handleOpenFinModal = async (po: any) => {
    try {
      const res = await api.get(\`/orders/\${po.id}/items\`);
      const details = mergeOrderItems(Array.isArray(res.data) ? res.data : []);
      const savedMarkup = Array.isArray(po.markupData) ? po.markupData : [];

      let totalIn = new BigNumber(0);
      let totalOut = new BigNumber(0);

      details.forEach((d: any) => {
        const mat = materials.find(m => m.id === (d.materialId || d.material_id));
        const inPrice = new BigNumber(mat?.price || 0);
        const existing = savedMarkup.find((m: any) => m.materialId === d.materialId);
        const outPrice = new BigNumber(existing ? existing.outboundPrice : 0);
        const qty = new BigNumber(d.quantityNeeded || 0);
        
        totalIn = totalIn.plus(inPrice.times(qty));
        totalOut = totalOut.plus(outPrice.times(qty));
      });`;

const replace4 = `  const handleOpenFinModal = async (po: any) => {
    try {
      const res = await api.get(\`/orders/\${po.id}/items\`);
      const details = mergeOrderItems(Array.isArray(res.data) ? res.data : []);
      const savedMarkup = Array.isArray(po.markupData) ? po.markupData : [];

      let totalIn = new BigNumber(0);
      let totalOut = new BigNumber(0);

      details.forEach((d: any) => {
        const existing = savedMarkup.find((m: any) => m.materialId === d.materialId);
        const outPrice = new BigNumber(existing ? existing.outboundPrice : 0);
        const qty = new BigNumber(d.quantityNeeded || 0);
        
        // 直接使用合并好的总成本进行累加，避免单价*数量的精度差
        totalIn = totalIn.plus(new BigNumber(d.totalCost || 0));
        totalOut = totalOut.plus(outPrice.times(qty));
      });`;
content = content.replace(target4, replace4);

// 5. totalInbound calculation in render
const target5 = `  const totalInbound = shipDetails.reduce((sum, item) => {
    const p = new BigNumber(item.inboundPrice);
    const q = new BigNumber(item.qty || 0);
    return sum.plus(p.times(q));
  }, new BigNumber(0));`;

const replace5 = `  const totalInbound = shipDetails.reduce((sum, item) => {
    return sum.plus(new BigNumber(item.totalCost || 0));
  }, new BigNumber(0));`;
content = content.replace(target5, replace5);

fs.writeFileSync(file, content, 'utf8');
