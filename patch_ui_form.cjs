const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/PlmModule.tsx');
let content = fs.readFileSync(file, 'utf8');

// The main return block structure is:
// return ( <div className="space-y-6 relative">
// ...
// {!isFormOpen ? ( ... table view ) : ( <div className="bg-white ..."> ... form view )}
// ...
// ); }

// Let's improve the list view:
content = content.replace(
  /<div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">/g,
  '<div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl shadow-sm border border-slate-200/60 dark:border-slate-800/60 overflow-hidden">'
);

content = content.replace(
  /<th className="px-6 py-4 bg-slate-50 dark:bg-slate-800\/50/g,
  '<th className="px-6 py-4 bg-slate-100/50 dark:bg-slate-800/30'
);

// Enhance form view container:
content = content.replace(
  /<div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">\s*<div className="p-6 md:p-8 space-y-8">/,
  `<div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-2xl rounded-3xl shadow-xl border border-slate-200/50 dark:border-slate-800/50 overflow-hidden relative">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-emerald-500"></div>
          <div className="p-6 md:p-10 space-y-12">`
);

// Enhance "基础信息" section:
content = content.replace(
  /<h4 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">基础信息<\/h4>/g,
  '<h4 className="text-base md:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2"><span className="w-1.5 h-6 bg-indigo-500 rounded-full"></span>基础概况</h4>'
);

content = content.replace(
  /<h4 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">材料清单<\/h4>/g,
  '<h4 className="text-base md:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2"><span className="w-1.5 h-6 bg-blue-500 rounded-full"></span>BOM 核心材料清单</h4>'
);

content = content.replace(
  /<h4 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">开发进度<\/h4>/g,
  '<h4 className="text-base md:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2"><span className="w-1.5 h-6 bg-emerald-500 rounded-full"></span>开发流程节点</h4>'
);

// Inputs styling upgrade:
content = content.replace(
  /className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition-shadow"/g,
  'className="w-full px-4 py-3 bg-slate-50/50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition-all focus:bg-white dark:focus:bg-slate-900"'
);
content = content.replace(
  /className="w-full p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 outline-none resize-none"/g,
  'className="w-full p-3 bg-slate-50/50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 outline-none resize-none transition-all focus:bg-white dark:focus:bg-slate-900"'
);
content = content.replace(
  /className="flex-1 p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 outline-none resize-none"/g,
  'className="flex-1 p-3 bg-slate-50/50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 outline-none resize-none transition-all focus:bg-white dark:focus:bg-slate-900"'
);

// Improve Image Upload Container
content = content.replace(
  /className="w-full h-full flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-900 rounded-lg border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-indigo-500 dark:hover:border-indigo-400 transition-colors cursor-pointer overflow-hidden"/g,
  'className="w-full h-full flex flex-col items-center justify-center bg-slate-50/50 dark:bg-slate-800/50 rounded-2xl border-2 border-dashed border-slate-300/80 dark:border-slate-700/80 hover:border-indigo-500 dark:hover:border-indigo-400 hover:bg-indigo-50/50 dark:hover:bg-indigo-900/20 transition-all cursor-pointer overflow-hidden"'
);

// Save Button
content = content.replace(
  /className="flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-colors shadow-sm disabled:opacity-50"/g,
  'className="flex items-center gap-2 px-8 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl hover:from-indigo-700 hover:to-purple-700 transition-all shadow-md hover:shadow-lg disabled:opacity-50 transform hover:-translate-y-0.5 font-medium"'
);

// Grid tweaks for the phase cards
content = content.replace(
  /className=\{\`p-4 rounded-xl border space-y-3 \$\{isLocked \? 'border-slate-100 dark:border-slate-800 bg-slate-100 dark:bg-slate-900\/50 opacity-50' : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800\/50'\}\`\}/g,
  "className={`p-5 rounded-2xl border transition-all ${isLocked ? 'border-slate-100 dark:border-slate-800/30 bg-slate-50/50 dark:bg-slate-900/30 opacity-60' : 'border-slate-200/60 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 shadow-sm hover:shadow-md'} space-y-4`}"
);

// Title styling
content = content.replace(
  /<span className="bg-indigo-100 text-indigo-600 p-2 rounded-lg">新品开发<\/span>/g,
  '<span className="bg-gradient-to-r from-indigo-100 to-purple-100 dark:from-indigo-900/40 dark:to-purple-900/40 text-indigo-700 dark:text-indigo-300 px-3 py-1.5 rounded-xl border border-indigo-200/50 dark:border-indigo-700/30">新品开发</span>'
);

fs.writeFileSync(file, content, 'utf8');
console.log('UI Patched successfully.');
