import React, { useEffect, useMemo, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, Legend, AreaChart, Area } from 'recharts';
import { Activity, Box, Database, FileText, ShoppingBag, TrendingUp, Users, Filter, Search , Loader2 } from 'lucide-react';
import api from '../api';
import { Material, Product, PurchaseOrder, PurchaseOrderDetail, BOMItem } from '../types';

interface DashboardModuleProps {}

export default function DashboardModule({}: DashboardModuleProps) {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [purchases, setPurchases] = useState<PurchaseOrder[]>([]);
  const [poDetails, setPoDetails] = useState<PurchaseOrderDetail[]>([]);
  const [boms, setBoms] = useState<Map<string, BOMItem[]>>(new Map());
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Initialize selected products for trend chart (default top 3)
  const [selectedProductIds, setSelectedProductIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await api.get('/dashboard/summary');
        const data = res.data;

        setMaterials(data.materials);
        setProducts(data.products);
        setPurchases(data.purchases);
        setPoDetails(data.poDetails);

        const newBomMap = new Map();
        for (const [productId, items] of Object.entries(data.bomsMap)) {
          newBomMap.set(productId, items);
        }
        setBoms(newBomMap);

        if (data.products.length > 0) {
          setSelectedProductIds(new Set(data.products.slice(0, 3).map((p: any) => p.id)));
        }

      } catch (err) {
        console.error("Dashboard fetch error", err);
        setError('报表数据获取异常，请刷新重试');
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, []);


  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-[500px] bg-white/70 dark:bg-slate-900/60 backdrop-blur-md rounded-2xl border border-red-200 dark:border-red-900 shadow-sm p-8 text-center mt-6">
        <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 text-red-500 rounded-full flex items-center justify-center mb-4">
          <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
        </div>
        <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-2">数据加载异常</h3>
        <p className="text-slate-500 dark:text-slate-400 mb-6">{error}</p>
        <button onClick={() => window.location.reload()} className="px-6 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl transition-colors shadow-sm font-medium">
          刷新页面重试
        </button>
      </div>
    );
  }

  const toggleProductSelection = (id: string) => {
    setSelectedProductIds(prev => {
      const newSet = new Set(prev);
      if (newSet.has(id)) newSet.delete(id);
      else newSet.add(id);
      return newSet;
    });
  };

  const selectedProducts = useMemo(() => {
    return products.filter(p => selectedProductIds.has(p.id));
  }, [products, selectedProductIds]);

  // Compute Stats by Shop and Brand
  const productStatsByShop = useMemo(() => {
    const map = new Map<string, number>();
    products.forEach(p => {
      const shop = p.shop || '未指定店铺';
      map.set(shop, (map.get(shop) || 0) + 1);
    });
    return Array.from(map.entries()).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [products]);

  const productStatsByBrand = useMemo(() => {
    const map = new Map<string, number>();
    products.forEach(p => {
      const brand = p.brand || '未指定品牌';
      map.set(brand, (map.get(brand) || 0) + 1);
    });
    return Array.from(map.entries()).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [products]);

  // Generate Monthly Purchase Finance Data
  const monthlyPurchaseData = useMemo(() => {
    const currentMonthIdx = new Date().getMonth();
    const currentYear = new Date().getFullYear();
    const data = [];
    
    for (let i = 5; i >= 0; i--) {
      const date = new Date(currentYear, currentMonthIdx - i, 1);
      const monthLabel = `${date.getFullYear()}年${date.getMonth() + 1}月`;
      const monthIndex = date.getMonth();
      const monthYear = date.getFullYear();
      
      // Filter POs for this month
      const posForMonth = purchases.filter(po => {
        const poDate = new Date(po.createdAt);
        return poDate.getMonth() === monthIndex && poDate.getFullYear() === monthYear;
      });
      
      // Find top material this month and calculate real monthly total
      const matTotals = new Map<string, { amount: number; name: string }>();
      let monthlyTotal = 0;
      posForMonth.forEach(po => {
         const details = poDetails.filter(d => d.orderId === po.id);
         details.forEach(d => {
            monthlyTotal += d.totalCost;
            const existing = matTotals.get(d.materialId) || { amount: 0, name: d.materialName };
            matTotals.set(d.materialId, { amount: existing.amount + d.totalCost, name: d.materialName });
         });
      });
      
      let topMat = null;
      let highestAmt = 0;
      matTotals.forEach((val) => {
         if (val.amount > highestAmt) {
            highestAmt = val.amount;
            topMat = val.name;
         }
      });
      
      let finalTotal = monthlyTotal;
      let finalTopMat = topMat ? `${topMat}` : '';
      let finalTopAmt = highestAmt;
      
      data.push({
         month: monthLabel,
         monthlyTotal: Number((Number(finalTotal) || 0).toFixed(2)),
         topMaterialName: finalTopMat || '无消耗',
         topMaterialAmt: finalTopAmt,
         topMaterialLabel: finalTopMat ? `${finalTopMat} (¥${(Number(finalTopAmt) || 0).toFixed(0)})` : '无消耗',
      });
    }
    return data;
  }, [purchases, poDetails]);

  // Compute Total PO Amount
  const totalPOAmount = Number((Number(poDetails.reduce((sum, pod) => sum + (pod.totalCost || 0), 0)) || 0).toFixed(4));

  // Compute Top 5 Materials by Frequency in PO Details
  const topMaterials = useMemo(() => {
    const counts = new Map<string, { count: number; name: string }>();
    poDetails.forEach(pod => {
      const existing = counts.get(pod.materialId) || { count: 0, name: pod.materialName };
      counts.set(pod.materialId, { count: existing.count + 1, name: pod.materialName });
    });
    
    return Array.from(counts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [poDetails]);

  // Generate historical data based on current cost
  const chartData = useMemo(() => {
    if (selectedProducts.length === 0) return [];
    
    // Calculate current live cost for the selected products
    const liveCosts = selectedProducts.map(p => {
      const bom = boms.get(p.id) || [];
      let perPairCost = bom.reduce((sum, b) => {
        const itemPrice = materials.find(m => m.id === b.materialId)?.price || 0;
        const itemTotal = Number((Number((b.quantityPerPair || 0) * (itemPrice || 0)) || 0).toFixed(4));
        return Number((Number(sum + itemTotal) || 0).toFixed(4));
      }, 0);
      perPairCost = Number((Number(perPairCost + (p.packagingCost || 0) + (p.laborCost || 0) + (p.shippingCost || 0) + (p.miscCost || 0) + (p.settlementDiff || 0)) || 0).toFixed(4));
      if (isNaN(perPairCost)) perPairCost = 0;
      return perPairCost;
    });

    const dateSet = new Set<string>();
    const todayStr = new Date().toLocaleDateString('zh-CN', { timeZone: 'Asia/Shanghai' });
    dateSet.add(todayStr);

    selectedProducts.forEach(p => {
       if (p.createdAt) dateSet.add(new Date(p.createdAt).toLocaleDateString('zh-CN', { timeZone: 'Asia/Shanghai' }));
       if (p.priceHistory && Array.isArray(p.priceHistory)) {
          p.priceHistory.forEach(h => dateSet.add(new Date(h.date).toLocaleDateString('zh-CN', { timeZone: 'Asia/Shanghai' })));
       }
    });

    const sortedDates = Array.from(dateSet).sort((a, b) => new Date(a).getTime() - new Date(b).getTime());

    const data = sortedDates.map(dateStr => {
      const entry: any = { month: dateStr };
      const currentStamp = new Date(dateStr).getTime();

      selectedProducts.forEach((p, index) => {
        if (p.createdAt && currentStamp < new Date(new Date(p.createdAt).toLocaleDateString('zh-CN', { timeZone: 'Asia/Shanghai' })).getTime()) {
           return; // Product didn't exist yet
        }
        if (dateStr === todayStr) {
           entry[p.name] = Number((Number(liveCosts[index]) || 0).toFixed(2));
           return;
        }

        let costToUse = liveCosts[index];
        if (p.priceHistory && Array.isArray(p.priceHistory) && p.priceHistory.length > 0) {
           const past = p.priceHistory.filter(h => new Date(new Date(h.date).toLocaleDateString('zh-CN', { timeZone: 'Asia/Shanghai' })).getTime() <= currentStamp);
           if (past.length > 0) {
             past.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
             costToUse = past[past.length - 1].newCost;
           } else {
             const future = [...p.priceHistory].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
             costToUse = future[0].previousCost;
           }
        }
        entry[p.name] = Number((Number(costToUse) || 0).toFixed(2));
      });
      return entry;
    });
    
    return data;
  }, [selectedProducts, materials, boms]);

  return (
    <div className="space-y-6 fade-in relative">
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

      {/* Header */}
      <div>
        <h2 className="text-xl md:text-2xl font-bold tracking-tight text-slate-800 dark:text-white flex items-center gap-2">
          <Activity className="h-6 w-6 text-indigo-500" />
          数据集观察面板仪 (Data Analytics Dashboard)
        </h2>
        <p className="text-xs md:text-sm text-slate-500 dark:text-slate-400 mt-1">
          基于全量底层配方与结算采购单的数据快照，宏观把控股本风向与涨跌趋势。
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1 */}
        <div className="rounded-2xl border border-slate-200/50 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 p-5 shadow-sm backdrop-blur-md">
          <div className="flex items-center gap-4">
            <div className="rounded-xl bg-sky-50 dark:bg-sky-950/30 p-3">
              <Database className="h-6 w-6 text-sky-600 dark:text-sky-400" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400 tracking-tight">总录入材料数</p>
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white font-mono">{materials.length}</h3>
            </div>
          </div>
        </div>

        {/* Card 2 */}
        <div className="rounded-2xl border border-slate-200/50 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 p-5 shadow-sm backdrop-blur-md">
          <div className="flex items-center gap-4">
            <div className="rounded-xl bg-purple-50 dark:bg-purple-950/30 p-3">
              <Box className="h-6 w-6 text-purple-600 dark:text-purple-400" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400 tracking-tight">总鞋款式数</p>
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white font-mono">{products.length}</h3>
            </div>
          </div>
        </div>

        {/* Card 3 */}
        <div className="rounded-2xl border border-slate-200/50 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 p-5 shadow-sm backdrop-blur-md">
          <div className="flex items-center gap-4">
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/30 p-3">
              <FileText className="h-6 w-6 text-rose-600 dark:text-rose-400" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400 tracking-tight">采购单据总池</p>
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white font-mono">{purchases.length}</h3>
            </div>
          </div>
        </div>

        {/* Card 4 */}
        <div className="rounded-2xl border border-slate-200/50 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 p-5 shadow-sm backdrop-blur-md relative overflow-hidden group">
           <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
              <TrendingUp className="h-20 w-20 text-emerald-500" />
           </div>
          <div className="flex items-center gap-4 relative z-10">
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 p-3">
              <ShoppingBag className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400 tracking-tight">累积生成采购金额</p>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white font-mono tracking-tighter">¥ {totalPOAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</h3>
            </div>
          </div>
        </div>
      </div>

      {/* Dimensional Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Shop Distribution */}
        <div className="rounded-2xl border border-slate-200/50 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 p-5 shadow-sm backdrop-blur-md">
          <h3 className="text-sm font-bold text-slate-800 dark:text-white mb-4">成品分布维度: 所属店铺集</h3>
          <div className="space-y-3">
            {productStatsByShop.map((item, index) => (
               <div key={item.name} className="flex items-center">
                 <div className="w-1/3 truncate text-xs font-semibold text-slate-600 dark:text-slate-400 group relative">
                    <span className="truncate block" title={item.name}>{item.name}</span>
                 </div>
                 <div className="w-2/3 flex items-center gap-3">
                   <div className="flex-1 h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden relative">
                     <div 
                       className="absolute top-0 left-0 h-full rounded-full bg-indigo-500"
                       style={{ width: `${(item.value / Math.max(...productStatsByShop.map(i => i.value))) * 100}%` }}
                     />
                   </div>
                   <span className="text-xs font-bold font-mono text-slate-700 dark:text-slate-300 w-8 text-right">{item.value}</span>
                 </div>
               </div>
            ))}
            {productStatsByShop.length === 0 && <p className="text-xs text-slate-400 text-center py-2">暂无店铺数据</p>}
          </div>
        </div>

        {/* Brand Distribution */}
        <div className="rounded-2xl border border-slate-200/50 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 p-5 shadow-sm backdrop-blur-md">
          <h3 className="text-sm font-bold text-slate-800 dark:text-white mb-4">成品分布维度: 注册商标(品牌)集</h3>
          <div className="space-y-3">
            {productStatsByBrand.map((item, index) => (
               <div key={item.name} className="flex items-center">
                 <div className="w-1/3 truncate text-xs font-semibold text-slate-600 dark:text-slate-400">
                    <span className="truncate block" title={item.name}>{item.name}</span>
                 </div>
                 <div className="w-2/3 flex items-center gap-3">
                   <div className="flex-1 h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden relative">
                     <div 
                       className="absolute top-0 left-0 h-full rounded-full bg-purple-500"
                       style={{ width: `${(item.value / Math.max(...productStatsByBrand.map(i => i.value))) * 100}%` }}
                     />
                   </div>
                   <span className="text-xs font-bold font-mono text-slate-700 dark:text-slate-300 w-8 text-right">{item.value}</span>
                 </div>
               </div>
            ))}
            {productStatsByBrand.length === 0 && <p className="text-xs text-slate-400 text-center py-2">暂无品牌数据</p>}
          </div>
        </div>
      </div>

      {/* Charts & Details section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Chart */}
        <div className="lg:col-span-2 rounded-2xl border border-slate-200/50 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 p-6 shadow-sm backdrop-blur-md">
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
            <h3 className="text-base font-bold text-slate-800 dark:text-white flex items-center gap-2 shrink-0">
               <TrendingUp className="h-5 w-5 text-indigo-500" />
               核心成品款式 - 配方估算趋势波动图 (近半年)
            </h3>
            
            <div className="flex-1 flex justify-end">
              <div className="flex items-stretch h-8 gap-2 relative z-20">
                <div className="flex items-stretch bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden shadow-sm">
                  <input
                    type="text"
                    placeholder="Search SKU / Style Name"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-48 px-3 text-xs bg-transparent border-none focus:ring-0 dark:text-white outline-none"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        const found = products.find(p => p.sku.toLowerCase().includes(searchQuery.toLowerCase()) || p.name.toLowerCase().includes(searchQuery.toLowerCase()));
                        if (found && !selectedProductIds.has(found.id)) {
                           toggleProductSelection(found.id);
                           setSearchQuery('');
                        }
                      }
                    }}
                  />
                  <button
                    onClick={() => {
                       const found = products.find(p => p.sku.toLowerCase().includes(searchQuery.toLowerCase()) || p.name.toLowerCase().includes(searchQuery.toLowerCase()));
                       if (found && !selectedProductIds.has(found.id)) {
                          toggleProductSelection(found.id);
                          setSearchQuery('');
                       }
                    }}
                    className="bg-indigo-500 hover:bg-indigo-600 text-white px-3 h-full text-xs font-semibold flex items-center transition-colors"
                  >
                    <Search className="w-3 h-3 mr-1" /> Search
                  </button>
                </div>
                <div className="flex items-center justify-center px-3 h-full rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700">
                  <span className="text-[10px] font-bold tracking-wider uppercase">已选 ({selectedProductIds.size})</span>
                </div>
                <button
                  onClick={() => setSelectedProductIds(new Set())}
                  className="px-3 h-full text-xs font-bold text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-lg transition-colors"
                >
                  Clear
                </button>
              </div>
            </div>
          </div>
          <div className="h-[300px] min-h-[300px] w-full">
            {chartData.length > 0 ? (
               <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
                 <LineChart data={chartData} margin={{ top: 5, right: 20, bottom: 5, left: -20 }}>
                   <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.2} />
                   <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} dy={10} />
                   <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} dx={-10} tickFormatter={(value) => `¥${Math.round(value)}`} />
                   <RechartsTooltip 
                     contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)', backgroundColor: 'rgba(255, 255, 255, 0.9)', backdropFilter: 'blur(8px)', color: '#0f172a' }}
                     itemStyle={{ fontSize: '13px', fontWeight: 'bold' }}
                   />
                   <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                   {selectedProducts.map((p, index) => {
                     const colors = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4', '#eab308'];
                     const color = colors[index % colors.length];
                     return (
                       <Line 
                         key={p.id} 
                         type="monotone" 
                         dataKey={p.name} 
                         stroke={color} 
                         strokeWidth={3} 
                         dot={{ r: 4, strokeWidth: 2, fill: '#fff' }}
                         activeDot={{ r: 6, strokeWidth: 0 }}
                       />
                     );
                   })}
                 </LineChart>
               </ResponsiveContainer>
            ) : (
               <div className="h-full w-full flex items-center justify-center text-sm text-slate-400">
                 暂无配方历史波动数据
               </div>
            )}
          </div>
        </div>

        {/* Top Materials List */}
        <div className="rounded-2xl border border-slate-200/50 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 p-6 shadow-sm backdrop-blur-md">
          <h3 className="text-base font-bold text-slate-800 dark:text-white mb-6">
             高频采购核心物料 (Top 5)
          </h3>
          {topMaterials.length > 0 ? (
            <div className="space-y-4">
              {topMaterials.map((tm, index) => (
                <div key={tm.name} className="flex items-center gap-3">
                  <div className={`
                    flex items-center justify-center h-8 w-8 rounded-lg text-xs font-bold font-mono
                    ${index === 0 ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-500' : 
                      index === 1 ? 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-400' :
                      index === 2 ? 'bg-orange-100 text-orange-700 dark:bg-orange-950/50 dark:text-orange-500' :
                      'bg-slate-100 text-slate-500 dark:bg-slate-900/50 dark:text-slate-500'
                    }
                  `}>
                    #{index + 1}
                  </div>
                  <div className="flex-1 truncate">
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">{tm.name}</p>
                  </div>
                  <div className="text-sm font-mono font-bold text-indigo-600 dark:text-indigo-400">
                    {tm.count} 次
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="h-[200px] w-full flex items-center justify-center text-sm text-slate-400">
               无历史采购记录
            </div>
          )}
        </div>
      </div>

      {/* Monthly Finance Chart */}
      <div className="w-full rounded-2xl border border-slate-200/50 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 p-6 shadow-sm backdrop-blur-md">
        <h3 className="text-base font-bold text-slate-800 dark:text-white mb-6 flex items-center gap-2">
           <Activity className="h-5 w-5 text-emerald-500" />
           全厂月度真实采购总金额与核心原料追踪 (近半年)
        </h3>
        <div className="h-[350px] min-h-[350px] w-full">
           <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
              <AreaChart data={monthlyPurchaseData} margin={{ top: 10, right: 20, bottom: 0, left: -20 }}>
                <defs>
                  <linearGradient id="colorMonthly" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.8}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.2} />
                <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} dx={-10} tickFormatter={(value) => `¥${Math.round(value/1000)}k`} />
                <RechartsTooltip 
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)', backgroundColor: 'rgba(255, 255, 255, 0.9)', backdropFilter: 'blur(8px)', color: '#0f172a' }}
                  itemStyle={{ fontSize: '13px', fontWeight: 'bold' }}
                  content={({ active, payload, label }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload;
                      return (
                        <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xl">
                          <p className="text-sm font-bold text-slate-800 dark:text-white mb-2">{label} 采购总额</p>
                          <p className="text-lg font-mono font-black text-emerald-600 dark:text-emerald-400 mb-4">¥ {data.monthlyTotal.toLocaleString()}</p>
                          <div className="bg-slate-50 dark:bg-slate-950 p-3 rounded-lg border border-slate-100 dark:border-slate-800">
                             <p className="text-[10px] uppercase font-bold text-slate-500 mb-1 tracking-wider">该月消耗最高之原料</p>
                             <p className="text-sm font-bold text-slate-800 dark:text-slate-200">{data.topMaterialName}</p>
                             <p className="text-xs font-mono text-emerald-600 dark:text-emerald-400 mt-1">占比消耗: ¥ {data.topMaterialAmt.toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Area type="monotone" dataKey="monthlyTotal" stroke="#10b981" strokeWidth={3} fillOpacity={1} fill="url(#colorMonthly)" />
              </AreaChart>
           </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
