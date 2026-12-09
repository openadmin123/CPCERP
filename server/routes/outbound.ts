import express from 'express';
import crypto from 'crypto';
import path from 'path';
import multer from 'multer';
import fs from 'fs';
import type { Knex } from 'knex';
import { db } from '../db';

const router = express.Router();
const purchaseReceiptLimit = 10;
const financialImages = [
  { column: 'shipping_img_url', existingField: 'existingShippingImgs', uploadField: 'shippingImg', maxCount: 3 },
  { column: 'payment_img_url', existingField: 'existingPaymentImgs', uploadField: 'paymentImg', maxCount: 3 },
  { column: 'receipt_img_urls', existingField: 'existingReceiptImgs', uploadField: 'receiptImg', maxCount: 3 },
  { column: 'purchase_receipt_img_urls', existingField: 'existingPurchaseReceiptImgs', uploadField: 'purchaseReceiptImg', maxCount: purchaseReceiptLimit }
] as const;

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

function readImageUrls(value: unknown): string[] {
  try {
    const urls = typeof value === 'string' ? JSON.parse(value) : value;
    if (Array.isArray(urls) && urls.every(url => typeof url === 'string')) return urls;
  } catch {
    // Invalid form fields are rejected before updating the record.
  }
  throw new FinancialError(400, '财务图片列表格式不正确，请刷新后重试');
}

class FinancialError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

function checkImageSnapshot(value: unknown, currentUrls: string[]) {
  const snapshot = readImageUrls(value);
  if (snapshot.length !== currentUrls.length || snapshot.some((url, index) => url !== currentUrls[index])) {
    throw new FinancialError(409, '财务图片已被其他操作更新，请刷新页面后重试');
  }
}

const uploadsDir = path.join(process.cwd(), 'uploads');

async function archiveRemovedImages(
  trx: Knex.Transaction,
  req: express.Request,
  outboundId: string,
  action: string,
  removedUrls: string[],
  retainedUrls: string[]
) {
  const id = crypto.randomUUID();
  const archiveDir = path.join(uploadsDir, '.financial-archive', id);
  const otherOrders = removedUrls.length
    ? await trx('outbound_orders').whereNot('id', outboundId).select(financialImages.map(image => image.column))
    : [];
  const inUse = new Set([
    ...retainedUrls,
    ...otherOrders.flatMap(row => financialImages.flatMap(({ column }) => safeParseJsonArray(row[column])))
  ]);
  const images = [];
  const archivedFiles: string[] = [];
  for (const url of new Set(removedUrls)) {
    const filename = url.startsWith('/uploads/') ? url.slice('/uploads/'.length) : '';
    if (!filename || /^\.|[/\\:\x00-\x1f]/.test(filename)) {
      images.push({ url });
      continue;
    }

    const source = path.join(uploadsDir, filename);
    await fs.promises.mkdir(archiveDir, { recursive: true });
    try {
      await fs.promises.copyFile(source, path.join(archiveDir, filename));
      images.push({ url, archive: `.financial-archive/${id}/${filename}` });
      if (!inUse.has(url)) archivedFiles.push(source);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      images.push({ url, missing: true });
    }
  }

  const user = (req as express.Request & { user?: { username?: string; role?: string } }).user;
  await trx('action_logs').insert({
    id,
    username: user?.username || 'System',
    role: user?.role || 'system',
    ip: req.ip || req.socket.remoteAddress || '127.0.0.1',
    action,
    details: JSON.stringify({ orderSequenceNo: req.params.seq_no, images })
  });
  return archivedFiles;
}

