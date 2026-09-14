const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/DashboardModule.tsx');
let content = fs.readFileSync(file, 'utf8');

// Replace all <ResponsiveContainer width="100%" height="100%"> with one that has minWidth and minHeight
content = content.replace(
  /<ResponsiveContainer width="100%" height="100%">/g,
  '<ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>'
);

fs.writeFileSync(file, content, 'utf8');
console.log('Chart warnings patched.');
