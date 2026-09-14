const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/OutboundModule.tsx');
let content = fs.readFileSync(file, 'utf8');

// Find the text containers for the status (e.g., 已出库, 未出库, 已打印)
// Example: <span className="text-[10px] bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-sm font-bold border border-emerald-200">已出库</span>
content = content.replace(
  /<span className="text-\[10px\] (.*?)">已出库<\/span>/g,
  '<span className="text-[10px] $1 whitespace-nowrap">已出库</span>'
);
content = content.replace(
  /<span className="text-\[10px\] (.*?)">未出库<\/span>/g,
  '<span className="text-[10px] $1 whitespace-nowrap">未出库</span>'
);
content = content.replace(
  /<span className="text-\[10px\] (.*?)">已打印<\/span>/g,
  '<span className="text-[10px] $1 whitespace-nowrap">已打印</span>'
);

// We also might want to apply whitespace-nowrap to the <th> header or the <td>
content = content.replace(
  /<th className="p-4 text-xs font-semibold text-slate-500 text-center">出库状态<\/th>/g,
  '<th className="p-4 text-xs font-semibold text-slate-500 text-center whitespace-nowrap">出库状态</th>'
);

content = content.replace(
  /<th className="p-4 text-xs font-semibold text-slate-500 text-center">操作<\/th>/g,
  '<th className="p-4 text-xs font-semibold text-slate-500 text-center whitespace-nowrap">操作</th>'
);

fs.writeFileSync(file, content, 'utf8');
