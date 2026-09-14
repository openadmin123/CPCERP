const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'server/routes/plm.ts');
let content = fs.readFileSync(file, 'utf8');

// Fix limit on GET
content = content.replace(
  /const records = await db\('plm_products'\)\.orderBy\('created_at', 'desc'\);/,
  "const records = await db('plm_products').orderBy('created_at', 'desc').limit(200);"
);

// Fix MIME Security
const newFilter = `  fileFilter: (req, file, cb) => {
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
  }`;
content = content.replace(/  fileFilter: \(req, file, cb\) => \{[\s\S]*?  \}/, newFilter);

// Fix Database Duplicate SKU catching
const newCatch = `  } catch (error: any) {
    console.error('[DB CREATE PLM ERROR]:', error);
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE' || error.code === 'ER_DUP_ENTRY' || (error.message && error.message.includes('UNIQUE constraint failed'))) {
      return res.status(400).json({ error: '该 SKU 已存在，请使用其他 SKU' });
    }
    res.status(500).json({ error: error.message || error.toString() });
  }`;
content = content.replace(/  \} catch \(error: any\) \{[\s\S]*?  \}/, newCatch);

fs.writeFileSync(file, content, 'utf8');
console.log('plm.ts patched');
