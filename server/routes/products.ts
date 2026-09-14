import express from 'express';
import crypto from 'crypto';
import { db } from '../db';

const router = express.Router();

// GET /api/products
router.get('/', async (req, res) => {
  try {
    const products = await db('products').where({ is_archived: false });
    
    const formatted = products.map(p => {
      let ph = [];
      try {
        ph = JSON.parse(p.price_history as string);
      } catch (e) {
        ph = [];
      }
      return {
        ...p,
        imageUrl: p.image_url,
        packagingCost: parseFloat(p.packaging_cost as unknown as string) || 0,
        laborCost: parseFloat(p.labor_cost as unknown as string) || 0,
        shippingCost: parseFloat(p.shipping_cost as unknown as string) || 0,
        miscCost: parseFloat(p.misc_cost as unknown as string) || 0,
        settlementDiff: parseFloat(p.settlement_diff as unknown as string) || 0,
        latestPurchasePrice: p.latest_purchase_price != null ? parseFloat(p.latest_purchase_price as unknown as string) : null,
        priceHistory: ph,
        createdAt: p.created_at,
        updatedAt: p.updated_at
      };
    });
    
    res.json(formatted);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: '获取产品列表失败' });
  }
});

// POST /api/products
router.post('/', async (req, res) => {
  try {
    const { sku, name, shop, brand, imageUrl, packagingCost, laborCost, shippingCost, miscCost, settlementDiff, latestPurchasePrice, boms } = req.body;
    if (!sku || !name) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const costValues = [packagingCost, laborCost, shippingCost, miscCost, settlementDiff, latestPurchasePrice]
      .filter(v => v !== undefined && v !== null).map(Number);
    if (costValues.some(v => !Number.isFinite(v) || v < 0)) {
      return res.status(400).json({ error: '产品成本字段必须是非负有效数字' });
    }

    if (boms && Array.isArray(boms)) {
      const matSet = new Set<string>();
      for (const b of boms) {
        const matId = b.materialId || b.material_id;
        const quantity = Number(b.quantityPerPair ?? b.quantity);
        if (!matId || !Number.isFinite(quantity) || quantity <= 0) {
          return res.status(400).json({ error: 'BOM 材料和单双耗料量必须有效，耗料量必须大于 0' });
        }
        if (matId) {
          if (matSet.has(matId)) {
             return res.status(400).json({ error: `该产品的 BOM 清单中检测到重复材料。` });
          }
          matSet.add(matId);
        }
      }
    }

    const id = crypto.randomUUID();
    const finalSku = sku || `PRD-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    
    await db.transaction(async (trx) => {
      await trx('products').insert({
        id,
        sku: finalSku, 
        name: name || 'Unnamed Product', 
        shop: shop || '', 
        brand: brand || '', 
        image_url: imageUrl || '', 
        packaging_cost: packagingCost || 0,
        labor_cost: laborCost || 0,
        shipping_cost: shippingCost || 0,
        misc_cost: miscCost || 0,
        settlement_diff: settlementDiff || 0,
        latest_purchase_price: latestPurchasePrice !== undefined ? latestPurchasePrice : null,
        is_archived: false
      });

      if (boms && boms.length > 0) {
        const inserts = boms.map((b: any) => ({
          id: crypto.randomUUID(),
          product_id: id,
          material_id: b.materialId || b.material_id || '',
          quantity: Number(b.quantityPerPair ?? b.quantity),
          is_archived: false
        }));
        await trx('boms').insert(inserts);
      }
    });

    res.status(201).json({ id, sku: finalSku });
  } catch (error) {
    console.error('[DB INSERT ERROR]:', error);
    res.status(500).json({ error: '创建产品失败' });
  }
});

// PUT /api/products/:productId/boms
router.put('/:productId/boms', async (req, res) => {
  const { productId } = req.params;
  const { boms } = req.body;

  if (boms && Array.isArray(boms)) {
    const matSet = new Set<string>();
    for (const b of boms) {
      const matId = b.materialId || b.material_id;
      const quantity = Number(b.quantityPerPair ?? b.quantity);
      if (!matId || !Number.isFinite(quantity) || quantity <= 0) {
        return res.status(400).json({ error: 'BOM 材料和单双耗料量必须有效，耗料量必须大于 0' });
      }
      if (matId) {
        if (matSet.has(matId)) {
           return res.status(400).json({ error: `该产品的 BOM 清单中检测到重复材料。` });
        }
        matSet.add(matId);
      }
    }
  }

  try {
    await db.transaction(async (trx) => {
      await trx('boms')
        .where({ product_id: productId })
        .update({ is_archived: true, updated_at: trx.fn.now() });

      if (boms && boms.length > 0) {
        const inserts = boms.map((b: any) => ({
          id: crypto.randomUUID(),
          product_id: productId,
          material_id: b.materialId || b.material_id || '',
          quantity: parseFloat(b.quantityPerPair || b.quantity) || 0,
          is_archived: false
        }));
        await trx('boms').insert(inserts);
      }
    });

    res.json({ message: 'BOMs 更新成功' });
  } catch (error: any) {
    console.error('[DB BOM UPDATE ERROR]:', error);
    res.status(500).json({ error: '更新 BOM 详情失败，请检查控制台' });
  }
});

// PUT /api/products/:id
router.put('/:id', async (req, res) => {
  try {
    const { sku, name, shop, brand, imageUrl, packagingCost, laborCost, shippingCost, miscCost, settlementDiff, latestPurchasePrice, priceHistory } = req.body;
    if (!sku || !name) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    const costValues = [packagingCost, laborCost, shippingCost, miscCost, settlementDiff, latestPurchasePrice]
      .filter(v => v !== undefined && v !== null).map(Number);
    if (costValues.some(v => !Number.isFinite(v) || v < 0)) {
      return res.status(400).json({ error: '产品成本字段必须是非负有效数字' });
    }
    const updateData: any = { 
      sku: sku || `PRD-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      name: name || 'Unnamed Product', 
      shop: shop || '', 
      brand: brand || '', 
      image_url: imageUrl || '', 
      packaging_cost: packagingCost || 0,
      labor_cost: laborCost || 0,
      shipping_cost: shippingCost || 0,
      misc_cost: miscCost || 0, 
      settlement_diff: settlementDiff === undefined ? undefined : settlementDiff,
      latest_purchase_price: latestPurchasePrice === undefined ? undefined : latestPurchasePrice,
      updated_at: db.fn.now() 
    };
    if (priceHistory) {
      updateData.price_history = JSON.stringify(priceHistory);
    }
    await db('products')
      .where({ id: req.params.id })
      .update(updateData);
    res.json({ message: '产品更新成功' });
  } catch (error) {
    console.error('[DB UPDATE ERROR]:', error);
    res.status(500).json({ error: '更新产品失败' });
  }
});

