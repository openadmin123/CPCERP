// ...
import express from 'express';
import crypto from 'crypto';
import { db } from '../db';

const router = express.Router();

// GET /api/materials
router.get('/', async (req, res) => {
  try {
    const materials = await db('materials').where({ is_archived: false });
    // Transform decimal to number
    const formatted = materials.map(m => ({
      ...m,
      stock: parseFloat(m.stock as unknown as string) || 0,
      imageUrl: m.image_url || '',
      invoiceItemName: m.invoice_item_name || '',
      price: parseFloat(m.price as unknown as string),
      createdAt: m.created_at,
      updatedAt: m.updated_at
    }));
    res.json(formatted);
  } catch (error) {
    res.status(500).json({ error: '获取材料列表失败' });
  }
});

// POST /api/materials
router.post('/', async (req, res) => {
  try {
    const { sku, name, price, unit, supplier, imageUrl, stock, invoiceItemName } = req.body;
    const numericPrice = Number(price);
    const numericStock = stock === undefined || stock === '' ? 0 : Number(stock);
    const normalizedInvoiceItemName = String(invoiceItemName ?? '').trim();
    if (!sku || !name || !unit || !normalizedInvoiceItemName || !Number.isFinite(numericPrice) || numericPrice <= 0 || !Number.isFinite(numericStock)) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    const id = crypto.randomUUID();
    await db('materials').insert({
      id, sku, name, price: numericPrice, unit, supplier: supplier || '', image_url: imageUrl || '', invoice_item_name: normalizedInvoiceItemName, stock: numericStock, is_archived: false
    });
    res.status(201).json({ id, sku, name, price, unit, supplier, imageUrl, invoiceItemName: normalizedInvoiceItemName, stock });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: '新增材料失败' });
  }
});

// PUT /api/materials/bulk-invoice-items
router.put('/bulk-invoice-items', async (req, res) => {
  const { entries } = req.body;
  if (!Array.isArray(entries) || entries.length === 0) {
    return res.status(400).json({ error: '无效的数据载荷' });
  }

  const skuSet = new Set<string>();
  const normalizedEntries: { sku: string; invoiceItemName: string }[] = [];
  const errors: string[] = [];

  entries.forEach((entry, index) => {
    const normalizedSku = String(entry?.sku ?? '').trim();
    const normalizedInvoiceItemName = String(entry?.invoiceItemName ?? '').trim();
    const rowLabel = `第 ${index + 2} 行`;
    const skuKey = normalizedSku.toLowerCase();

    if (!normalizedSku || !normalizedInvoiceItemName) {
      errors.push(`${rowLabel}：SKU 和发票项目名称不能为空。`);
      return;
    }
    if (skuSet.has(skuKey)) {
      errors.push(`${rowLabel}：SKU '${normalizedSku}' 在文件中重复。`);
      return;
    }

    skuSet.add(skuKey);
    normalizedEntries.push({ sku: normalizedSku, invoiceItemName: normalizedInvoiceItemName });
  });

  if (errors.length > 0) {
    return res.status(400).json({ errors });
  }

  try {
    await db.transaction(async (trx) => {
      const missingSkus: string[] = [];
      const updates: { id: string; invoiceItemName: string }[] = [];

      for (const entry of normalizedEntries) {
        const material = await trx('materials')
          .whereRaw('LOWER(??) = LOWER(?)', ['sku', entry.sku])
          .where({ is_archived: false })
          .first();
        if (!material) {
          missingSkus.push(entry.sku);
          continue;
        }
        updates.push({ id: material.id, invoiceItemName: entry.invoiceItemName });
      }

      if (missingSkus.length > 0) {
        throw new Error(JSON.stringify(missingSkus.map(sku => `SKU '${sku}' 不存在或已归档。`)));
      }

      for (const update of updates) {
        await trx('materials')
          .where({ id: update.id })
          .update({ invoice_item_name: update.invoiceItemName, updated_at: trx.fn.now() });
      }
    });

    res.json({ message: '发票项目批量更新成功', updatedCount: normalizedEntries.length });
  } catch (error: any) {
    try {
      const parsedErrors = JSON.parse(error.message);
      if (Array.isArray(parsedErrors)) {
        return res.status(400).json({ errors: parsedErrors });
      }
    } catch (parseError) {
      // Fall through to the generic error response.
    }
    console.error(error);
    res.status(500).json({ error: '发票项目批量更新失败。' });
  }
});

