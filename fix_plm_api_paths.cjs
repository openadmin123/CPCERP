const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/PlmModule.tsx');
let content = fs.readFileSync(file, 'utf8');

content = content.replace(/api\.get\('\/api\/plm'\)/g, "api.get('/plm')");
content = content.replace(/api\.post\('\/api\/plm'/g, "api.post('/plm'");

fs.writeFileSync(file, content, 'utf8');
console.log('Fixed API paths in PlmModule.tsx');
