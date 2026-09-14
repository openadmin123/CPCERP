const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/App.tsx');
let content = fs.readFileSync(file, 'utf8');

// Inject into TAB_ITEMS
if (!content.includes("{ id: 'plm'")) {
  content = content.replace(
    /(const TAB_ITEMS = \[\s*\{ id: 'dashboard', [^\n]+\n)/,
    "$1    { id: 'plm', label: '新品开发', icon: Wand2, component: PlmModule },\n"
  );
}

// Inject into renderActiveModule
if (!content.includes("case 'plm':")) {
  content = content.replace(
    /(case 'dashboard':\n\s*return <DashboardModule \/>;\n)/,
    "$1      case 'plm':\n        return <PlmModule />;\n"
  );
}

fs.writeFileSync(file, content, 'utf8');
console.log('App.tsx sidebar patched');
