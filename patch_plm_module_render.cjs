const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/PlmModule.tsx');
let content = fs.readFileSync(file, 'utf8');

const newBasicInfo = `              <h4 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">基础信息</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="col-span-1 md:col-span-2 lg:col-span-1">
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">产品图片</label>
                  <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors overflow-hidden">
                    {imagePreview ? (
                      <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                    ) : (
                      <div className="flex flex-col items-center justify-center pt-5 pb-6">
                        <ImageIcon className="w-8 h-8 text-slate-400 mb-2" />
                        <p className="text-xs text-slate-500 dark:text-slate-400">点击上传</p>
                      </div>
                    )}
                    <input type="file" className="hidden" accept="image/*" onChange={handleImageChange} />
                  </label>
                </div>
                <div className="space-y-4 col-span-1 lg:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                      款号 (SKU) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={sku}
                      onChange={e => setSku(e.target.value)}
                      placeholder="手动输入唯一款号"
                      className="w-full h-10 px-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">楦号 (可选)</label>
                    <input
                      type="text"
                      value={lastCode}
                      onChange={e => setLastCode(e.target.value)}
                      className="w-full h-10 px-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">试脚次数</label>
                    <input
                      type="number"
                      min="0"
                      value={fittingCount}
                      onChange={e => setFittingCount(parseInt(e.target.value) || 0)}
                      className="w-full h-10 px-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">最后一次试脚总结</label>
                    <textarea
                      value={fittingSummary}
                      onChange={e => setFittingSummary(e.target.value)}
                      rows={2}
                      className="w-full p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 outline-none resize-none"
                    />
                  </div>
                </div>
              </div>
            </section>
            
            {/* 退货分析整改记录 */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">退货分析整改记录</h4>
                <button 
                  type="button"
                  onClick={() => setRectificationRecords([...rectificationRecords, ''])}
                  disabled={rectificationRecords.length >= 5}
                  className="text-xs px-3 py-1.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> 添加整改记录
                </button>
              </div>
              {rectificationRecords.length === 0 ? (
                <div className="text-center py-6 border border-dashed border-slate-200 dark:border-slate-700 rounded-xl text-slate-400 text-sm">
                  暂无整改记录
                </div>
              ) : (
                <div className="space-y-3">
                  {rectificationRecords.map((record, index) => (
                    <div key={index} className="flex gap-2 items-start">
                      <span className="w-6 h-6 flex items-center justify-center bg-slate-100 dark:bg-slate-800 rounded-full text-xs text-slate-500 mt-1 flex-shrink-0">
                        {index + 1}
                      </span>
                      <textarea
                        value={record}
                        onChange={(e) => {
                          const newRecords = [...rectificationRecords];
                          newRecords[index] = e.target.value;
                          setRectificationRecords(newRecords);
                        }}
                        placeholder="输入退货分析与整改措施..."
                        rows={2}
                        className="flex-1 p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 outline-none resize-none"
                      />
                      <button
                        type="button"
                        onClick={() => setRectificationRecords(rectificationRecords.filter((_, i) => i !== index))}
                        className="mt-1 p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors flex-shrink-0"
                        title="删除记录"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}`;

content = content.replace(/              <h4 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">基础信息<\/h4>[\s\S]*?<\/section>/, newBasicInfo);

fs.writeFileSync(file, content, 'utf8');
console.log('PlmModule render patched');
