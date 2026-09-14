const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/OutboundModule.tsx');
let content = fs.readFileSync(file, 'utf8');

// handleOpenShipModal
const targetOpenShip = `  const handleOpenShipModal = async (po: any) => {
    try {
      const ordersRes = await api.get('/orders');
      const seqOrders = ordersRes.data.filter((o: any) => o.orderSequenceNo === po.id && o.status !== 'canceled' && o.status !== '废弃阻截');
      const allCompleted = seqOrders.length > 0 && seqOrders.every((o: any) => o.status === 'completed');
      if (!allCompleted) {
        showToast('该系列存在未核销完成的采购单，正式生成出库单前必须确保核销完毕', 'err');
        return;
      }

      const res = await api.get(\`/orders/sequence/\${po.id}/items\`);`;

const replacementOpenShip = `  const handleOpenShipModal = async (po: any) => {
    try {
      const seqNo = String(po.orderSequenceNo || po.id || '').trim();
      if (!seqNo) {
        showToast('缺少订单序号，无法操作', 'err');
        return;
      }

      const ordersRes = await api.get('/orders');
      const seqOrders = ordersRes.data.filter((o: any) => String(o.orderSequenceNo).trim() === seqNo && o.status !== 'canceled' && o.status !== '废弃阻截');
      const allCompleted = seqOrders.length > 0 && seqOrders.every((o: any) => o.status === 'completed');
      if (!allCompleted) {
        showToast('该系列存在未核销完成的采购单，正式生成出库单前必须确保核销完毕', 'err');
        return;
      }

      const res = await api.get(\`/orders/\${encodeURIComponent(seqNo)}/items\`);`;
content = content.replace(targetOpenShip, replacementOpenShip);

// handleSaveMarkup
const targetSaveMarkup = `  const handleSaveMarkup = async () => {
    try {
      if (!shipTargetPO) return;
      await api.put(\`/outbound/\${shipTargetPO.id}/markup\`, {`;

const replacementSaveMarkup = `  const handleSaveMarkup = async () => {
    try {
      if (!shipTargetPO) return;
      const seqNo = String(shipTargetPO.orderSequenceNo || shipTargetPO.id || '').trim();
      if (!seqNo) {
        showToast('缺少订单序号，无法操作', 'err');
        return;
      }
      await api.put(\`/outbound/\${encodeURIComponent(seqNo)}/markup\`, {`;
content = content.replace(targetSaveMarkup, replacementSaveMarkup);

// handleOpenPrintModal
const targetOpenPrint = `  const handleOpenPrintModal = async (po: any) => {
    try {
      const res = await api.get(\`/orders/sequence/\${po.id}/items\`);`;

const replacementOpenPrint = `  const handleOpenPrintModal = async (po: any) => {
    try {
      const seqNo = String(po.orderSequenceNo || po.id || '').trim();
      if (!seqNo) {
        showToast('缺少订单序号，无法操作', 'err');
        return;
      }
      const res = await api.get(\`/orders/\${encodeURIComponent(seqNo)}/items\`);`;
content = content.replace(targetOpenPrint, replacementOpenPrint);

// handlePrintConfirm
const targetPrintConfirm = `  const handlePrintConfirm = async () => {
    try {
      if (!printTargetPO) return;
      await api.put(\`/outbound/\${printTargetPO.orderSequenceNo || printTargetPO.id}/print\`);`;

const replacementPrintConfirm = `  const handlePrintConfirm = async () => {
    try {
      if (!printTargetPO) return;
      const seqNo = String(printTargetPO.orderSequenceNo || printTargetPO.id || '').trim();
      if (!seqNo) {
        showToast('缺少订单序号，无法操作', 'err');
        return;
      }
      await api.put(\`/outbound/\${encodeURIComponent(seqNo)}/print\`);`;
content = content.replace(targetPrintConfirm, replacementPrintConfirm);

// handleOpenFinModal
const targetOpenFinancials = `  const handleOpenFinModal = async (po: any) => {
    try {
      const res = await api.get(\`/orders/sequence/\${po.id}/items\`);`;

const replacementOpenFinancials = `  const handleOpenFinModal = async (po: any) => {
    try {
      const seqNo = String(po.orderSequenceNo || po.id || '').trim();
      if (!seqNo) {
        showToast('缺少订单序号，无法操作', 'err');
        return;
      }
      const res = await api.get(\`/orders/\${encodeURIComponent(seqNo)}/items\`);`;
content = content.replace(targetOpenFinancials, replacementOpenFinancials);

// handleSaveFin (was handleSaveFinancials)
// Actually let's search what handleSaveFin has:
