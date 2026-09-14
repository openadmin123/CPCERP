import { Router } from 'express';
import { db } from '../db';

const router = Router();

const safeParseJSON = (str: any) => {
  if (!str) return [];
  try {
    return JSON.parse(str);
  } catch (e) {
    return [];
  }
};


router.get('/summary', async (req, res) => {
  try {
    const materials = await db('materials').select('*').where('materials.is_archived', false);
    
    const rawProducts = await db('products').select('*').where('is_archived', false);
    const products = rawProducts.map(p => ({
      ...p,
      priceHistory: safeParseJSON(p.price_history),
      createdAt: p.created_at
    }));

    const purchases = await db('purchase_orders').select('*').where('is_archived', false).whereNotIn('status', ['canceled', '废弃阻截']);
    
    // Instead of querying item details individually, get them all
    const poDetails = await db('purchase_order_items')
      .join('materials', 'purchase_order_items.material_id', 'materials.id')
      .join('purchase_orders', 'purchase_order_items.order_id', 'purchase_orders.id')
      .select(
        'purchase_order_items.id',
        'purchase_order_items.order_id',
        'purchase_order_items.material_id',
        'purchase_order_items.total_cost',
        'materials.name as materialName'
      )
      .where('purchase_orders.is_archived', false)
      .whereNotIn('purchase_orders.status', ['canceled', '废弃阻截']);

    const rawBoms = await db('boms').select('*').where('is_archived', false);
    
    // Map boms by productId
    const bomsMap: Record<string, any[]> = {};
    rawBoms.forEach(b => {
      if (!bomsMap[b.product_id]) {
         bomsMap[b.product_id] = [];
      }
      bomsMap[b.product_id].push({
         id: b.id,
         materialId: b.material_id,
         quantityPerPair: b.quantity
      });
    });

    res.json({
      materials,
      products,
      purchases: purchases.map(p => ({ ...p, createdAt: p.created_at })),
      poDetails: poDetails.map(d => ({
        id: d.id,
        orderId: d.order_id,
        materialId: d.material_id,
        materialName: d.materialName,
        totalCost: parseFloat(d.total_cost as unknown as string) || 0
      })),
      bomsMap
    });
  } catch (error) {
    console.error('Dashboard summary error:', error);
    res.status(500).json({ error: '获取仪表盘数据失败' });
  }
});

export default router;
