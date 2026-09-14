const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'server/routes/outbound.ts');
let content = fs.readFileSync(file, 'utf8');

const targetRegex = /router\.get\('\/', async \(req, res\) => \{[\s\S]*?res\.json\(formatted\);\n  \} catch \(error: any\) \{/g;

const replacement = `router.get('/', async (req, res) => {
  try {
    const records = await db('outbound_orders')
      .where('total_quantity_pairs', '>', 0)
      .orderBy('latest_po_created_at', 'desc');

    const formatted = records.map((r: any) => ({
      id: r.order_sequence_no,
      orderNo: r.order_nos || '',
      orderSequenceNo: r.order_sequence_no || '',
      productId: '', // no longer strictly needed in list, or we could fetch if needed
      productSku: r.product_skus || '',
      productName: r.product_names || '',
      quantityPairs: parseFloat(r.total_quantity_pairs) || 0,
      creatorName: '', // can be left empty or fetched if needed
      status: '',
      totalEstimatedCost: parseFloat(r.total_estimated_cost) || 0,
      createdAt: r.latest_po_created_at || r.created_at,
      outboundId: r.id,
      markupData: safeParseJson(r.markup_data),
      isPrinted: !!r.is_printed,
      outboundDate: r.outbound_date,
      invoiceNo: r.invoice_no,
      isInvoiced: !!r.is_invoiced,
      isPaid: !!r.is_paid,
      isFinancialsLocked: !!r.is_financials_locked,
      shippingImgUrl: r.shipping_img_url,
      paymentImgUrl: r.payment_img_url,
      receiptImgUrls: r.receipt_img_urls
    }));

    res.json(formatted);
  } catch (error: any) {`;

content = content.replace(targetRegex, replacement);

fs.writeFileSync(file, content, 'utf8');