// DELETE /api/products/:id
router.delete('/:id', async (req, res) => {
  try {
    const id = req.params.id;
    // Application-level constraint check for soft deletion
    const usedInOrder = await db('purchase_orders').where({ product_id: id, is_archived: false }).whereNot('status', 'canceled').first();
    if (usedInOrder) {
       return res.status(400).json({ error: '该产品存在关联的活动采购单记录，无法删除。请先归档或取消相关订单。' });
    }

    // Transaction to soft delete product and its BOMs
    await db.transaction(async (trx) => {
      await trx('products')
        .where({ id })
        .update({ is_archived: true, updated_at: trx.fn.now() });
        
      await trx('boms')
        .where({ product_id: req.params.id })
        .update({ is_archived: true, updated_at: trx.fn.now() });
    });
    
    res.json({ message: '产品已删除' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: '删除产品失败' });
  }
});

// GET /api/products/:productId/boms
router.get('/:productId/boms', async (req, res) => {
  try {
    const boms = await db('boms')
      .join('materials', 'boms.material_id', '=', 'materials.id')
      .select(
        'boms.id',
        'boms.product_id',
        'boms.material_id',
        'boms.quantity',
        'materials.name as material_name',
        'materials.sku as material_sku',
        'materials.price as material_price',
        'materials.unit as material_unit'
      )
      .where({ 'boms.product_id': req.params.productId, 'boms.is_archived': false });

    const formatted = boms.map(b => ({
        ...b,
        quantity: parseFloat(b.quantity as unknown as string),
        material_price: parseFloat(b.material_price as unknown as string)
    }));

    res.json(formatted);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: '获取 BOM 失败' });
  }
});

export default router;
