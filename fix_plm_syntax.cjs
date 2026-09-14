const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'server/routes/plm.ts');
let content = fs.readFileSync(file, 'utf8');

const oldFilter = `  fileFilter: (req, file, cb) => {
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
  } else {
      cb(new Error('只允许上传图片文件'));
    }
  }`;

const fixedFilter = `  fileFilter: (req, file, cb) => {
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

content = content.replace(oldFilter, fixedFilter);
fs.writeFileSync(file, content, 'utf8');
console.log('Fixed plm.ts syntax');
