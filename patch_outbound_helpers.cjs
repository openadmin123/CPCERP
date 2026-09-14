const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/OutboundModule.tsx');
let content = fs.readFileSync(file, 'utf8');

const target1 = `export default function OutboundModule({ currentUser }: OutboundModuleProps) {
  const [isLoading, setIsLoading] = useState(true);`;

const replacement1 = `export default function OutboundModule({ currentUser }: OutboundModuleProps) {
  const getSequenceNo = (po: any) => String(po.orderSequenceNo || po.id || '').trim();

  const [isLoading, setIsLoading] = useState(true);`;
content = content.replace(target1, replacement1);

// Fix handleOpenShip
const targetOpenShip = `  const handleOpenShip = async (po: any) => {
    try {
      const ordersRes = await api.get('/orders');
      const seqOrders = ordersRes.data.filter((o: any) => o.orderSequenceNo === po.id && o.status !== 'canceled' && o.status !== '废弃阻截');
      const allCompleted = seqOrders.length > 0 && seqOrders.every((o: any) => o.status === 'completed');
      if (!allCompleted) {
        showToast('该系列存在未核销完成的采购单，正式生成出库单前必须确保核销完毕', 'err');
        return;
      }

      const res = await api.get(\`/orders/sequence/\${po.id}/items\`);`;

const replacementOpenShip = `  const handleOpenShip = async (po: any) => {
    try {
      const seqNo = getSequenceNo(po);
      if (!seqNo) {
        showToast('该记录缺少订单序号，无法操作', 'err');
        return;
      }
      
      const ordersRes = await api.get('/orders');
      const seqOrders = ordersRes.data.filter((o: any) => o.orderSequenceNo === seqNo && o.status !== 'canceled' && o.status !== '废弃阻截');
      const allCompleted = seqOrders.length > 0 && seqOrders.every((o: any) => o.status === 'completed');
      if (!allCompleted) {
        showToast('该系列存在未核销完成的采购单，正式生成出库单前必须确保核销完毕', 'err');
        return;
      }

      const res = await api.get(\`/orders/\${seqNo}/items\`);`;
content = content.replace(targetOpenShip, replacementOpenShip);

// Fix saving ship pricing
const targetSaveMarkup = `  const handleSaveMarkup = async () => {
    try {
      if (!shipTargetPO) return;
      await api.put(\`/outbound/\${shipTargetPO.id}/markup\`, {
        markupData: shipDetails.map(d => ({
          materialId: d.materialId,
          outboundPrice: Number(d.outboundPrice)
        }))
      });`;

const replacementSaveMarkup = `  const handleSaveMarkup = async () => {
    try {
      if (!shipTargetPO) return;
      const seqNo = getSequenceNo(shipTargetPO);
      if (!seqNo) {
        showToast('该记录缺少订单序号，无法操作', 'err');
        return;
      }
      await api.put(\`/outbound/\${seqNo}/markup\`, {
        markupData: shipDetails.map(d => ({
          materialId: d.materialId,
          outboundPrice: Number(d.outboundPrice)
        }))
      });`;
content = content.replace(targetSaveMarkup, replacementSaveMarkup);


// Fix handleOpenPrint
const targetOpenPrint = `  const handleOpenPrint = async (po: any) => {
    try {
      const res = await api.get(\`/orders/sequence/\${po.id}/items\`);`;
const replacementOpenPrint = `  const handleOpenPrint = async (po: any) => {
    try {
      const seqNo = getSequenceNo(po);
      if (!seqNo) {
        showToast('该记录缺少订单序号，无法操作', 'err');
        return;
      }
      const res = await api.get(\`/orders/\${seqNo}/items\`);`;
content = content.replace(targetOpenPrint, replacementOpenPrint);

// Fix handlePrintConfirm
const targetPrintConfirm = `  const handlePrintConfirm = async () => {
    try {
      if (!printTargetPO) return;
      await api.put(\`/outbound/\${printTargetPO.orderSequenceNo || printTargetPO.id}/print\`);`;
const replacementPrintConfirm = `  const handlePrintConfirm = async () => {
    try {
      if (!printTargetPO) return;
      const seqNo = getSequenceNo(printTargetPO);
      if (!seqNo) {
        showToast('缺少订单序号，无法操作', 'err');
        return;
      }
      await api.put(\`/outbound/\${seqNo}/print\`);`;
