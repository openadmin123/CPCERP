import express from 'express';
import crypto from 'crypto';
import path from 'path';
import multer from 'multer';
import fs from 'fs';
import { db } from '../db';

const router = express.Router();

const yyyymmdd = () => {
  const d = new Date();
  return d.toISOString().split('T')[0].replace(/-/g, '');
};

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, path.join(process.cwd(), 'uploads'));
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname);
    const name = `plm_${yyyymmdd()}_${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    cb(null, name);
  }
});

const upload = multer({ 
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB per file
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const forbiddenExts = ['.php', '.js', '.sh', '.exe', '.bat', '.cmd', '.ts', '.html'];
    if (forbiddenExts.includes(ext)) {
      return cb(new Error('不允许上传该类型的文件'));
    }
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('只允许上传图片文件'));
    }
  }
});

const safeUpload = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  upload.single('productImg')(req, res, function (err) {
    if (err instanceof multer.MulterError) {
      return res.status(400).json({ error: `上传文件错误: ${err.message}` });
    } else if (err) {
      return res.status(500).json({ error: `未知上传错误: ${err.message}` });
    }
    next();
  });
};


const safeParseJSON = (str: any) => {
  if (!str) return '[]';
  try {
    JSON.parse(str);
    return str;
  } catch (e) {
    throw new Error('无效的 JSON 数据格式');
  }
};

// GET /api/plm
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
    imageUrl = `/uploads/${req.file.filename}`;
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
      materials_data: safeParseJSON(materialsData),
      statuses_data: safeParseJSON(statusesData),
      current_status_name: currentStatusName || '未开始',
      status_updated_at: db.fn.now(),
      progress_percent: parseFloat(progressPercent) || 0,
      factory_price: parseFloat(factoryPrice) || 0,
      fitting_count: parseInt(fittingCount, 10) || 0,
      fitting_summary: fittingSummary || '',
      rectification_records_json: safeParseJSON(rectificationRecordsJson)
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

// PUT /api/plm/:id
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
      materials_data: safeParseJSON(materialsData),
      statuses_data: safeParseJSON(statusesData),
      current_status_name: currentStatusName || '未开始',
      status_updated_at: db.fn.now(),
      progress_percent: parseFloat(progressPercent) || 0,
      factory_price: parseFloat(factoryPrice) || 0,
      fitting_count: parseInt(fittingCount, 10) || 0,
      fitting_summary: fittingSummary || '',
      rectification_records_json: safeParseJSON(rectificationRecordsJson)
    };

    if (req.file) {
      updateData.image_url = `/uploads/${req.file.filename}`;
    }

    await db('plm_products').where({ id }).update(updateData);
    res.json({ message: '开发档案已更新' });
  } catch (error: any) {
    console.error('[DB UPDATE PLM ERROR]:', error);
    res.status(500).json({ error: error.message || error.toString() });
  }
});


// DELETE /api/plm/:id
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const existing = await db('plm_products').where({ id }).first();
    if (!existing) {
      return res.status(404).json({ error: '档案不存在' });
    }
    
    await db('plm_products').where({ id }).del();
    res.json({ message: '档案已成功删除' });
  } catch (error: any) {
    console.error('[DB DELETE PLM ERROR]:', error);
    res.status(500).json({ error: error.message || error.toString() });
  }
});

export default router;


