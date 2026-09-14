/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Calculator, ShoppingCart, Info, TrendingUp, DollarSign, Search , Loader2 } from 'lucide-react';
import { Product, Material, PurchaseOrder, BOMItem, User } from '../types';
import ConfirmModal from './ConfirmModal';
import api from '../api';

interface PurchasingModuleProps {
  currentUser: User;
  onNavigateToPOs: () => void;
}

export default function PurchasingModule({ currentUser, onNavigateToPOs }: PurchasingModuleProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [products, setProducts] = useState<Product[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);

  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [targetPairs, setTargetPairs] = useState<number>(100);
  
  // Custom Autocomplete State fields
  const [searchProductText, setSearchProductText] = useState('');
  const [showProductDropdown, setShowProductDropdown] = useState(false);

  // Computed results state
  const [isCalculated, setIsCalculated] = useState(false);
  const [calculatedCost, setCalculatedCost] = useState(0);
  const [structuredBOM, setStructuredBOM] = useState<{
    bomRow: BOMItem;
    material: Material;
    totalNeeded: number;
    subCost: number;
  }[]>([]);
  
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [orderSequenceNo, setOrderSequenceNo] = useState('');

  const [message, setMessage] = useState({ text: '', type: '' });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [prodsRes, matsRes] = await Promise.all([
        api.get('/products'),
        api.get('/materials')
      ]);
      const prods = Array.isArray(prodsRes.data) ? prodsRes.data : [];
      setProducts(prods);
      const mats = Array.isArray(matsRes.data) ? matsRes.data : [];
      setMaterials(mats);
      if (prods.length > 0 && !selectedProductId) {
        setSelectedProductId(prods[0].id);
      }
    } catch (e) {
      showToast('加载数据失败', 'err');
    } finally { setIsLoading(false); }
  };

  useEffect(() => {
    const active = products.find(p => p.id === selectedProductId);
    if (active) {
       setSearchProductText(`${active.sku} - ${active.name}`);
    } else {
       setSearchProductText('');
    }
  }, [selectedProductId, products]);

  const showToast = (text: string, type: 'success' | 'err') => {
    setMessage({ text, type });
    setTimeout(() => setMessage({ text: '', type: '' }), 4500);
  };

  const handleCalculate = async () => {
    if (!selectedProductId || targetPairs <= 0) {
      showToast('请输入大于0的生产规模双数！', 'err');
      return;
    }

    try {
      const bomsRes = await api.get(`/products/${selectedProductId}/boms`);
      const boms = Array.isArray(bomsRes.data) ? bomsRes.data : [];

      if (boms.length === 0) {
        showToast('该鞋款未绑定任何底层物料BOM，无法核算。', 'err');
        setIsCalculated(false);
        return;
      }

      let totalEstimate = 0;
      const computedRows = boms.map((b: any) => {
        const matId = b.materialId || b.material_id;
        const mat = materials.find(m => m.id === matId);
        if (!mat) {
          throw new Error(`系统核心原料字典中缺失了原先挂载的物料（原系统ID: ${matId}）。此项关系已成为孤儿悬空绑定，请前往材料或企划管理排查修复！`);
        }
        
        const qty = b.quantityPerPair !== undefined ? b.quantityPerPair : b.quantity;
        const safeQtyPerPair = Number(qty) || 0;
        const safeQtyPairs = Number(targetPairs) || 0;
        const safePrice = Number(mat.price) || 0;

        const needed = Number((safeQtyPerPair * safeQtyPairs).toFixed(4));
        const cost = Number((needed * safePrice).toFixed(4));
        totalEstimate += cost;
        
        return {
          bomRow: { ...b, quantityPerPair: safeQtyPerPair },
          material: mat,
          totalNeeded: needed,
          subCost: cost
        };
      });

      setStructuredBOM(computedRows);
      setCalculatedCost(totalEstimate);
      setIsCalculated(true);
      showToast('算料核算成功结束！请在下方核对明细结果。', 'success');
    } catch (err: any) {
      showToast(err.message || '核算失败', 'err');
    }
  };

  const activeProduct = products.find(p => p.id === selectedProductId);

  const handleCheckoutPurchase = () => {
    if (!activeProduct || structuredBOM.length === 0) return;
    setOrderSequenceNo('');
    setShowConfirmModal(true);
  };

  const executePurchase = async () => {
    if (!activeProduct || structuredBOM.length === 0) return;
    
    const sequenceNo = orderSequenceNo.trim();
    if (!sequenceNo) {
      showToast('订单序号不能为空，此为出库关联必要字段', 'err');
      return;
    }
    
    try {
      const payload = {
        productId: activeProduct.id,
        quantityPairs: targetPairs,
        creatorId: currentUser.id,
        creatorName: currentUser.name,
        totalEstimatedCost: calculatedCost,
        orderSequenceNo: orderSequenceNo.trim(),
        items: structuredBOM.map(item => ({
          materialId: item.material.id,
          quantityNeeded: item.totalNeeded,
          price: item.material.price,
          unit: item.material.unit,
          totalCost: item.subCost
        }))
      };

      const res = await api.post('/orders', payload);
      
      showToast(`正式集采单构建成功！单号: ${res.data.orderNo}`, 'success');
      setIsCalculated(false);
      setStructuredBOM([]);
      setShowConfirmModal(false);
      setTimeout(() => {
        onNavigateToPOs();
      }, 500);

    } catch(err: any) {
      showToast(err.response?.data?.error || err.message || '生成失败', 'err');
      setShowConfirmModal(false);
    }
  };

  const filteredSearchProducts = products.filter(p => 
      p.sku.toLowerCase().includes(searchProductText.toLowerCase()) || 
      p.name.toLowerCase().includes(searchProductText.toLowerCase())
  );

  return (
    <div className="space-y-6 max-w-5xl mx-auto relative">
      {isLoading && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-white/60 dark:bg-slate-900/60 backdrop-blur-sm rounded-xl">
          <div className="flex flex-col items-center space-y-4 p-6 bg-white/80 dark:bg-slate-800/80 rounded-2xl shadow-xl ring-1 ring-slate-900/5 dark:ring-white/10 backdrop-blur-md">
            <Loader2 className="w-10 h-10 text-blue-600 dark:text-blue-400 animate-spin" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              数据加载中...
            </p>
          </div>
        </div>
      )}

      {message.text && (
        <div className={`fixed top-4 right-4 z-[9999] p-4 rounded-xl border shadow-lg backdrop-blur-md animate-bounce flex items-center gap-2 ${
          message.type === 'success' 
            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400' 
            : 'bg-rose-500/10 border-rose-500/20 text-rose-600 dark:text-rose-400'
        }`}>
          <span>{message.type === 'success' ? '✅' : '⚠️'}</span>
          <span className="text-sm font-semibold">{message.text}</span>
        </div>
      )}

      {/* Intro Header */}
      <div>
        <h2 className="text-xl md:text-2xl font-bold tracking-tight text-slate-800 dark:text-white flex items-center gap-2">
          <Calculator className="h-6 w-6 text-indigo-500" />
          核算算料与采购统筹计划舱 (Purchasing)
        </h2>
        <p className="text-xs md:text-sm text-slate-500 dark:text-slate-400 mt-1">
          依托精密物料字典引擎，针对任意鞋款一键爆炸测算所需采购的耗料及资本规模，告别模糊算账。
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8 items-start">
        {/* Core Controls Dashboard (Left Column) */}
        <div className="lg:col-span-1 space-y-6">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs p-5">
            <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3 mb-4">
              <TrendingUp className="h-4 w-4 text-indigo-500" />
              <h3 className="font-bold text-slate-800 dark:text-white">测算规划参控</h3>
            </div>
            
            <div className="space-y-4">
              <div className="space-y-1.5 relative">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-300">
                  选择核对目标鞋靴款式 (支持模糊搜索)
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={searchProductText}
                    onChange={(e) => {
                       setSearchProductText(e.target.value);
                       setShowProductDropdown(true);
                    }}
                    onFocus={() => setShowProductDropdown(true)}
                    onBlur={() => setTimeout(() => setShowProductDropdown(false), 200)}
                    placeholder="请输入主SKU或品名进行模糊匹配..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 p-2.5 text-xs bg-white dark:bg-slate-950 text-slate-800 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  />
                  {showProductDropdown && (
                     <ul className="absolute z-50 w-full mt-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg max-h-48 overflow-y-auto">
                        {filteredSearchProducts.map(p => (
                            <li 
                              key={p.id} 
                              className="px-3 py-2 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer text-slate-700 dark:text-slate-200"
                              onClick={() => {
                                  setSelectedProductId(p.id);
                                  setSearchProductText(`${p.sku} - ${p.name}`);
                                  setShowProductDropdown(false);
                                  setIsCalculated(false);
                              }}
                            >
                                <div className="font-mono font-bold">{p.sku}</div>
                                <div className="text-[10px] text-slate-500">{p.name}</div>
                            </li>
                        ))}
                        {filteredSearchProducts.length === 0 && (
                            <li className="px-3 py-2 text-xs text-slate-400">无匹配的款式</li>
                        )}
                     </ul>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-300">
                  规划生产预估批号量纲 (双)
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={targetPairs}
                  onChange={(e) => {
                    setTargetPairs(Number(e.target.value));
                    setIsCalculated(false);
                  }}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 p-2.5 text-lg font-bold bg-white dark:bg-slate-950 text-slate-800 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 font-mono"
                />
              </div>

              <button
                onClick={handleCalculate}
                className="w-full py-3.5 mt-2 rounded-xl bg-slate-800 dark:bg-indigo-600 text-white font-bold text-sm shadow-md hover:bg-slate-700 dark:hover:bg-indigo-500 transition-colors flex justify-center items-center gap-2 cursor-pointer"
              >
                <Calculator className="h-4 w-4" />
                正式执行核算评估
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900 p-4">
             <div className="flex gap-3 text-indigo-700 dark:text-indigo-400">
                <Info className="h-5 w-5 shrink-0" />
                <p className="text-xs leading-relaxed">
                  提示：通过上方配置执行算料核拨，系统会在客户端根据最新一刻材料的单价即时得出最终预估预算金额。<br/><br/>
                  确认没有纰漏后即可构建『生成真实采购单』流入供应链。
                </p>
             </div>
          </div>
        </div>

        {/* Dynamic Computed BOM Results Pane (Right Column) */}
        <div className="lg:col-span-2">
          {!isCalculated ? (
             <div className="h-full min-h-[300px] flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/10 p-8 text-center text-slate-400 dark:text-slate-500">
               <Calculator className="h-12 w-12 mb-3 text-slate-300 dark:text-slate-700" />
               <h4 className="font-bold text-slate-500 dark:text-slate-400 text-sm">核算测绘区准备就绪</h4>
               <p className="text-xs mt-1">在左侧设置产量参数并点击"正式执行核算评估"以呈现数据爆炸图录。</p>
             </div>
          ) : (
            <div className="space-y-6">
              
              {/* Grand summary header */}
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs p-6 flex flex-col sm:flex-row justify-between items-center gap-4">
                <div className="flex items-center gap-4">
                  <div className="h-16 w-16 rounded-xl bg-slate-100 dark:bg-slate-950 overflow-hidden shrink-0 border border-slate-200 dark:border-slate-800">
                    {activeProduct?.imageUrl ? (
                      <img src={activeProduct.imageUrl} className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      <div className="h-full w-full flex items-center justify-center text-[10px] text-slate-400">无图</div>
                    )}
                  </div>
                  <div>
                    <p className="text-[10px] uppercase font-bold tracking-widest text-indigo-500 mb-0.5">TARGET PROJECT</p>
                    <h3 className="text-lg font-bold text-slate-800 dark:text-white">{activeProduct?.name}</h3>
                    <p className="text-xs text-slate-500 mt-1 font-mono">核定规模量：{targetPairs} 双</p>
                  </div>
                </div>

                <div className="text-right">
                  <p className="text-[10px] uppercase font-bold tracking-widest text-slate-400 mb-0.5">ESTIMATED TOTAL BUDGET</p>
                  <p className="text-2xl font-black text-indigo-600 dark:text-indigo-400 font-mono tracking-tight flex items-center gap-1 justify-end">
                    <span className="font-sans font-bold">¥</span>
                    {Number(calculatedCost || 0).toFixed(4)}
                  </p>
                </div>
              </div>

              {/* Spread material list */}
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
                <div className="p-4 bg-slate-50 dark:bg-slate-950 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
                  <h4 className="font-bold text-sm text-slate-700 dark:text-slate-300">辅料采购清单与细节金额估算</h4>
                  <span className="text-xs font-medium text-slate-500 bg-white dark:bg-slate-800 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700">
                    共波及 {structuredBOM.length} 项辅料
                  </span>
                </div>
                
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs whitespace-nowrap">
                    <thead>
                      <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500">
                        <th className="p-4 font-semibold w-12 text-center">图示</th>
                        <th className="p-4 font-semibold">耗用配料型号</th>
                        <th className="p-4 font-semibold text-right">参考当前库存</th>
                        <th className="p-4 font-semibold text-right">计算公式及单价基数</th>
                        <th className="p-4 font-semibold text-right text-indigo-600 dark:text-indigo-400 bg-indigo-50/30 dark:bg-indigo-950/20">目标采购规模界定</th>
                        <th className="p-4 font-semibold text-right">预估小计预算</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-700/70 border-b border-slate-200 dark:border-slate-700/70">
                      {structuredBOM.map((row) => (
                        <tr key={row.material.id} className="even:bg-slate-50 dark:even:bg-slate-800/60 hover:bg-indigo-50/60 dark:hover:bg-indigo-900/30 font-sans transition-colors" style={{ borderBottom: '1px solid currentColor', borderBottomColor: 'inherit' }}>
                          <td className="p-3 text-center">
                             {row.material.imageUrl && row.material.imageUrl.trim() !== '' ? (
                               <img src={row.material.imageUrl} className="h-8 w-8 rounded-md mx-auto object-cover border border-slate-200 dark:border-slate-700" referrerPolicy="no-referrer" />
                             ) : (
                               <div className="h-8 w-8 rounded-md bg-slate-100 dark:bg-slate-800 mx-auto border border-slate-200 dark:border-slate-700 flex items-center justify-center text-[8px] text-slate-400">无图</div>
                             )}
                          </td>
                          <td className="p-4">
                            <p className="font-mono font-bold text-slate-800 dark:text-slate-200">{row.material.sku}</p>
                            <p className="text-[11px] text-slate-500 mt-0.5 truncate max-w-[200px]">{row.material.name}</p>
                          </td>
                          <td className="p-4 text-right">
                             <p className={`font-mono font-bold ${(row.material.stock !== undefined && row.material.stock <= 0) ? 'text-rose-500' : 'text-emerald-600 dark:text-emerald-400'}`}>
                               {row.material.stock || 0} {row.material.unit}
                             </p>
                          </td>
                          <td className="p-4 text-right">
                            <p className="font-mono text-slate-600 dark:text-slate-400">{row.bomRow.quantityPerPair} / 双</p>
                            <p className="text-[10px] text-slate-400 mt-0.5 font-mono">¥ {Number(row.material.price || 0).toFixed(4)}/{row.material.unit}</p>
                          </td>
                          <td className="p-4 text-right bg-indigo-50/20 dark:bg-indigo-950/10">
                            <span className="font-mono font-black text-[13px] text-indigo-600 dark:text-indigo-400 decoration-slate-300 dark:decoration-slate-700 underline underline-offset-4">
                              {Number(row.totalNeeded || 0).toFixed(4)} {row.material.unit}
                            </span>
                          </td>
                          <td className="p-4 text-right font-mono font-bold text-slate-800 dark:text-slate-100 border-l border-slate-50 dark:border-slate-800/50">
                            ¥ {Number(row.subCost || 0).toFixed(4)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Floating Action Button for finalizing */}
              <div className="flex justify-end pt-4">
                 <button
                   onClick={handleCheckoutPurchase}
                   className="rounded-2xl bg-indigo-600 hover:bg-indigo-500 pr-6 pl-5 py-4 text-sm font-bold text-white shadow-lg shadow-indigo-600/30 flex items-center gap-3 transition-transform hover:-translate-y-1 cursor-pointer"
                 >
                   生成真实采购单据 
                   <div className="bg-white/20 p-1.5 rounded-lg backdrop-blur-xs">
                     <ShoppingCart className="h-5 w-5" />
                   </div>
                 </button>
              </div>

            </div>
          )}
        </div>
      </div>
      <ConfirmModal
        isOpen={showConfirmModal}
        title="确认生成集采单"
        message={
          <div className="space-y-4">
            <p>即将生成 '{activeProduct?.name}' 共 {targetPairs} 双规模的集中采购单？<br/>金额估算约为：¥{Number(calculatedCost || 0).toFixed(4)}</p>
            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">订单序号 (必填 - 用于出库合单)</label>
              <input
                type="text"
                placeholder="例如: 101, BATCH-99"
                value={orderSequenceNo}
                onChange={(e) => setOrderSequenceNo(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 p-2.5 text-sm bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>
        }
        onConfirm={executePurchase}
        onCancel={() => setShowConfirmModal(false)}
        confirmText="确认生成采购单"
      />
    </div>
  );
}
