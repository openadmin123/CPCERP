const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/OutboundModule.tsx');
let content = fs.readFileSync(file, 'utf8');

const targetThead = `<th className="p-4 text-xs font-semibold text-slate-500">采购单号</th>`;
const replacementThead = `<th className="p-4 text-xs font-semibold text-slate-500">合单序号</th>
                    <th className="p-4 text-xs font-semibold text-slate-500">采购单号</th>`;

content = content.replace(targetThead, replacementThead);

const targetTr = `<td className="p-4">
                        <span className="font-mono text-xs font-bold text-slate-600 block">{po.orderNo}</span>
                      </td>`;
const replacementTr = `<td className="p-4">
                        <span className="font-sans font-black text-indigo-600 block text-sm bg-indigo-50 px-2 py-1 rounded-md inline-block">{po.orderSequenceNo || '无序号'}</span>
                      </td>
                      <td className="p-4">
                        <span className="font-mono text-xs font-bold text-slate-600 block break-all">{po.orderNo}</span>
                      </td>`;

content = content.replace(targetTr, replacementTr);

fs.writeFileSync(file, content, 'utf8');
