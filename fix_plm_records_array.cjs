const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/PlmModule.tsx');
let content = fs.readFileSync(file, 'utf8');

content = content.replace(
  /const res = await api\.get\('\/plm'\);\s*setRecords\(res\.data\);/,
  "const res = await api.get('/plm');\n      if (Array.isArray(res.data)) {\n        setRecords(res.data);\n      } else {\n        console.error('API did not return an array', res.data);\n        setRecords([]);\n      }"
);

fs.writeFileSync(file, content, 'utf8');
console.log('Added Array.isArray check');
