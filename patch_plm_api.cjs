const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'server/routes/plm.ts');
let content = fs.readFileSync(file, 'utf8');

const putEndpoint = `// PUT /api/plm/:id
router.put('/:id', safeUpload, async (req, res) => {
  const { id } = req.params;
  const {
    sku,
    lastCode,
    materialsData,
    statusesData,
    currentStatusName,
    progressPercent,
    factoryPrice,
    fittingCount,
    fittingSummary,
    rectificationRecordsJson
  } = req.body;

  if (!sku || sku.trim() === '') {
    return res.status(400).json({ error: 'SKU 不能为空' });
  }

  try {
    const existing = await db('plm_products').where({ id }).first();
    if (!existing) {
      return res.status(404).json({ error: '档案不存在' });
    }

    // Check SKU uniqueness ignoring current record
    const existingSku = await db('plm_products').where({ sku }).whereNot({ id }).first();
    if (existingSku) {
      return res.status(400).json({ error: 'SKU 已存在，不可重复' });
    }

    const updateData: any = {
      sku: sku.trim(),
      last_code: lastCode || '',
      materials_data: materialsData || '[]',
      statuses_data: statusesData || '[]',
      current_status_name: currentStatusName || '未开始',
      status_updated_at: db.fn.now(),
      progress_percent: parseFloat(progressPercent) || 0,
      factory_price: parseFloat(factoryPrice) || 0,
      fitting_count: parseInt(fittingCount, 10) || 0,
      fitting_summary: fittingSummary || '',
      rectification_records_json: rectificationRecordsJson || '[]'
    };

    if (req.file) {
      updateData.image_url = \`/uploads/\${req.file.filename}\`;
    }

    await db('plm_products').where({ id }).update(updateData);
    res.json({ message: '开发档案已更新' });
  } catch (error: any) {
    console.error('[DB UPDATE PLM ERROR]:', error);
    res.status(500).json({ error: error.message || error.toString() });
  }
});

export default router;`;

content = content.replace(/export default router;/, putEndpoint);
fs.writeFileSync(file, content, 'utf8');
console.log('Added PUT endpoint');
