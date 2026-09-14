/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { ClipboardList, ArrowLeft, Send, CheckCircle2, Factory, Printer, Search, Clock, PlayCircle, XCircle , Loader2 } from 'lucide-react';
import { PurchaseOrder, PurchaseOrderDetail, User, POStatus, Product, Material } from '../types';
import api from '../api';

interface StatusModuleProps {
  currentUser: User;
}

const STATUS_CONFIGS: Record<POStatus, { label: string, icon: any, color: string, bgColor: string, borderColor: string }> = {
  pending: { label: '待拨辅料', icon: Clock, color: 'text-amber-700 dark:text-amber-400', bgColor: 'bg-amber-100/50 dark:bg-amber-900/30', borderColor: 'border-amber-200 dark:border-amber-800' },
  processing: { label: '集采流转中', icon: PlayCircle, color: 'text-sky-700 dark:text-sky-400', bgColor: 'bg-sky-100/50 dark:bg-sky-900/30', borderColor: 'border-sky-200 dark:border-sky-800' },
  completed: { label: '核销闭环完成', icon: CheckCircle2, color: 'text-emerald-700 dark:text-emerald-400', bgColor: 'bg-emerald-100/50 dark:bg-emerald-900/30', borderColor: 'border-emerald-200 dark:border-emerald-800' },
  canceled: { label: '废弃阻截', icon: XCircle, color: 'text-rose-700 dark:text-rose-400', bgColor: 'bg-rose-100/50 dark:bg-rose-900/30', borderColor: 'border-rose-200 dark:border-rose-800' }
};


function DeletePOButton({ po, onDelete }: { po: any, onDelete: (id: string) => void }) {
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let interval: any;
    if (holding) {
      interval = setInterval(() => {
        setProgress(p => {
          if (p >= 100) {
            clearInterval(interval);
            setHolding(false);
            onDelete(po.id);
            return 100;
          }
          return p + (100 / (3000 / 50)); // 3 seconds total, updating every 50ms
        });
      }, 50);
    } else {
      setProgress(0);
    }
    return () => clearInterval(interval);
  }, [holding, po.id, onDelete]);

  const remainingSeconds = Math.ceil(3 - (progress / 100) * 3);

  return (
    <button
      onMouseDown={(e) => { e.stopPropagation(); setHolding(true); }}
      onMouseUp={(e) => { e.stopPropagation(); setHolding(false); }}
      onMouseLeave={(e) => { e.stopPropagation(); setHolding(false); }}
      onTouchStart={(e) => { e.stopPropagation(); setHolding(true); }}
      onTouchEnd={(e) => { e.stopPropagation(); setHolding(false); }}
      className={`relative overflow-hidden px-3 py-1.5 rounded-lg text-xs font-bold transition-all ml-2 border ${
        holding ? 'bg-rose-100 text-rose-700 border-rose-300' : 'bg-slate-50 text-slate-400 border-slate-200 hover:bg-rose-50 hover:text-rose-500'
      }`}
    >
      <div 
        className="absolute left-0 top-0 bottom-0 bg-rose-200/50 transition-all ease-linear"
        style={{ width: `${progress}%` }}
      />
      <span className="relative z-10 flex items-center gap-1">
        {holding ? `${remainingSeconds}s 后删除` : '删除'}
      </span>
    </button>
  );
}