// PUT /api/materials/bulk-stock
router.put('/bulk-stock', async (req, res) => {
  const { entries } = req.body;
  if (!Array.isArray(entries) || entries.length === 0) {
    return res.status(400).json({ error: '无效的数据载荷' });
  }

  const skuSet = new Set<string>();
  for (const entry of entries) {
    if (entry.sku) {
      if (skuSet.has(entry.sku)) {
        return res.status(400).json({ error: `上传的文件中检测到重复的 SKU: ${entry.sku}` });
      }
      skuSet.add(entry.sku);
    }
  }

  try {
    await db.transaction(async (trx) => {
      const errors: string[] = [];
      const validUpdates: { id: string, stock: number }[] = [];

      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        if (!entry.sku) {
          errors.push(`第 ${i + 1} 行：SKU 不能为空。`);
          continue;
        }

        const material = await trx('materials').where({ sku: entry.sku, is_archived: false }).first();
        if (!material) {
          errors.push(`第 ${i + 1} 行：SKU '${entry.sku}' 不存在或已归档。`);
          continue;
        }

        const newStock = parseFloat(entry.stock);
        if (isNaN(newStock)) {
          errors.push(`第 ${i + 1} 行：SKU '${entry.sku}' 的库存值必须是有效数字。`);
          continue;
        }

        validUpdates.push({ id: material.id, stock: newStock });
      }

      if (errors.length > 0) {
        throw new Error(JSON.stringify(errors));
      }

      for (const update of validUpdates) {
        await trx('materials')
          .where({ id: update.id })
          .update({ stock: update.stock, updated_at: db.fn.now() });
      }
    });

    res.json({ message: '库存批量更新成功' });
  } catch (error: any) {
    try {
      const parsedErrors = JSON.parse(error.message);
      if (Array.isArray(parsedErrors)) {
        return res.status(400).json({ errors: parsedErrors });
      }
    } catch (e) {
      // not a json array, ignore
    }
    console.error(error);
    res.status(500).json({ error: '批量更新库存失败。' });
  }
});

// PUT /api/materials/:id
router.put('/:id', async (req, res) => {
  try {
    const { sku, name, price, unit, supplier, imageUrl, stock, invoiceItemName } = req.body;
    const numericPrice = Number(price);
    const numericStock = stock === undefined || stock === '' ? 0 : Number(stock);
    const normalizedInvoiceItemName = String(invoiceItemName ?? '').trim();
    if (!sku || !name || !unit || !normalizedInvoiceItemName || !Number.isFinite(numericPrice) || numericPrice <= 0 || !Number.isFinite(numericStock)) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    await db('materials')
      .where({ id: req.params.id })
      .update({ sku, name, price: numericPrice, unit, supplier, image_url: imageUrl || '', invoice_item_name: normalizedInvoiceItemName, stock: numericStock, updated_at: db.fn.now() });
    res.json({ message: '材料更新成功' });
  } catch (error) {
    res.status(500).json({ error: '更新材料失败' });
  }
});

// DELETE /api/materials/:id
router.delete('/:id', async (req, res) => {
  try {
    const id = req.params.id;
    // Application-level constraint checks for soft deletion
    const usedInBom = await db('boms').where({ material_id: id, is_archived: false }).first();
    if (usedInBom) {
      return res.status(400).json({ error: '该材料正被某个产品的BOM清单使用，无法删除。请先修改相关BOM。' });
    }

    const usedInOrder = await db('purchase_order_items')
      .join('purchase_orders', 'purchase_order_items.order_id', '=', 'purchase_orders.id')
      .where('purchase_order_items.material_id', id)
      .where('purchase_orders.is_archived', false)
      .first();

    if (usedInOrder) {
      return res.status(400).json({ error: '该材料存在关联的活动采购单记录，无法删除。' });
    }

    await db('materials')
      .where({ id })
      .update({ is_archived: true, updated_at: db.fn.now() });
    res.json({ message: '材料已删除' });
  } catch (error) {
    res.status(500).json({ error: '删除材料失败' });
  }
});

export default router;
