const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'server/routes/plm.ts');
let content = fs.readFileSync(file, 'utf8');

// Replace everything from // GET to the end of the file
const newRoutes = `// GET /api/plm
router.get('/', async (req, res) => {
  try {
    const records = await db('plm_products').orderBy('created_at', 'desc').limit(200);
    res.json(records);
  } catch (error: any) {
    console.error('[DB GET PLM ERROR]:', error);
    res.status(500).json({ error: error.message || error.toString() });
  }
});

// POST /api/plm
router.post('/', safeUpload, async (req, res) => {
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

  let imageUrl = null;
  if (req.file) {
    imageUrl = \`/uploads/\${req.file.filename}\`;
  }

  try {
    // Check global uniqueness
    const existing = await db('plm_products').where({ sku }).first();
    if (existing) {
      return res.status(400).json({ error: 'SKU 已存在，不可重复' });
    }

    const id = crypto.randomUUID();
    await db('plm_products').insert({
      id,
      sku: sku.trim(),
      last_code: lastCode || '',
      image_url: imageUrl,
      materials_data: materialsData || '[]',
      statuses_data: statusesData || '[]',
      current_status_name: currentStatusName || '未开始',
      status_updated_at: db.fn.now(),
      progress_percent: parseFloat(progressPercent) || 0,
      factory_price: parseFloat(factoryPrice) || 0,
      fitting_count: parseInt(fittingCount, 10) || 0,
      fitting_summary: fittingSummary || '',
      rectification_records_json: rectificationRecordsJson || '[]'
    });
    res.status(201).json({ message: '开发档案已创建', id });
  } catch (error: any) {
    console.error('[DB CREATE PLM ERROR]:', error);
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE' || error.code === 'ER_DUP_ENTRY' || (error.message && error.message.includes('UNIQUE constraint failed'))) {
      return res.status(400).json({ error: 'SKU 已存在，不可重复' });
    }
    res.status(500).json({ error: error.message || error.toString() });
  }
});

export default router;
`;

content = content.replace(/\/\/ GET \/api\/plm[\s\S]*export default router;/, newRoutes);
fs.writeFileSync(file, content, 'utf8');
console.log('Rewrote plm.ts API');
