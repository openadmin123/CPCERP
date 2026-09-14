const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'server.ts');
let content = fs.readFileSync(file, 'utf8');

if (!content.includes('plmRouter')) {
  // inject import
  content = content.replace(/(import usersRouter from '\.\/server\/routes\/users';)/, "$1\nimport plmRouter from './server/routes/plm';");
  
  // inject route
  content = content.replace(/(app\.use\('\/api\/users', requireAuth, usersRouter\);)/, "$1\n  app.use('/api/plm', requireAuth, plmRouter);");
  fs.writeFileSync(file, content, 'utf8');
  console.log('server.ts patched again 3');
}
