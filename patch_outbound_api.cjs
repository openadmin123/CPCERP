const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'server/routes/outbound.ts');
let content = fs.readFileSync(file, 'utf8');

const targetPrint = `router.put('/:seq_no/print', async (req, res) => {
  const seqNo = req.params.seq_no;
  try {
    const today = new Date().toISOString().split('T')[0];
    await db('outbound_orders').where({ order_sequence_no: seqNo }).update({
      is_printed: true,
      outbound_date: today,
      updated_at: db.fn.now()
    });
    res.json({ message: '出库单打印状态已更新' });
  } catch (error: any) {`;

const replacementPrint = `router.put('/:seq_no/print', async (req, res) => {
  const seqNo = req.params.seq_no;
  try {
    const existing = await db('outbound_orders').where({ order_sequence_no: seqNo }).first();
    if (!existing) {
      return res.status(404).json({ error: '未找到指定的出库单' });
    }

    const today = new Date().toISOString().split('T')[0];
    await db('outbound_orders').where({ order_sequence_no: seqNo }).update({
      is_printed: true,
      outbound_date: today,
      updated_at: db.fn.now()
    });
    res.json({ message: '出库单打印状态已更新' });
  } catch (error: any) {`;

content = content.replace(targetPrint, replacementPrint);

const targetFinancials = `router.post('/:seq_no/financials', safeUpload, async (req, res) => {
  const seqNo = req.params.seq_no;
  const { invoiceNo, isInvoiced, isPaid, existingShippingImgs, existingPaymentImgs, existingReceiptImgs } = req.body;
  const files = req.files as { [fieldname: string]: Express.Multer.File[] };
  
  try {
    const existing = await db('outbound_orders').where({ order_sequence_no: seqNo }).first();
    const oldShippingUrls = safeParseJsonArray(existing?.shipping_img_url);
    const oldPaymentUrls = safeParseJsonArray(existing?.payment_img_url);
    const oldReceiptUrls = safeParseJsonArray(existing?.receipt_img_urls);

    const inInvoicedBool = isInvoiced === 'true';
    const updateData: any = {
      invoice_no: invoiceNo || '',
      is_invoiced: inInvoicedBool,
      is_paid: isPaid === 'true',
      is_financials_locked: inInvoicedBool,
      updated_at: db.fn.now()
    };

    const shippingUrls = safeParseJsonArray(existingShippingImgs);
    if (files?.shippingImg?.length) {
      files.shippingImg.forEach(f => shippingUrls.push(\`/uploads/\${f.filename}\`));
    }
    updateData.shipping_img_url = JSON.stringify(shippingUrls);

    const paymentUrls = safeParseJsonArray(existingPaymentImgs);
    if (files?.paymentImg?.length) {
      files.paymentImg.forEach(f => paymentUrls.push(\`/uploads/\${f.filename}\`));
    }
    updateData.payment_img_url = JSON.stringify(paymentUrls);

    const receiptUrls = safeParseJsonArray(existingReceiptImgs);
    if (files?.receiptImg?.length) {
      files.receiptImg.forEach(f => receiptUrls.push(\`/uploads/\${f.filename}\`));
    }
    updateData.receipt_img_urls = JSON.stringify(receiptUrls);

    await db('outbound_orders').where({ order_sequence_no: seqNo }).update(updateData);

    deleteUnusedFiles(oldShippingUrls, shippingUrls);
    deleteUnusedFiles(oldPaymentUrls, paymentUrls);
    deleteUnusedFiles(oldReceiptUrls, receiptUrls);

    res.json({ message: '财务信息更新成功' });
  } catch (err: any) {
    console.error('[DB UPDATE FINANCIALS ERROR]:', err);
    res.status(500).json({ error: err.message || err.toString() });
  }
});`;

