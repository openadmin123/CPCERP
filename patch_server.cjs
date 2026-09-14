const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'server.ts');
let content = fs.readFileSync(file, 'utf8');

if (!content.includes('plmRouter')) {
  // inject import
  content = content.replace(/(import statusRouter from '\.\/server\/routes\/status\.ts';)/, "$1\nimport plmRouter from './server/routes/plm.ts';");
  
  // inject route
  content = content.replace(/(app\.use\('\/api\/status', statusRouter\);)/, "$1\n  app.use('/api/plm', plmRouter);");
  fs.writeFileSync(file, content, 'utf8');
  console.log('server.ts patched');
}
