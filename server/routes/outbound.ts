import express from 'express';
import crypto from 'crypto';
import path from 'path';
import multer from 'multer';
import fs from 'fs';
import { db } from '../db';

const router = express.Router();

function safeParseJsonArray(str: any): string[] {
  if (!str) return [];
  try {
    const parsed = JSON.parse(str);
    return Array.isArray(parsed) ? parsed : [str];
  } catch (e) {
    return [str];
  }
}

function safeParseJson(str: any): any[] {
  if (!str) return [];
  try {
    const parsed = JSON.parse(str);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.error('Invalid JSON encountered:', e);
    return [];
  }
}

function deleteUnusedFiles(oldUrls: string[], newUrls: string[]) {
  oldUrls.forEach(url => {
    if (!url) return;
    if (!newUrls.includes(url)) {
      const filePath = path.join(process.cwd(), url);
      fs.unlink(filePath, (err) => {
        if (err && err.code !== 'ENOENT') {
          console.error(`Failed to delete orphaned file ${filePath}:`, err);
        }
      });
    }
  });
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, path.join(process.cwd(), 'uploads'));
  },
  filename: function (req, file, cb) {
    const d = new Date();
    const yyyymmdd = d.getFullYear().toString() + (d.getMonth() + 1).toString().padStart(2, '0') + d.getDate().toString().padStart(2, '0');
    const ext = path.extname(file.originalname);
    const name = `${yyyymmdd}_${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    cb(null, name);
  }
});

const upload = multer({ 
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB per file
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('仅允许上传图片文件 (JPG/PNG/GIF)'));
    }
  }
});
const uploadMiddleware = upload.fields([
  { name: 'shippingImg', maxCount: 3 },
  { name: 'paymentImg', maxCount: 3 },
  { name: 'receiptImg', maxCount: 3 },
  { name: 'purchaseReceiptImg', maxCount: 3 }
]);
const safeUpload = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  uploadMiddleware(req, res, function (err) {
    if (err instanceof multer.MulterError) {
      return res.status(400).json({ error: `上传文件错误: ${err.message}` });
    } else if (err) {
      return res.status(500).json({ error: `未知上传错误: ${err.message}` });
    }
    next();
  });
};

// GET /api/outbound (Left join POs with Outbound status)
router.get('/', async (req, res) => {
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
      calculationData: safeParseJson(r.calculation_data),
      isPrinted: !!r.is_printed,
      outboundDate: r.outbound_date,
      invoiceNo: r.invoice_no,
      isInvoiced: !!r.is_invoiced,
      isPaid: !!r.is_paid,
      isFinancialsLocked: !!r.is_financials_locked,
      shippingImgUrls: safeParseJsonArray(r.shipping_img_url),
      paymentImgUrls: safeParseJsonArray(r.payment_img_url),
      receiptImgUrls: safeParseJsonArray(r.receipt_img_urls),
      purchaseReceiptImgUrls: safeParseJsonArray(r.purchase_receipt_img_urls)
    }));

    res.json(formatted);
  } catch (error: any) {
    console.error('[DB GET OUTBOUND ERROR]:', error);
    res.status(500).json({ error: error.message || error.toString() });
  }
});

// POST /api/outbound/:seq_no
router.post('/:seq_no', async (req, res) => {
  const seqNo = req.params.seq_no;
  const { markupData, calculationData } = req.body;
  try {
    const existing = await db('outbound_orders').where({ order_sequence_no: seqNo }).first();
    const updateData: Record<string, any> = {
      markup_data: JSON.stringify(markupData),
      updated_at: db.fn.now()
    };
    if (calculationData !== undefined) {
      updateData.calculation_data = JSON.stringify(Array.isArray(calculationData) ? calculationData : []);
    }

    if (existing) {
      await db('outbound_orders').where({ order_sequence_no: seqNo }).update(updateData);
    } else {
      await db('outbound_orders').insert({
        id: crypto.randomUUID(),
        order_sequence_no: seqNo,
        markup_data: JSON.stringify(markupData),
        calculation_data: calculationData === undefined ? null : JSON.stringify(Array.isArray(calculationData) ? calculationData : []),
        is_printed: false
      });
    }
    res.json({ message: '出库单保存成功' });
  } catch (error: any) {
    console.error('[DB SAVE OUTBOUND ERROR]:', error);
    res.status(500).json({ error: error.message || error.toString() });
  }
});

// PUT /api/outbound/:seq_no/print
router.put('/:seq_no/print', async (req, res) => {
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
  } catch (error: any) {
    console.error('[DB PRINT OUTBOUND ERROR]:', error);
    res.status(500).json({ error: error.message || error.toString() });
  }
});

// POST /api/outbound/:seq_no/financials
router.post('/:seq_no/financials', safeUpload, async (req, res) => {
  const seqNo = req.params.seq_no;
  const { invoiceNo, isInvoiced, isPaid, existingShippingImgs, existingPaymentImgs, existingReceiptImgs, existingPurchaseReceiptImgs } = req.body;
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
    const oldPurchaseReceiptUrls = safeParseJsonArray(existing.purchase_receipt_img_urls);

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
      files.shippingImg.forEach(f => shippingUrls.push(`/uploads/${f.filename}`));
    }
    updateData.shipping_img_url = JSON.stringify(shippingUrls);

    const paymentUrls = safeParseJsonArray(existingPaymentImgs);
    if (files?.paymentImg?.length) {
      files.paymentImg.forEach(f => paymentUrls.push(`/uploads/${f.filename}`));
    }
    updateData.payment_img_url = JSON.stringify(paymentUrls);

    const receiptUrls = safeParseJsonArray(existingReceiptImgs);
    if (files?.receiptImg?.length) {
      files.receiptImg.forEach(f => receiptUrls.push(`/uploads/${f.filename}`));
    }
    updateData.receipt_img_urls = JSON.stringify(receiptUrls);

    const purchaseReceiptUrls = safeParseJsonArray(existingPurchaseReceiptImgs);
    if (files?.purchaseReceiptImg?.length) {
      files.purchaseReceiptImg.forEach(f => purchaseReceiptUrls.push(`/uploads/${f.filename}`));
    }
    updateData.purchase_receipt_img_urls = JSON.stringify(purchaseReceiptUrls);

    await db('outbound_orders').where({ order_sequence_no: seqNo }).update(updateData);

    deleteUnusedFiles(oldShippingUrls, shippingUrls);
    deleteUnusedFiles(oldPaymentUrls, paymentUrls);
    deleteUnusedFiles(oldReceiptUrls, receiptUrls);
    deleteUnusedFiles(oldPurchaseReceiptUrls, purchaseReceiptUrls);

    res.json({ message: '财务信息更新成功' });
  } catch (err: any) {
    console.error('[DB UPDATE FINANCIALS ERROR]:', err);
    await cleanupUploadedFiles();
    res.status(500).json({ error: err.message || err.toString() });
  }
});

// POST /api/outbound/:seq_no/financials/revoke
router.post('/:seq_no/financials/revoke', async (req, res) => {
  const seqNo = req.params.seq_no;
  try {
    const existing = await db('outbound_orders').where({ order_sequence_no: seqNo }).first();
    if (!existing) {
      return res.status(404).json({ error: '未找到指定的出库单' });
    }
    const oldShippingUrls = safeParseJsonArray(existing.shipping_img_url);
    const oldPaymentUrls = safeParseJsonArray(existing.payment_img_url);
    const oldReceiptUrls = safeParseJsonArray(existing.receipt_img_urls);
    const oldPurchaseReceiptUrls = safeParseJsonArray(existing.purchase_receipt_img_urls);

    await db('outbound_orders').where({ order_sequence_no: seqNo }).update({
      invoice_no: null,
      is_invoiced: false,
      is_paid: false,
      is_financials_locked: false,
      shipping_img_url: JSON.stringify([]),
      payment_img_url: JSON.stringify([]),
      receipt_img_urls: JSON.stringify([]),
      purchase_receipt_img_urls: JSON.stringify([]),
      updated_at: db.fn.now()
    });

    deleteUnusedFiles(oldShippingUrls, []);
    deleteUnusedFiles(oldPaymentUrls, []);
    deleteUnusedFiles(oldReceiptUrls, []);
    deleteUnusedFiles(oldPurchaseReceiptUrls, []);

    res.json({ message: '财务信息已撤回' });
  } catch (err: any) {
    console.error('[DB REVOKE FINANCIALS ERROR]:', err);
    res.status(500).json({ error: err.message || err.toString() });
  }
});

export default router;
