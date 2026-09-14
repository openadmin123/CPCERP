const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/App.tsx');
let content = fs.readFileSync(file, 'utf8');

if (!content.includes('PlmModule')) {
  // Import
  content = content.replace(/(import LogsModule from '\.\/components\/LogsModule';)/, "$1\nimport PlmModule from './components/PlmModule';");
  
  // Icon import
  if (!content.includes('Wand2')) {
    content = content.replace(/(Activity,)(\s*)(Box)/, "$1 Wand2,$2$3");
  }

  // Sidebar link
  const sidebarItem = `
          <button
            onClick={() => setActiveTab('plm')}
            className={\`w-full flex items-center space-x-3 px-4 py-3 rounded-xl transition-all duration-200 \${activeTab === 'plm' ? 'bg-blue-50/80 text-blue-700 shadow-sm' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}\`}
          >
            <Wand2 className={\`h-5 w-5 \${activeTab === 'plm' ? 'text-blue-600' : 'text-slate-400'}\`} />
            <span className="font-medium">新品开发</span>
          </button>
`;
  content = content.replace(/(<button[^>]*onClick=\{\(\) => setActiveTab\('status'\)\}[^>]*>[\s\S]*?<\/button>)/, "$1\n" + sidebarItem);

  // Router switch
  content = content.replace(/(<StatusModule \/>\n\s*\}*\s*\{activeTab === 'outbound')/, "<StatusModule />\n            }\n            {activeTab === 'plm' &&\n              <PlmModule />\n            }\n            {activeTab === 'outbound'");

  fs.writeFileSync(file, content, 'utf8');
  console.log('App.tsx patched');
}