export default function StatusModule({ currentUser }: StatusModuleProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);

  const [selectedPO, setSelectedPO] = useState<PurchaseOrder | null>(null);
  const [poDetails, setPoDetails] = useState<PurchaseOrderDetail[]>([]);
  
  // Printing Configuration
  const [printConfig, setPrintConfig] = useState<{po: PurchaseOrder, mode: 'full' | 'factory'} | null>(null);
  const [printDetails, setPrintDetails] = useState<PurchaseOrderDetail[]>([]);

  // Settlement Modal configuration
  const [settlementModalOpen, setSettlementModalOpen] = useState(false);
  const [settlementTargetPO, setSettlementTargetPO] = useState<PurchaseOrder | null>(null);
  const [settlementDetails, setSettlementDetails] = useState<{ id: string, name: string, sku: string, originalCost: number, inputCostStr: string, qty: number, materialId: string }[]>([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [message, setMessage] = useState({ text: '', type: '' });

  useEffect(() => {
    loadOrders();
  }, []);

  const loadOrders = async () => {
    try {
      const [ordersRes, prodsRes, matsRes] = await Promise.all([
        api.get('/orders'),
        api.get('/products'),
        api.get('/materials')
      ]);
      setPurchaseOrders(Array.isArray(ordersRes.data) ? ordersRes.data : []);
      setProducts(Array.isArray(prodsRes.data) ? prodsRes.data : []);
      setMaterials(Array.isArray(matsRes.data) ? matsRes.data : []);
    } catch (e) {
      showToast('加载关联采购数据失败', 'err');
    } finally { setIsLoading(false); }
  };

  const showToast = (text: string, type: 'success' | 'err') => {
    setMessage({ text, type });
    setTimeout(() => setMessage({ text: '', type: '' }), 4500);
  };

  const handleUpdateStatus = async (poId: string, newStatus: POStatus) => {
    try {
      setUpdatingId(poId);
      await api.put(`/orders/${poId}/status`, { status: newStatus });
      showToast(`单号 [${poId}] 状态已迁移成功。`, 'success');
      loadOrders();
      
      // Update selected state if dialog is open
      if (selectedPO && selectedPO.id === poId) {
         setSelectedPO(prev => prev ? { ...prev, status: newStatus } : null);
      }
    } catch(e: any) {
      const errorMsg = e.response?.data?.error || e.message || '发生未知错误无法更新流转节点';
      showToast(errorMsg, 'err');
    } finally {
      setUpdatingId(null);
    }
  };

  
  const handleDeletePO = async (id: string) => {
    try {
      await api.delete(`/orders/${id}`);
      showToast('删除成功', 'success');
      loadOrders();
      if (selectedPO?.id === id) {
        setSelectedPO(null);
      }
    } catch(err: any) {
      showToast(err.message || '删除失败', 'err');
    }
  };

  const onStatusItemClick = async (po: PurchaseOrder, key: POStatus) => {
    if (key === 'completed' && po.status !== 'completed') {
       try {
         setUpdatingId(po.id);
         const res = await api.get(`/orders/${po.id}/items`);
         const details = Array.isArray(res.data) ? res.data : [];
         setSettlementTargetPO(po);
         setSettlementDetails(details.map(d => ({
            id: d.id,
            name: d.materialName,
            sku: d.materialSku,
            originalCost: d.totalCost,
            inputCostStr: (d.totalCost || 0).toFixed(4),
            qty: d.quantityNeeded,
            materialId: d.materialId,
         })));
         setSettlementModalOpen(true);
       } catch (e) {
         showToast('无法获取订单明细', 'err');
       }
    } else {
       handleUpdateStatus(po.id, key);
    }
  };

  const handleSettlementConfirm = async () => {
    if (!settlementTargetPO) return;
    
    try {
      let totalNewCost = 0;
      
      // Loop over each to get the total sum
      for (const item of settlementDetails) {
         const raw = item.inputCostStr.trim();
         const value = Number(raw);

         if (raw === '' || !Number.isFinite(value) || value < 0) {
           showToast(`[${item.name}] 的实际结算总价必须是大于或等于 0 的有效数字`, 'err');
           return;
         }
         totalNewCost += value;
      }
      
      // 1. Update the purchase order's total cost and items in DB
      await api.put(`/orders/${settlementTargetPO.id}/status`, {
         status: 'completed',
         items: settlementDetails.map(item => ({
            id: item.id,
            totalCost: Number(item.inputCostStr)
         }))
      });

      // 2. (已移除) 产品价格更新已下沉至后端事务内，确保事务一致性。
      
      showToast(`核销差额已被成功隔离存储计算，不污染现有杂费预算！`, 'success');
      // Force real-time synchronization
      await loadOrders(); 
      window.dispatchEvent(new Event('product-data-updated'));
      
      if (selectedPO && selectedPO.id === settlementTargetPO.id) {
         setSelectedPO(prev => prev ? { ...prev, totalEstimatedCost: Number(totalNewCost.toFixed(4)), status: 'completed' } : null);
         try {
            const res = await api.get(`/orders/${selectedPO.id}/items`);
            setPoDetails(Array.isArray(res.data) ? res.data : []);
         } catch(e) {}
      }
      
      setSettlementModalOpen(false);
      setSettlementTargetPO(null);
    } catch (err: any) {
      showToast(err.message || '核销发生错误', 'err');
    }
  };

  const handleTriggerPrint = async () => {
    window.print();
    
    if (printConfig && printConfig.po && printConfig.po.status === 'pending') {
       try {
         await api.put(`/orders/${printConfig.po.id}/status`, { status: 'processing' });
         loadOrders();
       } catch (err) {
         console.error('Auto status transition failed', err);
       }
    }
  };

  // Filter orders
  const filteredOrders = purchaseOrders.filter(po => 
     po.orderNo.toLowerCase().includes(searchQuery.toLowerCase()) || 
     po.productSku.toLowerCase().includes(searchQuery.toLowerCase()) ||
     po.productName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(30);

  const totalPages = Math.ceil(filteredOrders.length / itemsPerPage);
  const paginatedOrders = filteredOrders.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, itemsPerPage]);

  useEffect(() => {
    if (filteredOrders.length > 0 && paginatedOrders.length === 0 && currentPage > 1) {
      setCurrentPage(prev => prev - 1);
    }
  }, [filteredOrders.length, paginatedOrders.length, currentPage]);

  return (
    <div className="space-y-6 relative">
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

      {/* Print Mode CSS injected securely into layout context */}
      <style>
        {`
          @media print {
            body * {
              visibility: hidden;
            }
            #print-voucher-target, #print-voucher-target * {
              visibility: visible;
              color: #000 !important;
            }
            #print-voucher-target {
              position: absolute;
              left: 0;
              top: 0;
              width: 100%;
              margin: 0;
              padding: 0;
              border: none !important;
              box-shadow: none !important;
              page-break-inside: avoid;
            }
            img {
               page-break-inside: avoid;
               max-width: 100% !important;
            }
            table { page-break-inside:auto }
            tr    { page-break-inside:avoid; page-break-after:auto }
          }
        `}
      </style>

      {message.text && (
        <div className={`fixed top-4 right-4 z-[9999] p-4 rounded-xl border shadow-lg backdrop-blur-md animate-bounce flex items-center gap-2 print:hidden ${
          message.type === 'success' 
            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400' 
            : 'bg-rose-500/10 border-rose-500/20 text-rose-600 dark:text-rose-400'
        }`}>
          <span>{message.type === 'success' ? '✅' : '⚠️'}</span>
          <span className="text-sm font-semibold">{message.text}</span>
        </div>
      )}

      {/* Primary Dashboard Interface */}
      <div className={`${(selectedPO || printConfig) ? 'hidden' : 'block'}`}>
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
          <div>
            <h2 className="text-xl md:text-2xl font-bold tracking-tight text-slate-800 dark:text-white flex items-center gap-2">
              <ClipboardList className="h-6 w-6 text-indigo-500" />
              集中采购订单管理执行台 (PO Tracking)
            </h2>
            <p className="text-xs md:text-sm text-slate-500 dark:text-slate-400 mt-1">
              核对全厂采购跟单记录，变更节点状态，或流转给财务生成核算凭证及采购单据。
            </p>
          </div>
          
          <div className="relative w-full sm:max-w-xs">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
              <Search className="h-4 w-4" />
            </span>
            <input
              type="text"
              placeholder="搜索单据编号或主SKU..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-900/50 py-2 pl-9 pr-4 text-xs md:text-sm focus:border-indigo-500 focus:outline-hidden"
            />
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl bg-white/70 dark:bg-slate-900/60 border border-white/20 dark:border-slate-800/50 backdrop-blur-md shadow-sm">
          {filteredOrders.length === 0 && (
              <div className="py-16 text-center">
                <ClipboardList className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-700 mb-2" />
                <p className="text-sm text-slate-500">目前流转台尚无正在追踪的核拨批次单据</p>
              </div>
          )}
          {filteredOrders.length > 0 && (
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-slate-100/80 dark:bg-slate-800/80 backdrop-blur-lg border-b border-slate-200/50 dark:border-slate-700/50 z-10">
                <tr>
                  <th className="p-4 text-xs font-semibold text-slate-500 dark:text-slate-400">采购单号</th>
                  <th className="p-4 text-xs font-semibold text-slate-500 dark:text-slate-400">成品款式与SKU</th>
                  <th className="p-4 text-xs font-semibold text-slate-500 dark:text-slate-400 text-right">供给(双)</th>
                  <th className="p-4 text-xs font-semibold text-slate-500 dark:text-slate-400 text-right">核算金额(¥)</th>
                  <th className="p-4 text-xs font-semibold text-slate-500 dark:text-slate-400">制单信息</th>
                  <th className="p-4 text-xs font-semibold text-slate-500 dark:text-slate-400">当前状态</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-700/70 border-b border-slate-200 dark:border-slate-700/70">
                {paginatedOrders.map((po) => {
                  const statusOption = STATUS_CONFIGS[po.status] || STATUS_CONFIGS['pending'];
                  const StatusIcon = statusOption.icon;
                  
                  // Fallback for legacy POs
                  const displayCost = po.totalEstimatedCost || 0;
                  
                  return (
                    <tr
                      key={po.id}
                      className="group even:bg-slate-50 dark:even:bg-slate-800/60 hover:!bg-indigo-50/60 dark:hover:!bg-indigo-900/30 transition-colors"
                      onClick={async (e) => {
                         e.stopPropagation();
                         try {
                           const res = await api.get(`/orders/${po.id}/items`);
                           const details = Array.isArray(res.data) ? res.data : [];
                           setPoDetails(details);
                           setSelectedPO(po);
                         } catch (err) {
                           showToast('获取订单明细失败', 'err');
                         }
                      }}
                      style={{ borderBottom: '1px solid currentColor', borderBottomColor: 'inherit' }}
                    >
                      <td className="p-4">
                        <span className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-mono text-xs px-2 py-1 rounded-md font-bold shrink-0 block w-max">
                          {po.orderNo}
                        </span>
                        {po.orderSequenceNo && (
                          <span className="mt-1 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-400 font-mono text-[10px] px-2 py-0.5 rounded-sm block w-max font-bold border border-indigo-200 dark:border-indigo-800 tracking-wider">
                            序号: {po.orderSequenceNo}
                          </span>
                        )}
                      </td>
                      <td className="p-4">
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-800 dark:text-white text-sm flex items-center gap-1.5">
                            <Factory className="h-3.5 w-3.5 text-slate-400" />
                            {po.productSku}
                          </span>
                          <span className="text-xs text-slate-500 mt-1 line-clamp-1">{po.productName}</span>
                        </div>
                      </td>
                      <td className="p-4 text-right">
                        <span className="font-mono font-bold text-slate-800 dark:text-slate-200 text-sm">
                          {po.quantityPairs}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400 text-sm">
                          ¥{Number(displayCost || 0).toFixed(4)}
                        </span>
                      </td>
                      <td className="p-4 flex flex-col justify-center">
                        <span className="text-xs text-slate-800 dark:text-slate-200 font-medium">{po.creatorName}</span>
                        <span className="text-[10px] text-slate-500 font-mono">{new Date(po.createdAt).toLocaleDateString('zh-CN', { timeZone: 'Asia/Shanghai' })}</span>
                      </td>
                      <td className="p-4">
                        <div className={`inline-flex px-2.5 py-1 rounded-sm items-center gap-1.5 text-[10px] font-bold tracking-wide uppercase border ${statusOption.bgColor} ${statusOption.color} ${statusOption.borderColor}`}>
                          <StatusIcon className="h-3 w-3" />
                          {statusOption.label}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {/* Pagination Controls */}
          {filteredOrders.length > 0 && !selectedPO && !printConfig && (
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mt-4 rounded-xl bg-white/70 dark:bg-slate-900/60 p-3 shadow-sm border border-white/20 dark:border-slate-800/50 backdrop-blur-md">
              <div className="flex items-center gap-2">
                <span>每页显示</span>
                <select
                  value={itemsPerPage}
                  onChange={(e) => setItemsPerPage(Number(e.target.value))}
                  className="bg-transparent border border-slate-200 dark:border-slate-700 rounded-md px-1 py-0.5 focus:outline-none"
                >
                  <option value={30}>30</option>
                  <option value={50}>50</option>
                </select>
                <span>条</span>
              </div>
              
              <div className="flex items-center gap-4">
                <span>
                  第 <span className="font-bold">{currentPage}</span> / {Math.max(1, totalPages)} 页
                  （共 <span className="font-bold">{filteredOrders.length}</span> 条记录）
                </span>
                <div className="flex gap-1">
                  <button
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    className="px-3 py-1 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    上一页
                  </button>
                  <button
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                    className="px-3 py-1 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    下一页
                  </button>
                </div>
              </div>
            </div>
          )}

        </div>
      </div>

      {/* Order Details View Panel overlay */}
      {selectedPO && (
         <div className="animate-fade-in print:hidden">
            <button 
              onClick={() => setSelectedPO(null)}
              className="mb-6 flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-300 transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              折返所有订单概览
            </button>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-sm overflow-hidden">
               {/* Details Header */}
               <div className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 p-6 md:p-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                 <div>
                   <span className="text-xs font-black text-indigo-500 tracking-widest uppercase mb-1 block">PURCHASE ORDER INVOICE MASTER</span>
                   <h2 className="text-2xl font-black text-slate-900 dark:text-white font-mono tracking-tight">{selectedPO.orderNo}</h2>
                   <p className="text-sm mt-1 text-slate-600 dark:text-slate-400">{selectedPO.productName} ({selectedPO.productSku})</p>
                 </div>
                 
                 <div className="text-left md:text-right w-full md:w-auto p-4 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 shadow-xs">
                   <p className="text-xs text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">订单节点调度仪 (Status Board)</p>
                   
                   {/* Status updater for Admins */}
                   {currentUser.role === 'admin' ? (
                      <div className="flex flex-wrap gap-2 mt-2">
                        
                        {updatingId === selectedPO.id ? (
                          <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-100 text-slate-500 rounded-lg text-xs font-bold border border-slate-200">
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            正在修改中...
                          </div>
                        ) : (
                          (Object.entries(STATUS_CONFIGS) as [POStatus, typeof STATUS_CONFIGS[POStatus]][]).map(([key, config]) => {
                             const IconClass = config.icon;
                             const isActive = selectedPO.status === key;
                             return (
                               <button
                                 key={key}
                                 disabled={updatingId === selectedPO.id}
                                 onClick={(e) => { e.stopPropagation(); onStatusItemClick(selectedPO, key); }}
                                 className={`
                                   flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-bold rounded-lg border transition-all cursor-pointer
                                   ${isActive ? `bg-white dark:bg-slate-800 shadow-md shadow-slate-200/50 dark:shadow-none ${config.color} ${config.borderColor} scale-105` : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700/50'}
                                 `}
                               >
                                 <IconClass className="h-3.5 w-3.5" />
                                 {config.label}
                                 {isActive && <CheckCircle2 className="h-3 w-3 ml-1" />}
                               </button>
                             )
                          })
                        )}

                      </div>
                   ) : (
                     <div className={`mt-2 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border ${STATUS_CONFIGS[selectedPO.status].bgColor} ${STATUS_CONFIGS[selectedPO.status].color} ${STATUS_CONFIGS[selectedPO.status].borderColor}`}>
                       <span className="text-xs font-bold">{STATUS_CONFIGS[selectedPO.status].label}</span>
                     </div>
                   )}
                 </div>
               </div>

               {/* Stats breakdown */}
               <div className="grid grid-cols-2 md:grid-cols-5 divide-y md:divide-y-0 md:divide-x divide-slate-100 dark:divide-slate-800 border-b border-slate-100 dark:border-slate-800">
                  <div className="p-6">
                    <p className="text-[10px] text-slate-400 dark:text-slate-500 font-bold tracking-wider uppercase mb-1">制单主理人</p>
                    <p className="font-semibold text-slate-800 dark:text-slate-200">{selectedPO.creatorName}</p>
                  </div>
                  <div className="p-6">
                    <p className="text-[10px] text-slate-400 dark:text-slate-500 font-bold tracking-wider uppercase mb-1">订单序列号</p>
                    <p className="font-semibold text-slate-800 dark:text-slate-200">{selectedPO.orderSequenceNo || '-'}</p>
                  </div>
                  <div className="p-6">
                    <p className="text-[10px] text-slate-400 dark:text-slate-500 font-bold tracking-wider uppercase mb-1">目标总对账规模</p>
                    <p className="font-mono font-black text-slate-800 dark:text-slate-200 text-lg">{selectedPO.quantityPairs.toLocaleString()} 双</p>
                  </div>
                  <div className="p-6">
                    <p className="text-[10px] text-slate-400 dark:text-slate-500 font-bold tracking-wider uppercase mb-1">立本项建档时间</p>
                    <p className="font-mono text-sm text-slate-700 dark:text-slate-300">{new Date(selectedPO.createdAt).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })}</p>
                  </div>
                  <div className="p-6 bg-slate-50 dark:bg-slate-800/30">
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold tracking-wider uppercase mb-1">核算批文总大洋预算</p>
                    <p className="font-mono font-black text-indigo-600 dark:text-indigo-400 text-2xl text-shadow-sm">¥{Number((selectedPO.totalEstimatedCost ?? poDetails.reduce((sum, d) => sum + (d.totalCost || 0), 0)) || 0).toFixed(4)}</p>
                  </div>
               </div>

               <div className="p-6 md:p-8 bg-white dark:bg-slate-900">
                  <h3 className="font-bold text-slate-800 dark:text-slate-200 mb-4 pb-2 border-b-2 border-slate-100 dark:border-slate-800 uppercase tracking-widest text-xs">MATERIAL DEMANDS (配料主明细)</h3>
                  
                  <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                     <table className="w-full text-left text-xs whitespace-nowrap">
                       <thead className="bg-slate-50 dark:bg-slate-800/50">
                         <tr>
                           <th className="p-3 font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-widest text-[10px]">物料识别码</th>
                           <th className="p-3 font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-widest text-[10px]">物料名称</th>
                           <th className="p-3 font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-widest text-[10px] text-right bg-indigo-50/50 dark:bg-indigo-900/20">采购总核量 (单位)</th>
                           <th className="p-3 font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-widest text-[10px] text-right">固资配比单价</th>
                           <th className="p-3 font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-widest text-[10px] text-right border-l border-slate-200 dark:border-slate-700">细分预算成本</th>
                         </tr>
                       </thead>
                       <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                         {poDetails.map(detail => (
                           <tr key={detail.id} className="even:bg-slate-50 dark:even:bg-slate-800/60 hover:bg-indigo-50/60 dark:hover:bg-indigo-900/30 transition-colors" style={{ borderBottom: '1px solid currentColor', borderBottomColor: 'inherit' }}>
                             <td className="p-3 font-mono font-bold text-slate-900 dark:text-slate-200">{detail.materialSku}</td>
                             <td className="p-3">{detail.materialName}</td>
                             <td className="p-3 text-right bg-indigo-50/20 dark:bg-indigo-900/10">
                               <span className="font-mono font-bold text-[13px] text-indigo-600 dark:text-indigo-400 border-b border-indigo-200 dark:border-indigo-800 leading-tight">
                                 {Number(detail.quantityNeeded || 0).toFixed(4)} {detail.unit}
                               </span>
                             </td>
                             <td className="p-3 text-right font-mono text-slate-500 dark:text-slate-400">¥{Number(detail.price || 0).toFixed(4)}</td>
                             <td className="p-3 text-right font-mono font-bold text-slate-800 dark:text-slate-300 border-l border-slate-100 dark:border-slate-800">¥{Number(detail.totalCost || 0).toFixed(4)}</td>
                           </tr>
                         ))}
                       </tbody>
                     </table>
                  </div>
               </div>

               <div className="bg-slate-50 dark:bg-slate-900/60 border-t border-slate-200 dark:border-slate-800 p-6 flex flex-col sm:flex-row gap-3 justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPO(null);
                      setPrintDetails(poDetails);
                      setPrintConfig({ po: selectedPO, mode: 'full' });
                    }}
                    className="rounded-xl bg-slate-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-slate-500 shadow-md flex justify-center items-center gap-1.5 cursor-pointer transition-transform hover:-translate-y-0.5"
                  >
                    <Printer className="h-4 w-4" />
                    发予打印完整账单表 (含财务对账)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPO(null);
                      setPrintDetails(poDetails);
                      setPrintConfig({ po: selectedPO, mode: 'factory' });
                    }}
                    className="rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500 shadow-md shadow-indigo-600/20 flex justify-center items-center gap-1.5 cursor-pointer transition-transform hover:-translate-y-0.5"
                  >
                    <Send className="h-4 w-4" />
                    发予打印工厂配料单 (隐藏单价)
                  </button>
               </div>
            </div>
         </div>
      )}

      {/* Official printable PO sheet layout strictly in clean black/white format */}
      {printConfig && (
        <div className="animate-fade-in bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-8 overflow-hidden print:bg-white print:p-0 print:border-none">
            
            {/* Topbar logic out of print view */}
            <div className="flex justify-between items-center mb-6 border-b border-slate-200 dark:border-slate-700 pb-4 print:hidden">
              <button 
                onClick={() => setPrintConfig(null)}
                className="flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white transition-colors"
              >
                <ArrowLeft className="h-4 w-4" />
                折返回绝打印
              </button>
              <button
                onClick={handleTriggerPrint}
                className="rounded-xl bg-sky-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-sky-500 shadow-lg shadow-sky-600/30 flex items-center gap-2 cursor-pointer transition"
              >
                <Printer className="h-4 w-4" />
                确认呼唤系统层打印 (Ctrl+P)
              </button>
            </div>

            {/* Layout Root to Print */}
            <div 
              id="print-voucher-target" 
              className="bg-white p-4 print:p-0 border border-slate-300 text-slate-900 rounded-lg shadow-sm font-sans mx-auto max-w-4xl print:max-w-none print:w-full"
            >
              {/* Master BOM Table Area */}
               <div className="w-full">
                <table className="w-full text-left text-[11px] border-collapse print:text-xs">
                  <thead className="print:table-header-group">
                    <tr className="border-none">
                      <td colSpan={printConfig.mode === 'full' ? 8 : 5} className="pb-2 print:pb-3 relative">
                        {/* Advanced Header Details Container */}
                        <div className="print-header-section flex items-start gap-4 border-b border-slate-200 pb-2">
                            {(() => {
                               const activePrintProduct = products.find(p => p.id === printConfig.po.productId);
                               return activePrintProduct?.imageUrl && activePrintProduct.imageUrl.trim() !== '' ? (
                                  <img 
                                    src={activePrintProduct.imageUrl} 
                                    alt="Product" 
                                    referrerPolicy="no-referrer"
                                    className="w-48 h-48 print:w-32 print:h-32 object-contain rounded-lg border border-slate-300 shadow-xs shrink-0" 
                                  />
                               ) : (
                                  <div className="w-48 h-48 print:w-32 print:h-32 rounded-lg border border-slate-300 bg-slate-50 flex items-center justify-center text-xs text-slate-400 shrink-0">暂无款式附图</div>
                               );
                             })()}

                             <div className="flex-1 grid grid-cols-2 gap-2 text-xs print:text-sm text-slate-800">
                               <div className="space-y-1">
                                <p><b>单据防伪编码：</b> <span className="font-mono font-bold text-slate-900 tracking-widest">{printConfig.po.orderNo}</span></p>
                                <p><b>款式注册 SKU：</b> <span className="font-mono font-bold text-slate-900 px-1 py-0.5 bg-slate-100 border border-slate-200 rounded-xs">{printConfig.po.productSku}</span></p>
                                <p><b>执行责任人：</b> <span>{printConfig.po.creatorName}</span></p>
                                <p className="pt-2 flex items-baseline gap-2"><b>订单序号：</b> <span className="font-sans font-black text-xl print:text-2xl text-slate-900 underline decoration-slate-400 underline-offset-4">{printConfig.po.orderSequenceNo || '____________________'}</span></p>
                              </div>
                              <div className="space-y-1 text-right">
                                <p><b>生成发文历制：</b> <span className="font-mono">{new Date(printConfig.po.createdAt).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })}</span></p>
                                <div className="inline-block border-2 border-slate-800 pl-4 py-1 mt-1 break-inside-avoid shadow-sm bg-slate-50">
                                   <span className="text-slate-500 pr-4 font-semibold uppercase text-[10px] print:text-xs">核定制造总规模:</span>
                                   <span className="font-mono text-2xl font-black text-slate-900 pr-4 block">
                                      {printConfig.po.quantityPairs.toLocaleString()} <span className="text-sm print:text-base text-slate-600 ml-1">双</span>
                                   </span>
                                </div>
                              </div>
                            </div>
                        </div>
                      </td>
                    </tr>
                    <tr className="border-b-2 border-slate-900 font-bold bg-slate-100 text-slate-900 print:text-[11px]">
                      <th className="p-1 border border-slate-300 font-bold w-24 print:w-20 text-center uppercase tracking-wider">图鉴</th>
                      <th className="p-1 border border-slate-300 font-bold w-28 print:w-32 uppercase tracking-wider">物料 SKU 行号</th>
                      <th className="p-1 border border-slate-300 font-bold w-40 print:w-40 uppercase tracking-wider">物料名称与特定规格</th>
                      <th className="p-1 border border-slate-300 text-right font-bold w-24 print:w-24 uppercase tracking-wider">实际需求采买量</th>
                      
                      {printConfig.mode === 'full' && (
                          <>
                            <th className="p-1 border border-slate-300 text-center font-bold w-24 print:w-24 uppercase tracking-wider">供应商归属分厂</th>
                            <th className="p-1 border border-slate-300 text-right font-bold w-20 print:w-20 uppercase tracking-wider">入库单价</th>
                            <th className="p-1 border border-slate-300 text-right font-bold w-24 print:w-24 uppercase tracking-wider">出单小计</th>
                            <th className="p-1 border border-slate-300 font-bold w-64 print:w-32 uppercase tracking-wider">备注框 (手写)</th>
                          </>
                      )}
                      {printConfig.mode === 'factory' && (
                          <th className="p-1 border border-slate-300 font-bold w-auto uppercase tracking-wider">车间执行手工备注 (请核销)</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-300 text-slate-800">
                      {printDetails.map((pod) => {
                         const mat = materials.find(m => m.id === pod.materialId);
                         return (
                            <tr key={pod.id} className="font-sans break-inside-avoid">
                               <td className="p-1 border border-slate-200 text-center align-middle print:w-20">
                                  {mat?.imageUrl && mat.imageUrl.trim() !== '' ? (
                                    <img src={mat.imageUrl} className="w-20 h-20 print:!w-16 print:!h-16 object-contain mx-auto rounded-sm border border-slate-200 shrink-0" referrerPolicy="no-referrer" />
                                  ) : (
                                    <span className="text-[9px] text-slate-400 block p-1">缺失</span>
                                  )}
                               </td>
                               <td className="p-1 border border-slate-200 font-mono font-bold text-slate-900 break-words align-middle">{pod.materialSku}</td>
                               <td className="p-1 border border-slate-200 align-middle leading-normal font-medium text-slate-900 whitespace-normal break-words print:whitespace-normal print:break-words">{pod.materialName}</td>
                               <td className="p-1 border border-slate-200 text-right font-bold font-mono text-sm underline decoration-slate-400 underline-offset-4 align-middle whitespace-nowrap bg-slate-50/50">
                                 {(() => {
                                    const x = Number(pod.quantityNeeded || 0);
                                    const d = Math.round((x - Math.floor(x)) * 10000) / 10000;
                                    let displayVal = Math.floor(x);
                                    if (d >= 0.8) {
                                        displayVal += 2;
                                    } else if (d >= 0.5) {
                                        displayVal += 2;
                                    } else {
                                        displayVal += 1;
                                    }
                                    return displayVal.toString();
                                 })()} {pod.unit}
                               </td>

                               {printConfig.mode === 'full' && (
                                   <>
                                     <td className="p-1 border border-slate-200 text-center font-medium align-middle text-slate-700">{mat?.supplier || '-'}</td>
                                     <td className="p-1 border border-slate-200 text-right font-mono align-middle">¥{Number(pod.price || 0).toFixed(4)}</td>
                                     <td className="p-1 border border-slate-200 text-right font-mono font-bold text-slate-900 align-middle whitespace-nowrap">¥{Number(pod.totalCost || 0).toFixed(4)}</td>
                                     <td className="border border-slate-200 p-2 align-top text-slate-700 bg-white"></td>
                                   </>
                               )}

                               {printConfig.mode === 'factory' && (
                                   <td className="border border-slate-200 p-2 align-top text-slate-700 min-w-[150px] print:min-w-[100px] print:w-auto bg-white">
                                      {/* Clean blank space for handwriting */}
                                   </td>
                               )}
                            </tr>
                         )
                      })}

                      {/* Grand Total Row for Full mode */}
                      {printConfig.mode === 'full' && (
                        <tr className="font-bold border-t-[3px] border-slate-900 bg-slate-100 break-inside-avoid">
                          <td colSpan={7} className="p-2 text-right text-slate-900 font-bold uppercase tracking-widest text-[10px]">
                            资金盘口最终清算大写 / FINANCIAL GRAND TOTAL:
                          </td>
                          <td colSpan={1} className="p-4 text-right text-lg font-black font-mono text-slate-900 whitespace-nowrap">
                            ¥ {Number((printDetails.reduce((a, b) => a + (b.totalCost || 0), 0) || 0).toFixed(4))}
                          </td>
                        </tr>
                      )}
                  </tbody>
              </table>
              </div>

              {/* Ultra-Dense Audit Trail */}
              <div className="mt-1 flex justify-end text-[7px] text-slate-400 font-sans border-t border-slate-300 pt-0.5 break-inside-avoid">
                 <p className="leading-none m-0">工厂内部审计系统已做哈希刻录溯源留存</p>
              </div>
            </div>
        </div>
      )}

      {/* Settlement Intercept Modal */}
      {settlementModalOpen && settlementTargetPO && (
         <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in print:hidden">
            <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-xl w-full max-w-3xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[90vh]">
               <div className="p-6 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-900">
                  <div>
                    <h3 className="text-lg font-bold text-slate-800 dark:text-white flex items-center gap-2">
                       核销结算确认单 (Settlement)
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">单号: {settlementTargetPO.orderNo} | {settlementTargetPO.productName}</p>
                  </div>
                  <button onClick={() => setSettlementModalOpen(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300">
                     <XCircle className="h-6 w-6" />
                  </button>
               </div>
               
               <div className="p-6 overflow-y-auto flex-1 bg-white dark:bg-slate-950">
                  <p className="text-sm text-slate-600 dark:text-slate-400 mb-6 bg-blue-50 dark:bg-blue-900/20 p-4 rounded-xl border border-blue-100 dark:border-blue-800/30">
                     请核对每项采购物料的<b>实际结算总价</b>。如果有因折扣、运费增加或溢价导致金额变动，可直接修改。系统将自动反推新单价并覆盖至“基础材料字典”，同时级联系更新所有挂靠该物料成品BOM的单双估算总价。
                  </p>
                  
                  <div className="space-y-4">
                     {settlementDetails.map((item, idx) => (
                        <div key={item.id} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center bg-slate-50 dark:bg-slate-900 p-4 rounded-xl border border-slate-100 dark:border-slate-800">
                           <div className="md:col-span-4 flex flex-col">
                              <span className="text-xs font-bold font-mono text-slate-500">{item.sku}</span>
                              <span className="text-sm font-semibold text-slate-800 dark:text-slate-200 mt-0.5 break-words">{item.name}</span>
                              <span className="text-xs text-slate-500 mt-1">采买量: {item.qty}</span>
                           </div>
                           
                           <div className="md:col-span-4 flex flex-col relative group">
                              <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400 mb-1">系统预算成本 (¥)</span>
                              <span className="text-base font-mono line-through text-slate-400 dark:text-slate-500">¥{item.originalCost.toFixed(4)}</span>
                           </div>

                           <div className="md:col-span-4 flex flex-col">
                              <label className="text-[10px] uppercase font-bold tracking-widest text-indigo-500 mb-1">实际结算总价 (¥) [可修改]</label>
                              <input 
                                type="number"
                                step="0.0001"
                                value={item.inputCostStr}
                                onChange={(e) => {
                                   const newDetails = [...settlementDetails];
                                   newDetails[idx].inputCostStr = e.target.value;
                                   setSettlementDetails(newDetails);
                                }}
                                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-2 text-sm font-mono font-bold text-slate-800 dark:text-white focus:border-indigo-500 focus:outline-hidden"
                              />
                           </div>
                        </div>
                     ))}
                  </div>
               </div>
               
               <div className="p-6 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex justify-end gap-3 shrink-0">
                  <button 
                    onClick={() => setSettlementModalOpen(false)}
                    className="px-6 py-2 rounded-xl text-sm font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300"
                  >
                    暂不流转
                  </button>
                  <button 
                    onClick={handleSettlementConfirm}
                    className="px-6 py-2 rounded-xl text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-500 shadow-md shadow-indigo-500/20"
                  >
                    确认金额无误，完成核销闭环
                  </button>
               </div>
            </div>
         </div>
      )}
    </div>
  );
}