content = content.replace(targetPrintConfirm, replacementPrintConfirm);


// Fix handleOpenFinancials
const targetOpenFinancials = `  const handleOpenFinancials = async (po: any) => {
    try {
      setFinancialsTargetPO(po);
      const res = await api.get(\`/orders/sequence/\${po.id}/items\`);`;
const replacementOpenFinancials = `  const handleOpenFinancials = async (po: any) => {
    try {
      const seqNo = getSequenceNo(po);
      if (!seqNo) {
        showToast('该记录缺少订单序号，无法操作', 'err');
        return;
      }
      setFinancialsTargetPO(po);
      const res = await api.get(\`/orders/\${seqNo}/items\`);`;
content = content.replace(targetOpenFinancials, replacementOpenFinancials);

// Fix handleSaveFinancials
const targetSaveFinancials = `  const handleSaveFinancials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!financialsTargetPO) return;
    try {
      const formData = new FormData();
      formData.append('invoiceNo', finForm.invoiceNo);
      formData.append('isInvoiced', finForm.isInvoiced ? 'true' : 'false');
      formData.append('isPaid', finForm.isPaid ? 'true' : 'false');
      formData.append('existingShippingImgs', JSON.stringify(finForm.existingShippingImgs));
      formData.append('existingPaymentImgs', JSON.stringify(finForm.existingPaymentImgs));
      formData.append('existingReceiptImgs', JSON.stringify(finForm.existingReceiptImgs));

      finForm.newShippingImgs.forEach(f => formData.append('shippingImg', f));
      finForm.newPaymentImgs.forEach(f => formData.append('paymentImg', f));
      finForm.newReceiptImgs.forEach(f => formData.append('receiptImg', f));

      await api.post(\`/outbound/\${financialsTargetPO.orderSequenceNo || financialsTargetPO.id}/financials\`, formData, {`;
const replacementSaveFinancials = `  const handleSaveFinancials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!financialsTargetPO) return;
    const seqNo = getSequenceNo(financialsTargetPO);
    if (!seqNo) {
      showToast('缺少订单序号，无法操作', 'err');
      return;
    }
    try {
      const formData = new FormData();
      formData.append('invoiceNo', finForm.invoiceNo);
      formData.append('isInvoiced', finForm.isInvoiced ? 'true' : 'false');
      formData.append('isPaid', finForm.isPaid ? 'true' : 'false');
      formData.append('existingShippingImgs', JSON.stringify(finForm.existingShippingImgs));
      formData.append('existingPaymentImgs', JSON.stringify(finForm.existingPaymentImgs));
      formData.append('existingReceiptImgs', JSON.stringify(finForm.existingReceiptImgs));

      finForm.newShippingImgs.forEach(f => formData.append('shippingImg', f));
      finForm.newPaymentImgs.forEach(f => formData.append('paymentImg', f));
      finForm.newReceiptImgs.forEach(f => formData.append('receiptImg', f));

      await api.post(\`/outbound/\${seqNo}/financials\`, formData, {`;
content = content.replace(targetSaveFinancials, replacementSaveFinancials);


// Fix handleRevokeFinancials
const targetRevokeFinancials = `  const handleRevokeFinancials = async () => {
    if (!financialsTargetPO) return;
    if (!window.confirm('警告：此操作将清空该出库单的所有财务凭证和图片记录，确定要撤回吗？')) return;
    
    try {
      await api.post(\`/outbound/\${financialsTargetPO.orderSequenceNo || financialsTargetPO.id}/financials/revoke\`);`;
const replacementRevokeFinancials = `  const handleRevokeFinancials = async () => {
    if (!financialsTargetPO) return;
    const seqNo = getSequenceNo(financialsTargetPO);
    if (!seqNo) {
      showToast('缺少订单序号，无法操作', 'err');
      return;
    }
    if (!window.confirm('警告：此操作将清空该出库单的所有财务凭证和图片记录，确定要撤回吗？')) return;
    
    try {
      await api.post(\`/outbound/\${seqNo}/financials/revoke\`);`;
content = content.replace(targetRevokeFinancials, replacementRevokeFinancials);

fs.writeFileSync(file, content, 'utf8');