const replacementFinancials = `router.post('/:seq_no/financials', safeUpload, async (req, res) => {
  const seqNo = req.params.seq_no;
  const { invoiceNo, isInvoiced, isPaid, existingShippingImgs, existingPaymentImgs, existingReceiptImgs } = req.body;
  const files = req.files as { [fieldname: string]: Express.Multer.File[] };
  
  const cleanupUploadedFiles = async () => {
    if (files) {
      const allFiles = Object.values(files).flat();
      await Promise.all(allFiles.map(f => fs.promises.unlink(f.path).catch(() => {})));
    }
  };

  try {
    const existing = await db('outbound_orders').where({ order_sequence_no: seqNo }).first();
    if (!existing) {
      await cleanupUploadedFiles();
      return res.status(404).json({ error: '未找到指定的出库单' });
    }

    const oldShippingUrls = safeParseJsonArray(existing.shipping_img_url);
    const oldPaymentUrls = safeParseJsonArray(existing.payment_img_url);
    const oldReceiptUrls = safeParseJsonArray(existing.receipt_img_urls);

    const inInvoicedBool = isInvoiced === 'true';
    const updateData: any = {
      invoice_no: invoiceNo || '',
      is_invoiced: inInvoicedBool,
      is_paid: isPaid === 'true',
      is_financials_locked: inInvoicedBool,
      updated_at: db.fn.now()
    };

    const shippingUrls = safeParseJsonArray(existingShippingImgs);
    if (files?.shippingImg?.length) {
      files.shippingImg.forEach(f => shippingUrls.push(\`/uploads/\${f.filename}\`));
    }
    updateData.shipping_img_url = JSON.stringify(shippingUrls);

    const paymentUrls = safeParseJsonArray(existingPaymentImgs);
    if (files?.paymentImg?.length) {
      files.paymentImg.forEach(f => paymentUrls.push(\`/uploads/\${f.filename}\`));
    }
    updateData.payment_img_url = JSON.stringify(paymentUrls);

    const receiptUrls = safeParseJsonArray(existingReceiptImgs);
    if (files?.receiptImg?.length) {
      files.receiptImg.forEach(f => receiptUrls.push(\`/uploads/\${f.filename}\`));
    }
    updateData.receipt_img_urls = JSON.stringify(receiptUrls);

    await db('outbound_orders').where({ order_sequence_no: seqNo }).update(updateData);

    deleteUnusedFiles(oldShippingUrls, shippingUrls);
    deleteUnusedFiles(oldPaymentUrls, paymentUrls);
    deleteUnusedFiles(oldReceiptUrls, receiptUrls);

    res.json({ message: '财务信息更新成功' });
  } catch (err: any) {
    console.error('[DB UPDATE FINANCIALS ERROR]:', err);
    await cleanupUploadedFiles();
    res.status(500).json({ error: err.message || err.toString() });
  }
});`;

content = content.replace(targetFinancials, replacementFinancials);

const targetRevoke = `// POST /api/outbound/:seq_no/financials/revoke
router.post('/:seq_no/financials/revoke', async (req, res) => {
  const seqNo = req.params.seq_no;
  try {
    const existing = await db('outbound_orders').where({ order_sequence_no: seqNo }).first();
    const oldShippingUrls = safeParseJsonArray(existing?.shipping_img_url);
    const oldPaymentUrls = safeParseJsonArray(existing?.payment_img_url);
    const oldReceiptUrls = safeParseJsonArray(existing?.receipt_img_urls);`;

const replacementRevoke = `// POST /api/outbound/:seq_no/financials/revoke
router.post('/:seq_no/financials/revoke', async (req, res) => {
  const seqNo = req.params.seq_no;
  try {
    const existing = await db('outbound_orders').where({ order_sequence_no: seqNo }).first();
    if (!existing) {
      return res.status(404).json({ error: '未找到指定的出库单' });
    }
    const oldShippingUrls = safeParseJsonArray(existing.shipping_img_url);
    const oldPaymentUrls = safeParseJsonArray(existing.payment_img_url);
    const oldReceiptUrls = safeParseJsonArray(existing.receipt_img_urls);`;

content = content.replace(targetRevoke, replacementRevoke);

fs.writeFileSync(file, content, 'utf8');
