const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/OutboundModule.tsx');
let content = fs.readFileSync(file, 'utf8');

const target = `{paginatedOrders.map((po) => (
                    <tr key={po.id} className="even:bg-slate-50 hover:bg-indigo-50/60 transition-colors">
                      <td className="p-4">
                        <span className="font-sans font-black text-indigo-600 text-sm bg-indigo-50 px-2 py-1 rounded-md inline-block">{po.orderSequenceNo || '无序号'}</span>
                      </td>
                      <td className="p-4">
                        <span className="font-mono text-xs font-bold text-slate-600 block break-all">{po.orderNo}</span>
                      </td>
                      <td className="p-4">
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-800 text-sm">{po.productSku}</span>
                          <span className="text-xs text-slate-500">{po.productName}</span>
                        </div>
                      </td>
                      <td className="p-4 text-right font-mono font-bold text-slate-800">{po.quantityPairs}</td>
                      <td className="p-4 text-center">
                        <div className="flex flex-col gap-1 items-center justify-center">
                          {po.outboundId ? (
                            <span className="text-[10px] bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-sm font-bold border border-emerald-200 whitespace-nowrap">已出库</span>
                          ) : (
                            <span className="text-[10px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded-sm font-bold whitespace-nowrap">未出库</span>
                          )}
                          {po.isPrinted && (
                             <span className="text-[10px] bg-blue-100 text-blue-700 px-2 py-0.5 rounded-sm font-bold border border-blue-200 whitespace-nowrap">已打印</span>
                          )}
                        </div>
                      </td>
                      <td className="p-4 text-center">
                        <div className="flex justify-center items-center gap-2">
                          <button 
                            onClick={() => handleOpenShipModal(po)}
                            disabled={po.isFinancialsLocked}
                            className={\`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors \${
                              po.isFinancialsLocked 
                                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                : 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200'
                            }\`}
                          >
                            出库
                          </button>
                          <button 
                            onClick={() => handleOpenPrintModal(po)}
                            disabled={!po.outboundId}
                            className="bg-slate-100 text-slate-600 hover:bg-slate-200 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            查看出库单
                          </button>
                          <button
                            onClick={() => handleOpenFinModal(po)}
                            disabled={!po.outboundId}
                            className="bg-amber-100 text-amber-700 hover:bg-amber-200 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            财务
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}`;

const replacement = `{paginatedOrders.map((po) => {
                    const hasSavedOutbound = Array.isArray(po.markupData) && po.markupData.length > 0;
                    return (
                    <tr key={po.id} className="even:bg-slate-50 hover:bg-indigo-50/60 transition-colors">
                      <td className="p-4">
                        <span className="font-sans font-black text-indigo-600 text-sm bg-indigo-50 px-2 py-1 rounded-md inline-block">{po.orderSequenceNo || '无序号'}</span>
                      </td>
                      <td className="p-4">
                        <span className="font-mono text-xs font-bold text-slate-600 block break-all">{po.orderNo}</span>
                      </td>
                      <td className="p-4">
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-800 text-sm">{po.productSku}</span>
                          <span className="text-xs text-slate-500">{po.productName}</span>
                        </div>
                      </td>
                      <td className="p-4 text-right font-mono font-bold text-slate-800">{po.quantityPairs}</td>
                      <td className="p-4 text-center">
                        <div className="flex flex-col gap-1 items-center justify-center">
                          {hasSavedOutbound ? (
                            <span className="text-[10px] bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-sm font-bold border border-emerald-200 whitespace-nowrap">已出库</span>
                          ) : (
                            <span className="text-[10px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded-sm font-bold whitespace-nowrap">未出库</span>
                          )}
                          {po.isPrinted && (
                             <span className="text-[10px] bg-blue-100 text-blue-700 px-2 py-0.5 rounded-sm font-bold border border-blue-200 whitespace-nowrap">已打印</span>
                          )}
                        </div>
                      </td>
                      <td className="p-4 text-center">
                        <div className="flex justify-center items-center gap-2">
                          <button 
                            onClick={() => handleOpenShipModal(po)}
                            disabled={po.isFinancialsLocked}
                            className={\`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors \${
                              po.isFinancialsLocked 
                                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                : 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200'
                            }\`}
                          >
                            出库
                          </button>
                          <button 
                            onClick={() => handleOpenPrintModal(po)}
                            disabled={!hasSavedOutbound}
                            className="bg-slate-100 text-slate-600 hover:bg-slate-200 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            查看出库单
                          </button>
                          <button
                            onClick={() => handleOpenFinModal(po)}
                            disabled={!hasSavedOutbound}
                            className="bg-amber-100 text-amber-700 hover:bg-amber-200 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            财务
                          </button>
                        </div>
                      </td>
                    </tr>
                  );})}`;

content = content.replace(target, replacement);

fs.writeFileSync(file, content, 'utf8');