async function removeArchivedOriginals(files: string[]) {
  await Promise.all(files.map(async file => {
    try {
      await fs.promises.unlink(file);
    } catch (error) {
      if (error.code !== 'ENOENT') console.error('Failed to remove archived financial image:', error);
    }
  }));
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadsDir);
  },
  filename: function (req, file, cb) {
    // Keep three paths within the legacy VARCHAR(255) columns.
    const sequence = req.params.seq_no.replace(/[^\p{L}\p{N}_-]/gu, '_').slice(0, 36);
    const extension = path.extname(file.originalname).toLowerCase();
    const ext = /^\.[a-z0-9]{1,7}$/.test(extension) ? extension : '';
    const name = `${sequence}_${Date.now()}-${crypto.randomBytes(5).toString('hex')}${ext}`;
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
const uploadMiddleware = upload.fields(financialImages.map(({ uploadField, maxCount }) => ({ name: uploadField, maxCount })));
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
  const { invoiceNo, isInvoiced, isPaid } = req.body;
  const files = req.files as { [fieldname: string]: Express.Multer.File[] };

  const cleanupUploadedFiles = async () => {
    await Promise.all(Object.values(files || {}).flat().map(f => fs.promises.unlink(f.path).catch(() => {})));
  };

  try {
    const archivedFiles = await db.transaction(async trx => {
      const existing = await trx('outbound_orders').where({ order_sequence_no: seqNo }).forUpdate().first();
      if (!existing) throw new FinancialError(404, '未找到指定的出库单');
      if (existing.is_financials_locked) throw new FinancialError(409, '该出库单的财务信息已锁定，请刷新页面');

      const updateData: Record<string, any> = {
        invoice_no: invoiceNo || '',
        is_invoiced: isInvoiced === 'true',
        is_paid: isPaid === 'true',
        is_financials_locked: isInvoiced === 'true',
        updated_at: trx.fn.now()
      };
      const removedUrls: string[] = [];
      const retainedFinancialUrls: string[] = [];

      for (const image of financialImages) {
        const oldUrls = safeParseJsonArray(existing[image.column]);
        const snapshot = req.body[image.existingField + 'Snapshot'];
        const currentValue = req.body[image.existingField];
        const retainedUrls = currentValue === undefined ? oldUrls : readImageUrls(currentValue);
        if (snapshot !== undefined) {
          checkImageSnapshot(snapshot, oldUrls);
          if (retainedUrls.some(url => !oldUrls.includes(url))) {
            throw new FinancialError(400, '财务图片包含不属于该单据的路径');
          }
        }

        const uploadedUrls = (files?.[image.uploadField] || []).map(file => `/uploads/${file.filename}`);
        const finalUrls = [...retainedUrls, ...uploadedUrls];
        if (image.uploadField === 'purchaseReceiptImg' && finalUrls.length > purchaseReceiptLimit) {
          throw new FinancialError(400, `采购收据图片最多保留 ${purchaseReceiptLimit} 张`);
        }
        updateData[image.column] = JSON.stringify(finalUrls);
        removedUrls.push(...oldUrls.filter(url => !retainedUrls.includes(url)));
        retainedFinancialUrls.push(...finalUrls);
      }

      const archive = removedUrls.length
        ? await archiveRemovedImages(trx, req, existing.id, '移除出库财务图片', removedUrls, retainedFinancialUrls)
        : [];
      await trx('outbound_orders').where({ id: existing.id }).update(updateData);
      return archive;
    });

    await removeArchivedOriginals(archivedFiles);
    res.json({ message: '财务信息更新成功' });
  } catch (err: any) {
    await cleanupUploadedFiles();
    if (err instanceof FinancialError) return res.status(err.status).json({ error: err.message });
    console.error('[DB UPDATE FINANCIALS ERROR]:', err);
    res.status(500).json({ error: err.message || err.toString() });
  }
});

// POST /api/outbound/:seq_no/financials/revoke
router.post('/:seq_no/financials/revoke', async (req, res) => {
  const seqNo = req.params.seq_no;
  try {
    const archivedFiles = await db.transaction(async trx => {
      const existing = await trx('outbound_orders').where({ order_sequence_no: seqNo }).forUpdate().first();
      if (!existing) throw new FinancialError(404, '未找到指定的出库单');

      const oldUrls = financialImages.flatMap(({ column, existingField }) => {
        const urls = safeParseJsonArray(existing[column]);
        const snapshot = req.body?.[existingField + 'Snapshot'];
        if (snapshot !== undefined) checkImageSnapshot(snapshot, urls);
        return urls;
      });
      const archive = await archiveRemovedImages(trx, req, existing.id, '撤回出库财务信息', oldUrls, []);
      await trx('outbound_orders').where({ id: existing.id }).update({
        invoice_no: null,
        is_invoiced: false,
        is_paid: false,
        is_financials_locked: false,
        shipping_img_url: JSON.stringify([]),
        payment_img_url: JSON.stringify([]),
        receipt_img_urls: JSON.stringify([]),
        purchase_receipt_img_urls: JSON.stringify([]),
        updated_at: trx.fn.now()
      });
      return archive;
    });

    await removeArchivedOriginals(archivedFiles);
    res.json({ message: '财务信息已撤回' });
  } catch (err: any) {
    if (err instanceof FinancialError) return res.status(err.status).json({ error: err.message });
    console.error('[DB REVOKE FINANCIALS ERROR]:', err);
    res.status(500).json({ error: err.message || err.toString() });
  }
});

export default router;
