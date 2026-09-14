const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/App.tsx');
let content = fs.readFileSync(file, 'utf8');

// Update labels
content = content.replace(/'数据集观察面板仪'/g, "'数据分析'");
// '新品开发' is already '新品开发'
content = content.replace(/'材料物料字典'/g, "'材物料库'");
content = content.replace(/'成品款式BOM'/g, "'成品款式'");
content = content.replace(/'算料一键采购'/g, "'算料采购'");
content = content.replace(/'采购单号跟进'/g, "'采购跟进'");
// '出库功能' is already '出库功能'
content = content.replace(/'用户安全管理'/g, "'用户安全'");
content = content.replace(/'操作审计日志'/g, "'操作日志'");

// Update Sidebar UI
content = content.replace(
  /<div className="text-\[10px\] font-black text-slate-400 tracking-wider uppercase mb-4 px-3">\s*📂 系统功能导航树\s*<\/div>/,
  `<div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 tracking-wider uppercase mb-6 px-3 flex items-center gap-2">
            <span className="w-1.5 h-4 bg-indigo-500 rounded-full"></span>
            功能导航
          </div>`
);

// Update button styles
content = content.replace(
  /\className=\{\`\n                    w-full flex items-center gap-3 px-3 py-3 rounded-xl text-xs md:text-sm font-semibold transition-all duration-150 cursor-pointer text-left\n                    \$\{isActive \n                      \? 'bg-indigo-600 text-white shadow-md shadow-indigo-600\/15' \n                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900\/50 hover:text-indigo-600 dark:hover:text-indigo-400'\}\n                  \`\}/g,
  `className={\`
                    group w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs md:text-sm font-medium transition-all duration-200 cursor-pointer text-left relative overflow-hidden
                    \${isActive 
                      ? 'bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 font-bold' 
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50 hover:text-indigo-600 dark:hover:text-indigo-400'}
                  \`}`
);

// Add the active indicator bar inside the button and change icon styling slightly
content = content.replace(
  /<IconComp className=\{\`h-4.5 w-4.5 \$\{isActive \? 'text-white' : 'text-slate-400'\}\`\} \/>/g,
  `<div className={\`absolute left-0 top-0 bottom-0 w-1 bg-indigo-600 dark:bg-indigo-500 transition-transform duration-300 \${isActive ? 'scale-y-100' : 'scale-y-0'}\`}></div>
                  <IconComp className={\`h-5 w-5 transition-colors duration-200 \${isActive ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400 group-hover:text-indigo-500'}\`} />`
);

// Update sidebar background to be slightly cleaner
content = content.replace(
  /className=\{\`\n            fixed md:relative inset-y-0 left-0 z-30 w-64 border-r border-slate-200\/50 dark:border-slate-800\/40 bg-white\/75 dark:bg-slate-900\/75 backdrop-blur-xl md:backdrop-blur-none transition-transform duration-300 transform p-4 space-y-2 shrink-0 md:translate-x-0/g,
  `className={\`
            fixed md:relative inset-y-0 left-0 z-30 w-64 border-r border-slate-200/50 dark:border-slate-800/50 bg-white/60 dark:bg-slate-900/60 backdrop-blur-2xl transition-transform duration-300 transform p-5 space-y-2 shrink-0 md:translate-x-0`
);


// Bottom widget
content = content.replace(
  /bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-900 text-\[10px\] text-slate-400\/85/g,
  `bg-slate-50/50 dark:bg-slate-800/30 border border-slate-200/50 dark:border-slate-700/50 text-[11px] text-slate-500 dark:text-slate-400 backdrop-blur-sm shadow-sm`
);

fs.writeFileSync(file, content, 'utf8');
console.log('App.tsx Sidebar Patched successfully.');
