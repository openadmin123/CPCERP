/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { Layers, Plus, Trash2, Edit2, Search, Link2, PlusCircle, AlertCircle, ShoppingBag, Upload, History , Loader2 } from 'lucide-react';
import { Product, Material, BOMItem, User } from '../types';
import api from '../api';


import * as XLSX from 'xlsx';

import ConfirmModal from './ConfirmModal';
import ErrorListModal from './ErrorListModal';
import HoverImagePreview from './HoverImagePreview';

interface ProductModuleProps {
  currentUser: User;
}

export default function ProductModule({ currentUser }: ProductModuleProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [products, setProducts] = useState<Product[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [bomsCache, setBomsCache] = useState<Record<string, { materialId: string, quantityPerPair: number }[]>>({});
  const [searchQuery, setSearchQuery] = useState('');
  
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Product Form properties
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [shop, setShop] = useState('');
  const [brand, setBrand] = useState('');
  const [packagingCost, setPackagingCost] = useState('0.00');
  const [laborCost, setLaborCost] = useState('0.00');
  const [shippingCost, setShippingCost] = useState('0.00');
  const [miscCost, setMiscCost] = useState('0.00');
  const [imageUrl, setImageUrl] = useState('');
  
  // BOM mapping list inside modal form
  const [bomItems, setBomItems] = useState<{ materialId: string; quantityPerPair: number }[]>([]);
  const [activeSearchIdx, setActiveSearchIdx] = useState<number | null>(null);
  const [searchQueryBOM, setSearchQueryBOM] = useState('');
  
  const [initialFormState, setInitialFormState] = useState<string>('');

  const [message, setMessage] = useState({ text: '', type: '' });

  // Modals for confirm
  const [confirmUnsavedModalOpen, setConfirmUnsavedModalOpen] = useState(false);
  const [confirmDeleteModalOpen, setConfirmDeleteModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{id: string, name: string} | null>(null);

  const [priceHistoryModalOpen, setPriceHistoryModalOpen] = useState(false);
  const [activeHistoryProduct, setActiveHistoryProduct] = useState<Product | null>(null);

  const [historyPage, setHistoryPage] = useState(1);

  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [showImportErrorsModal, setShowImportErrorsModal] = useState(false);

  useEffect(() => {
    loadData();
    const handleUpdate = () => loadData();
    window.addEventListener('product-data-updated', handleUpdate);
    return () => window.removeEventListener('product-data-updated', handleUpdate);
  }, []);

  const loadData = async () => {
    try {
      const [prodRes, matRes] = await Promise.all([
        api.get('/products'),
        api.get('/materials')
      ]);
      const prods = Array.isArray(prodRes.data) ? prodRes.data : [];
      setProducts(prods);
      setMaterials(Array.isArray(matRes.data) ? matRes.data : []);
      
      const newBomsCache: Record<string, { materialId: string, quantityPerPair: number }[]> = {};
      const bomPromises = prods.map(p => api.get(`/products/${p.id}/boms`).then(res => {
         const data = Array.isArray(res.data) ? res.data : [];
         newBomsCache[p.id] = data.map((b: any) => ({
             materialId: String(b.material_id),
             quantityPerPair: Number(b.quantity)
         }));
      }).catch(err => {
         console.error('Failed to load boms for product', p.id, err);
         newBomsCache[p.id] = [];
      }));
      await Promise.all(bomPromises);
      setBomsCache(newBomsCache);
    } catch(err) {
      console.error(err);
      showToast('从服务器加载数据失败', 'err');
      setProducts([]);
    } finally {
      setIsLoading(false);
    }
  };

  const showToast = (text: string, type: 'success' | 'err') => {
    setMessage({ text, type });
    setTimeout(() => setMessage({ text: '', type: '' }), 4500);
  };

  const { indicatorA, indicatorB } = useMemo(() => {
    const materialsTotal = bomItems.reduce((acc, current) => {
      const matchedMat = materials.find((m) => m.id === current.materialId);
      const qty = Number(current.quantityPerPair) || 0;
      const price = Number(matchedMat?.price) || 0;
      return Number((acc + qty * price).toFixed(4));
    }, 0);
    
    const addedCosts = (Number(packagingCost) || 0) + (Number(laborCost) || 0) + (Number(shippingCost) || 0) + (Number(miscCost) || 0);
    const finalCost = Number((materialsTotal + addedCosts).toFixed(4));
    
    const editingProduct = products.find(p => p.id === editingId);
    const purchaseCost = editingProduct?.latestPurchasePrice ?? finalCost;

    return {
      indicatorA: isNaN(finalCost) ? '0.0000' : finalCost.toFixed(4),
      indicatorB: isNaN(purchaseCost) ? '0.0000' : purchaseCost.toFixed(4)
    };
  }, [bomItems, materials, packagingCost, laborCost, shippingCost, miscCost, editingId, products]);

  const openAddModal = () => {
    if (materials.length === 0) {
      showToast('⚠️ 无法设计产品BOM：请先前往“材料管理”录入基础原材料档案！', 'err');
      return;
    }
    const newSku = `SHOE-NEW-${Date.now().toString().slice(-4)}`;
    const newBomItems = [{ materialId: '', quantityPerPair: 1.0 }];
    
    setEditingId(null);
    setSku(newSku);
    setName('');
    setShop('默认销售店铺');
    setBrand('自营品牌');
    setPackagingCost('0.00');
    setLaborCost('0.00');
    setShippingCost('0.00');
    setMiscCost('0.00');
    setImageUrl('');
    // Preset pre-bind with empty material to force user to search
    setBomItems(newBomItems);
    
    setInitialFormState(JSON.stringify({
      sku: newSku, name: '', shop: '默认销售店铺', brand: '自营品牌',
      packagingCost: '0.00', laborCost: '0.00', shippingCost: '0.00', miscCost: '0.00',
      imageUrl: '', bomItems: newBomItems
    }));
    
    setActiveSearchIdx(null);
    setSearchQueryBOM('');
    setShowFormModal(true);
  };

  const openEditModal = (p: Product) => {
    setEditingId(p.id);
    setSku(p.sku);
    setName(p.name);
    setShop(p.shop);
    setBrand(p.brand);
    setPackagingCost((p.packagingCost || 0).toFixed(2));
    setLaborCost((p.laborCost || 0).toFixed(2));
    setShippingCost((p.shippingCost || 0).toFixed(2));
    setMiscCost((p.miscCost || 0).toFixed(2));
    setImageUrl(p.imageUrl);
    setActiveSearchIdx(null);
    setSearchQueryBOM('');
    
    // Read its existing BOM bindings from local cache
    const existingBom = bomsCache[p.id] || [];
    const mapped = existingBom.map(b => ({
      materialId: b.materialId,
      quantityPerPair: b.quantityPerPair
    }));
    const newBomItems = mapped.length > 0 ? mapped : [{ materialId: materials[0]?.id || '', quantityPerPair: 1.0 }];
    setBomItems(newBomItems);
    
    setInitialFormState(JSON.stringify({
      sku: p.sku, name: p.name, shop: p.shop, brand: p.brand,
      packagingCost: (p.packagingCost || 0).toFixed(2),
      laborCost: (p.laborCost || 0).toFixed(2),
      shippingCost: (p.shippingCost || 0).toFixed(2),
      miscCost: (p.miscCost || 0).toFixed(2),
      imageUrl: p.imageUrl,
      bomItems: newBomItems
    }));
    
    setShowFormModal(true);
  };

  const handleAddBOMRow = () => {
    setBomItems([...bomItems, { materialId: '', quantityPerPair: 1.0 }]);
  };

  const handleRemoveBOMRow = (index: number) => {
    const updated = [...bomItems];
    updated.splice(index, 1);
    setBomItems(updated);
  };

  const handleBOMChange = (index: number, field: 'materialId' | 'quantityPerPair', value: any) => {
    const updated = [...bomItems];
    if (field === 'materialId') {
      updated[index].materialId = value;
    } else {
      updated[index].quantityPerPair = Number(value);
    }
    setBomItems(updated);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !shop || !brand) {
      showToast('请将鞋靴成品的名称、店铺、品牌填写完整', 'err');
      return;
    }

    // Filter out invalid BOM items, validate
    const validBoms = bomItems.filter(b => b.materialId && b.quantityPerPair > 0);
    if (validBoms.length === 0) {
      showToast('⚠️ 错误：产品BOM中必须绑定至少一款有效的鞋材主耗料，且耗料数值须大于0。', 'err');
      return;
    }

    // Check mapping duplicate materials
    const uniqueIds = new Set(validBoms.map(b => b.materialId));
    if (uniqueIds.size !== validBoms.length) {
      showToast('⚠️ 错误：BOM中存在重复绑定的同款物料，请合并合并同类项！', 'err');
      return;
    }

    try {
      let parsedPackaging = parseFloat(packagingCost) || 0;
      if (parsedPackaging < 0) parsedPackaging = 0;
      
      let parsedLabor = parseFloat(laborCost) || 0;
      if (parsedLabor < 0) parsedLabor = 0;

      let parsedShipping = parseFloat(shippingCost) || 0;
      if (parsedShipping < 0) parsedShipping = 0;

      let parsedMisc = parseFloat(miscCost) || 0;
      if (parsedMisc < 0) parsedMisc = 0;

      if (editingId) {
        // Edit product
        const editingP = products.find(p => p.id === editingId);
        await api.put(`/products/${editingId}`, {
          sku,
          name,
          shop,
          brand,
          imageUrl,
          packagingCost: parsedPackaging,
          laborCost: parsedLabor,
          shippingCost: parsedShipping,
          miscCost: parsedMisc,
          settlementDiff: editingP ? editingP.settlementDiff : 0
        });
        await api.put(`/products/${editingId}/boms`, { boms: validBoms });
        await api.post('/logs', {
          username: currentUser.username, 
          role: currentUser.role, 
          action: '更新产品工艺(BOM)', 
          details: `精修产品 ${sku} 工艺，重组其BOM清单（共${validBoms.length}款用料）`
        }).catch(err => console.error(err));
        showToast(`产品：${name} 及BOM清单更新完毕！`, 'success');
      } else {
        // Create product
        const createRes = await api.post('/products', {
          sku,
          name,
          shop,
          brand,
          imageUrl,
          packagingCost: parsedPackaging,
          laborCost: parsedLabor,
          shippingCost: parsedShipping,
          miscCost: parsedMisc,
          boms: validBoms
        });
        await api.post('/logs', {
          username: currentUser.username, 
          role: currentUser.role, 
          action: '研发新鞋工艺(BOM)', 
          details: `研发新鞋上架：${sku}，成功绑定BOM公式（用料：${validBoms.length} 种）`
        }).catch(err => console.error(err));
        showToast(`产品：${name} 及BOM公式录入上线成功！`, 'success');
      }
      setShowFormModal(false);
      await loadData();
    } catch (err: any) {
      showToast(err.response?.data?.error || err.message || '操作失败', 'err');
    } finally { setIsLoading(false); }
  };

  const handleDeleteProduct = (id: string, prodName: string) => {
    setDeleteTarget({ id, name: prodName });
    setConfirmDeleteModalOpen(true);
  };

  const executeDeleteProduct = async () => {
    if (!deleteTarget) return;
    const { id, name: prodName } = deleteTarget;
    try {
      await api.delete(`/products/${id}`);
      await loadData();
      
      await api.post('/logs', {
        username: currentUser.username, 
        role: currentUser.role, 
        action: '产品下架销毁', 
        details: `产品：'${prodName}' 的档案与工艺配方清单已软移除。`
      }).catch(err => console.error(err));
      showToast('产品资料及其对应的BOM关系已经注销！', 'success');

      setConfirmDeleteModalOpen(false);
      setDeleteTarget(null);
    } catch (err: any) {
      showToast(err.response?.data?.error || err.message, 'err');
    }
  };

  const downloadBOMTemplate = () => {
    const ws_data = [
      ["主SKU", "材料SKU", "单双耗料量"],
      ["SHOE-MOC-01", "MAT-LEATHER-01", "0.125"]
    ];
    const ws = XLSX.utils.aoa_to_sheet(ws_data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "BOM Template");
    XLSX.writeFile(wb, "bom_import_template.xlsx");
  };

  const downloadProductTemplate = () => {
    const ws_data = [
      ["产品主SKU", "成品鞋靴名称", "归属线上销售店铺", "商标品牌/注册商标", "鞋款商品参考效果图_URL"],
      ["SHOE-NEW-01", "新款时尚跑鞋", "品牌自营店", "我的品牌", "https://images.unsplash.com/photo-1542291026-7eec264c27ff"]
    ];
    const ws = XLSX.utils.aoa_to_sheet(ws_data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Product Template");
    XLSX.writeFile(wb, "product_import_template.xlsx");
  };

  const handleProductBasicImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const buffer = event.target?.result as ArrayBuffer;
        if (!buffer) return;
        
        const workbook = XLSX.read(buffer, { type: 'array' });
        const worksheet = workbook.Sheets[workbook.SheetNames[0]];
        const jsonArr = XLSX.utils.sheet_to_json<any[]>(worksheet, { header: 1, defval: '' });
        const rows = jsonArr.filter(row => row.some(cell => String(cell).trim() !== ''));
        
        let errors: string[] = [];
        const validRows: Omit<Product, 'id' | 'createdAt' | 'isArchived'>[] = [];
        const allProds = products;
        const skuSet = new Set(allProds.map(p => p.sku.toLowerCase()));
        
        for (let i = 1; i < rows.length; i++) {
          const row = rows[i].map(c => String(c).trim());
          const c_sku = row[0] || '';
          const c_name = row[1] || '';
          const c_shop = row[2] || '';
          const c_brand = row[3] || '';
          const c_url = row[4] || '';
          
          if (!c_sku || !c_url) {
              errors.push(`第 ${i + 1} 行：产品主SKU、鞋款商品参考效果图_URL 必须填写。`);
              continue;
          }
          if (skuSet.has(c_sku.toLowerCase())) {
              errors.push(`第 ${i + 1} 行：SKU '${c_sku}' 已存在于系统中或表格内重复。`);
              continue;
          }
          skuSet.add(c_sku.toLowerCase());
          validRows.push({
              sku: c_sku,
              name: c_name,
              shop: c_shop,
              brand: c_brand,
              imageUrl: c_url
          });
        }
        
        if (errors.length > 0) {
            setImportErrors(errors);
            setShowImportErrorsModal(true);
        } else if (validRows.length > 0) {
            (async () => {
             const resArray = [];
             for (const row of validRows) {
               resArray.push(await api.post('/products', row));
             }
               await api.post('/logs', {
                  username: currentUser.username, 
                  role: currentUser.role, 
                  action: '批量导入产品底档', 
                   details: `通过严校验导入了 ${resArray.length} 款产品基础信息。`
               }).catch(err => console.error(err));
               showToast(`成功导入 ${resArray.length} 条产品数据！`, 'success');
               await loadData();
            })().catch((err: any) => {
               setImportErrors([err.response?.data?.error || err.message || "批量导入部分失败"]);
               setShowImportErrorsModal(true);
            });
        } else {
            showToast('未导入任何数据，格式错误或为空', 'err');
        }
      } catch (err) {
        showToast('解析文件时发生错误', 'err');
      } finally {
        e.target.value = '';
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleGlobalBOMImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const buffer = event.target?.result as ArrayBuffer;
        if (!buffer) return;
        
        const workbook = XLSX.read(buffer, { type: 'array' });
        const worksheet = workbook.Sheets[workbook.SheetNames[0]];
        const jsonArr = XLSX.utils.sheet_to_json<any[]>(worksheet, { header: 1, defval: '' });
        const rows = jsonArr.filter(row => row.some(cell => String(cell).trim() !== ''));
        
        let successCount = 0;
        
        const allProds = products;
        const allMats = materials;
        const importMap = new Map<string, {materialId: string, quantityPerPair: number}[]>();
        
        for (let i = 1; i < rows.length; i++) {
          const row = rows[i].map(c => String(c).trim());
          if (row.length < 3) continue;
          const [pSku, mSku, qtyStr] = row;
          const qty = parseFloat(qtyStr);
          
          const prod = allProds.find(p => p.sku === pSku);
          const mat = allMats.find(m => m.sku === mSku);
          
          if (prod && mat && !isNaN(qty) && qty > 0) {
              if(!importMap.has(prod.id)) importMap.set(prod.id, []);
              importMap.get(prod.id)?.push({ materialId: mat.id, quantityPerPair: qty });
          }
        }
        
        const updates: { productId: string; boms: { materialId: string; quantityPerPair: number }[] }[] = [];
        importMap.forEach((newBoms, prodId) => {
          updates.push({ productId: prodId, boms: newBoms });
        });
        
        if (updates.length > 0) {
            (async () => {
              const resArray = [];
              for (const upd of updates) {
                resArray.push(await api.put(`/products/${upd.productId}/boms`, { boms: upd.boms }));
              }
              await api.post('/logs', {
                username: currentUser.username, 
                role: currentUser.role, 
                action: '批量导入BOM配方', 
                details: `成功重置了 ${updates.length} 个产品的BOM结构。`
              }).catch(err => console.error(err));
              showToast(`成功为 ${updates.length} 个产品完成批量BOM更新！`, 'success');
              await loadData();
            })().catch((err: any) => {
              showToast(err.response?.data?.error || err.message, 'err');
            });
        } else {
          showToast('未找到有效匹配的主SKU和材料SKU组合！请检查模板填写。', 'err');
        }
      } catch (err) {
        showToast('解析文件时发生致命错误。', 'err');
      } finally {
        e.target.value = '';
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleLocalBOMImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const buffer = event.target?.result as ArrayBuffer;
        if (!buffer) return;

        const workbook = XLSX.read(buffer, { type: 'array' });
        const worksheet = workbook.Sheets[workbook.SheetNames[0]];
        const jsonArr = XLSX.utils.sheet_to_json<any[]>(worksheet, { header: 1, defval: '' });
        const rows = jsonArr.filter(row => row.some(cell => String(cell).trim() !== ''));
        
        const newBoms = [...bomItems];
        let importedCount = 0;
        
        for (let i = 1; i < rows.length; i++) {
           const row = rows[i].map(c => String(c).trim());
           if (row.length < 3) continue;
           const [_, mSku, qtyStr] = row;
           const qty = parseFloat(qtyStr);
           
           const mat = materials.find(m => m.sku === mSku);
           if (mat && !isNaN(qty) && qty > 0) {
               const existing = newBoms.find(b => b.materialId === mat.id);
               if(existing) {
                   existing.quantityPerPair = qty;
               } else {
                   newBoms.push({ materialId: mat.id, quantityPerPair: qty });
               }
               importedCount++;
           }
        }
        
         const finalBoms = newBoms;
        
        if (importedCount > 0) {
           setBomItems(finalBoms);
           showToast(`本地快速配方提取成功！涉及 ${importedCount} 行原配方。`, 'success');
        } else {
           showToast('配方内材料SKU无法匹配，请核对是否与材料库字典一致！', 'err');
        }
      } catch (err) {
        showToast('解析文件时发生致命错误。', 'err');
      } finally {
        e.target.value = '';
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleCloseForm = () => {
    const currentState = JSON.stringify({
      sku, name, shop, brand, packagingCost, laborCost, shippingCost, miscCost, imageUrl,
      bomItems
    });
    
    if (currentState !== initialFormState) {
      setConfirmUnsavedModalOpen(true);
    } else {
      setShowFormModal(false);
    }
  };

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(30);

  const filteredProducts = products.filter(p =>
    p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.brand.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.shop.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalPages = Math.ceil(filteredProducts.length / itemsPerPage);
  const paginatedProducts = filteredProducts.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, itemsPerPage]);

  useEffect(() => {
    if (filteredProducts.length > 0 && paginatedProducts.length === 0 && currentPage > 1) {
      setCurrentPage(prev => prev - 1);
    }
  }, [filteredProducts.length, paginatedProducts.length, currentPage]);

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

      {/* Toast Alert */}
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

      {/* Intro section */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-xl md:text-2xl font-bold tracking-tight text-slate-800 dark:text-white flex items-center gap-2">
            <Layers className="h-6 w-6 text-indigo-500" />
            成品款式与工艺BOM管理 (Products & BOM)
          </h2>
          <p className="text-xs md:text-sm text-slate-500 dark:text-slate-400">
            绑定鞋款主SKU与关联辅料配方。支持可视化设计产品BOM双单耗量（保留精密的小数点后4位）。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <button
              onClick={downloadProductTemplate}
              className="text-xs text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 underline whitespace-nowrap cursor-pointer"
            >
              下载产品模板
            </button>
            <label className="flex items-center gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 px-3 py-2 text-xs md:text-sm font-semibold text-slate-700 dark:text-slate-300 transition-all cursor-pointer">
              <PlusCircle className="h-4 w-4" />
              批量导入底档
              <input type="file" accept=".xlsx, .xls" className="hidden" onChange={handleProductBasicImport} />
            </label>
          </div>

          <div className="h-4 w-px bg-slate-300 dark:bg-slate-700 hidden sm:block"></div>

          <button
            onClick={downloadBOMTemplate}
            className="text-xs text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 underline whitespace-nowrap cursor-pointer"
          >
            下载配方模板
          </button>
          
          <label className="flex items-center gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 px-3 py-2 text-xs md:text-sm font-semibold text-slate-700 dark:text-slate-300 transition-all cursor-pointer">
            <Layers className="h-4 w-4" />
            批量导入配方
            <input type="file" accept=".xlsx, .xls" className="hidden" onChange={handleGlobalBOMImport} />
          </label>

          <button
            id="btn-add-product"
            onClick={openAddModal}
            className="flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2.5 text-xs md:text-sm font-semibold text-white shadow-md shadow-indigo-600/10 transition-all cursor-pointer font-sans"
          >
            <Plus className="h-4 w-4" />
            上新成品鞋款
          </button>
        </div>
      </div>

      {/* Search Input Bar */}
      <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div className="relative w-full sm:max-w-xs">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
            <Search className="h-4 w-4" />
          </span>
          <input
            id="prod-search"
            type="text"
            placeholder="搜索主SKU、品名、品牌、归属店铺..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-900/50 py-2.5 pl-9 pr-4 text-xs md:text-sm text-slate-800 dark:text-white placeholder:text-slate-400 focus:border-indigo-500 focus:outline-hidden"
          />
        </div>

        <div className="text-xs text-slate-400 bg-slate-100/50 dark:bg-slate-900/80 rounded-lg px-3 py-1.5 flex items-center gap-2 border border-slate-100 dark:border-slate-800">
          <span>共上架成品：<b>{products.length}</b> 款</span>
        </div>
      </div>

      {/* Products list with BOM panel rendering */}
      {filteredProducts.length === 0 ? (
        <div className="text-center py-12 rounded-2xl bg-white/30 dark:bg-slate-900/20 border border-slate-100 dark:border-slate-800/50 backdrop-blur-md">
          <AlertCircle className="mx-auto h-12 w-12 text-slate-300 dark:text-slate-600" />
          <h3 className="mt-4 text-sm font-semibold text-slate-900 dark:text-white">暂未检索到成品</h3>
          <p className="mt-1 text-xs text-slate-400">请清空查询词，或点击上方“上新成品绑定BOM”添加精密鞋类组合物料配方吧。</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl bg-white/70 dark:bg-slate-900/60 border border-white/20 dark:border-slate-800/50 backdrop-blur-md shadow-sm">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 bg-slate-100/80 dark:bg-slate-800/80 backdrop-blur-lg border-b border-slate-200/50 dark:border-slate-700/50 z-10">
              <tr>
                <th className="p-4 text-sm font-semibold text-slate-500 dark:text-slate-400">款式缩略图</th>
                <th className="p-4 text-sm font-semibold text-slate-500 dark:text-slate-400">产品主SKU</th>
                <th className="p-4 text-sm font-semibold text-slate-500 dark:text-slate-400">成品名称</th>
                <th className="p-4 text-sm font-semibold text-slate-500 dark:text-slate-400">归属品牌</th>
                <th className="p-4 text-sm font-semibold text-slate-500 dark:text-slate-400">销售渠道</th>
                <th className="p-4 text-sm font-semibold text-slate-500 dark:text-slate-400">录入时间</th>
                <th className="p-4 text-sm font-semibold text-slate-500 dark:text-slate-400 text-right">指标A/B(¥)</th>
                <th className="p-4 text-sm font-semibold text-slate-500 dark:text-slate-400 text-center">操作与工艺</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700/70 border-b border-slate-200 dark:border-slate-700/70">
              {paginatedProducts.map((p) => {
                const myBOM = bomsCache[p.id] || [];
                // Calculate a raw manufacturing cost per pair based on BOM Items and custom cost
                let perPairCost = myBOM.reduce((sum, b) => {
                  const itemPrice = materials.find(m => m.id === b.materialId)?.price || 0;
                  const itemTotal = Number(((b.quantityPerPair || 0) * (itemPrice || 0)).toFixed(4));
                  return Number((sum + itemTotal).toFixed(4));
                }, 0);
                
                let indicatorA = Number((perPairCost + (p.packagingCost || 0) + (p.laborCost || 0) + (p.shippingCost || 0) + (p.miscCost || 0)).toFixed(4));
                let indicatorB = p.latestPurchasePrice != null ? Number(p.latestPurchasePrice.toFixed(4)) : indicatorA;
                
                // Catch any lingering NaN
                if (isNaN(indicatorA)) indicatorA = 0;
                if (isNaN(indicatorB)) indicatorB = 0;

                return (
                  <tr
                    id={`product-row-${p.id}`}
                    key={p.id}
                    className="group even:bg-slate-50 dark:even:bg-slate-800/60 hover:!bg-indigo-50/60 dark:hover:!bg-indigo-900/30 transition-colors duration-150"
                    style={{ borderBottom: '1px solid currentColor', borderBottomColor: 'inherit' }}
                  >
                    <td className="p-4">
                      <div className="relative group/img h-10 w-10 flex shrink-0 border border-slate-200/50 dark:border-slate-700/50 bg-slate-100 dark:bg-slate-900 cursor-pointer rounded-lg">
                        {p.imageUrl && p.imageUrl.trim() !== '' ? (
                          <>
                            <img src={p.imageUrl} alt={p.name} referrerPolicy="no-referrer" className="w-full h-full object-cover rounded-lg group-hover/img:scale-110 transition-transform" />
                            <HoverImagePreview imageUrl={p.imageUrl} />
                          </>
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[8px] text-slate-400 rounded-lg group-hover/img:scale-110 transition-transform">无图</div>
                        )}
                      </div>
                    </td>
                    <td className="p-4">
                      <span className="bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-100/30 text-indigo-700 dark:text-indigo-400 font-mono text-xs font-bold px-2 py-0.5 rounded-md uppercase tracking-wider">
                        {p.sku}
                      </span>
                    </td>
                    <td className="p-4 text-base font-bold text-slate-800 dark:text-slate-200">
                      {p.name}
                    </td>
                    <td className="p-4 text-base text-slate-600 dark:text-slate-400">
                      <span className="bg-sky-50 dark:bg-sky-950/30 text-sky-600 dark:text-sky-400 text-[10px] px-2 py-0.5 rounded-md">
                        {p.brand || '无品牌'}
                      </span>
                    </td>
                    <td className="p-4 text-base text-slate-600 dark:text-slate-400">
                      {p.shop || '未指定'}
                    </td>
                    <td className="p-4 text-sm font-mono text-slate-500 dark:text-slate-500">
                      {p.createdAt ? new Date(p.createdAt).toLocaleDateString('zh-CN', { timeZone: 'Asia/Shanghai' }) : '-'}
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex flex-col gap-1.5 items-end justify-center">
                        <div className="flex items-center gap-2 bg-gray-50 dark:bg-slate-800/60 text-gray-500 dark:text-slate-400 px-2.5 py-1 rounded-md border border-gray-100 dark:border-slate-700 text-sm" title="原始价格 (仅受材料变动影响)">
                           <span className="text-[10px] font-sans tracking-wider">原始价</span>
                           <span className="font-mono font-bold">¥ {Math.ceil(Number(indicatorA || 0))}</span>
                        </div>
                        <div className="flex items-center gap-2 bg-indigo-50 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 px-2.5 py-1 rounded-md border border-indigo-100 dark:border-indigo-800/60 text-sm font-semibold" title="最新采购价 (结算差额外核)">
                           <span className="text-[10px] font-sans tracking-wider">采购价</span>
                           <span className="font-mono font-bold">¥ {Math.ceil(Number(indicatorB || 0))}</span>
                        </div>
                        <p className="text-xs text-gray-400 dark:text-slate-500">({myBOM.length}项配方)</p>
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="flex gap-2 justify-center">
                        <button
                          onClick={() => {
                             setActiveHistoryProduct(p);
                             setHistoryPage(1);
                             setPriceHistoryModalOpen(true);
                          }}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-orange-600 hover:bg-orange-50 dark:hover:bg-slate-800/50 transition cursor-pointer text-xs font-semibold flex items-center gap-1"
                          title="差价追溯与涨跌日志"
                        >
                          <History className="h-3 w-3" /> 追溯
                        </button>
                        <button
                          onClick={() => openEditModal(p)}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-indigo-600 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition cursor-pointer text-xs font-semibold flex items-center gap-1"
                          title="编辑工艺"
                        >
                          <Edit2 className="h-3 w-3" />
                          工艺
                        </button>
                        <button
                          onClick={() => handleDeleteProduct(p.id, p.name)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/30 transition cursor-pointer"
                          title="退市销毁"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination Controls */}
      {filteredProducts.length > 0 && (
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
              （共 <span className="font-bold">{filteredProducts.length}</span> 条记录）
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

      {/* Form Modal: Add/Edit Product */}
      {showFormModal && (
        <div id="product-form-modal" className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm overflow-y-auto">
          <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 p-6 shadow-xl border border-slate-100 dark:border-slate-800 my-8">
            <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-3 mb-4">
              <h3 className="text-base font-bold text-slate-800 dark:text-white flex items-center gap-2">
                <ShoppingBag className="h-5 w-5 text-indigo-500" />
                {editingId ? '编辑成品与BOM结构工艺' : '上线鞋款新品 & 绑定精密BOM'}
              </h3>
              <button onClick={handleCloseForm} className="text-slate-400 hover:text-slate-600 text-lg cursor-pointer">×</button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-300">
                    产品主SKU (成品唯一条码)
                  </label>
                  <input
                    type="text"
                    disabled={!!editingId}
                    value={sku}
                    onChange={(e) => setSku(e.target.value.toUpperCase())}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 p-2 text-sm bg-white dark:bg-slate-950 text-slate-800 dark:text-white disabled:bg-slate-100 dark:disabled:bg-slate-950/60 font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-300">
                    成品鞋靴名称 (说明型号)
                  </label>
                  <input
                    type="text"
                    placeholder="如：极简系列运动板鞋"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 p-2 text-sm bg-white dark:bg-slate-950 text-slate-800 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-300">
                    归属线上销售店铺
                  </label>
                  <input
                    type="text"
                    placeholder="天猫一号旗舰店"
                    value={shop}
                    onChange={(e) => setShop(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 p-2 text-sm bg-white dark:bg-slate-950 text-slate-800 dark:text-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-300">
                    商标品牌/注册商标 (Brand)
                  </label>
                  <input
                    type="text"
                    placeholder="耐克 / 步履不停"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 p-2 text-sm bg-white dark:bg-slate-950 text-slate-800 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-300">
                    包装费 (¥)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    value={packagingCost}
                    onChange={(e) => setPackagingCost(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 p-2 text-sm bg-white dark:bg-slate-950 text-slate-800 dark:text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-300">
                    人工费 (¥)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    value={laborCost}
                    onChange={(e) => setLaborCost(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 p-2 text-sm bg-white dark:bg-slate-950 text-slate-800 dark:text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-300">
                    运费 (¥)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    value={shippingCost}
                    onChange={(e) => setShippingCost(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 p-2 text-sm bg-white dark:bg-slate-950 text-slate-800 dark:text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-300">
                    杂费 (¥)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    value={miscCost}
                    onChange={(e) => setMiscCost(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 p-2 text-sm bg-white dark:bg-slate-950 text-slate-800 dark:text-white"
                  />
                </div>
              </div>

              {/* Product Prest image URLs */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-300">
                  鞋款商品参考效果图 (支持直接填入 URL 网址)
                </label>
                <input
                  type="url"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://...图片源地址"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 p-2 text-xs bg-white dark:bg-slate-950 text-slate-800 dark:text-white font-mono focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              {/* DYNAMIC BOM FORM DESIGN */}
              <div className="border-t border-slate-100 dark:border-slate-800 pt-4 mt-2">
                <div className="flex justify-between items-center mb-3">
                  <span className="text-sm font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                    <Layers className="h-4 w-4 text-indigo-500" />
                    设定物料配方清单 (Multi BOM Links)
                  </span>
                  <div className="flex gap-2">
                    <label className="flex items-center gap-1.5 text-xs bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 px-2.5 py-1.5 rounded-lg cursor-pointer transition-colors">
                      <Upload className="h-3.5 w-3.5" />
                      快速导入CSV配方
                      <input type="file" accept=".xlsx, .xls" className="hidden" onChange={handleLocalBOMImport} />
                    </label>
                    <button
                      id="add-bom-row"
                      type="button"
                      onClick={handleAddBOMRow}
                      className="flex items-center gap-1.5 text-xs text-indigo-600 hover:text-indigo-500 font-bold shrink-0 cursor-pointer"
                    >
                      <PlusCircle className="h-4 w-4" />
                      追加添加配置用料
                    </button>
                  </div>
                </div>

                <div className="max-h-52 overflow-y-auto space-y-2 rounded-xl bg-slate-50/50 dark:bg-slate-950/20 p-3 border border-slate-100 dark:border-slate-800/80">
                  {bomItems.map((item, idx) => {
                    const matchedMat = materials.find(m => m.id === item.materialId);
                    return (
                      <div id={`bom-item-row-${idx}`} key={idx} className="flex gap-4 items-center bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/50 p-2.5 rounded-xl">
                        <div className="flex-1 space-y-1 relative">
                          <label className="text-[10px] text-slate-400">
                            选择材料
                            {matchedMat && (
                              <span className="text-xs text-gray-500 ml-2">(单价: ¥{Number(matchedMat.price || 0).toFixed(4)})</span>
                            )}
                          </label>
                          {activeSearchIdx === idx ? (
                            <input
                              autoFocus
                              type="text"
                              placeholder="输入SKU或名称检索..."
                              value={searchQueryBOM}
                              onChange={e => setSearchQueryBOM(e.target.value)}
                              onBlur={() => setTimeout(() => setActiveSearchIdx(null), 200)}
                              className="w-full rounded-lg border border-indigo-300 dark:border-indigo-600 p-1.5 text-xs bg-white dark:bg-slate-950 text-slate-800 dark:text-white focus:outline-hidden"
                            />
                          ) : (
                            <div
                              onClick={() => { setActiveSearchIdx(idx); setSearchQueryBOM(''); }}
                              className="w-full rounded-lg border border-slate-200 dark:border-slate-800 p-1.5 text-xs bg-transparent text-slate-800 dark:text-slate-300 cursor-text min-h-[30px] flex items-center"
                            >
                              {matchedMat ? `${matchedMat.sku} - ${matchedMat.name}` : (item.materialId ? <span className="text-rose-500 font-bold">[挂失/失效原料] - 无法核算，请重新绑定</span> : <span className="text-slate-400">点击搜索物料...</span>)}
                            </div>
                          )}

                          {activeSearchIdx === idx && searchQueryBOM && (
                            <div className="absolute top-full left-0 w-[150%] max-w-sm z-[100] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 max-h-48 overflow-y-auto mt-1 rounded-xl shadow-xl">
                              {materials
                                .filter(m => m.sku.toLowerCase().includes(searchQueryBOM.toLowerCase()) || m.name.toLowerCase().includes(searchQueryBOM.toLowerCase()))
                                .slice(0, 10)
                                .map(m => (
                                  <div
                                    key={m.id}
                                    onClick={() => { handleBOMChange(idx, 'materialId', m.id); setActiveSearchIdx(null); }}
                                    className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer text-xs text-slate-700 dark:text-slate-300 flex justify-between"
                                  >
                                    <span>{m.sku} - {m.name}</span>
                                    <span className="text-slate-400">¥{m.price}/{m.unit}</span>
                                  </div>
                              ))}
                              {materials.filter(m => m.sku.toLowerCase().includes(searchQueryBOM.toLowerCase()) || m.name.toLowerCase().includes(searchQueryBOM.toLowerCase())).length === 0 && (
                                <div className="p-3 text-xs text-slate-400 text-center">无匹配结果</div>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="w-1/3 space-y-1">
                          <label className="text-[10px] text-slate-400 flex justify-between items-start flex-wrap gap-1">
                            <span className="flex items-center flex-wrap">
                              单双耗量强度
                              {matchedMat && (
                                <span className="text-xs font-semibold text-indigo-600 ml-1 whitespace-nowrap">
                                  (成本: ¥{(Number(matchedMat.price || 0) * Number(item.quantityPerPair || 0)).toFixed(4)})
                                </span>
                              )}
                            </span>
                            <span className="font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                              单位：{matchedMat?.unit || '双'}
                            </span>
                          </label>
                          <input
                            type="number"
                            step="0.0001"
                            min="0.0001"
                            value={item.quantityPerPair}
                            onChange={(e) => handleBOMChange(idx, 'quantityPerPair', e.target.value)}
                            placeholder="如 0.03"
                            className="w-full rounded-lg border border-slate-200 dark:border-slate-800 p-1.5 text-xs text-right bg-transparent text-slate-800 dark:text-white font-mono"
                          />
                        </div>

                        {bomItems.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveBOMRow(idx)}
                            className="text-rose-500 hover:text-rose-600 p-1.5 focus:outline-hidden hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded-lg shrink-0 mt-4 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex gap-4">
                <div className="flex-1 bg-gray-50 dark:bg-slate-800 p-3 rounded-md border border-gray-200 dark:border-slate-700 flex flex-col justify-center items-center">
                  <span className="text-xs text-slate-500 mb-1">原始价格(¥)</span>
                  <span className="text-lg font-black text-slate-700 dark:text-slate-300 font-mono">¥ {Number(indicatorA || 0).toFixed(4)}</span>
                </div>
                <div className="flex-1 bg-blue-50 dark:bg-blue-900/30 p-3 rounded-md border border-blue-200 dark:border-blue-800/50 flex flex-col justify-center items-center">
                  <span className="text-xs text-indigo-600 dark:text-indigo-400 font-bold mb-1">最新采购价(¥)</span>
                  <span className="text-lg font-black text-indigo-700 dark:text-indigo-300 font-mono">¥ {Number(indicatorB || 0).toFixed(4)}</span>
                </div>
              </div>

              <div className="flex gap-3 justify-end pt-3">
                <button
                  type="button"
                  onClick={handleCloseForm}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 px-4 py-2 text-xs font-medium text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-950 cursor-pointer"
                >
                  放弃修改
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 shadow-md cursor-pointer"
                >
                  确认及核准BOM
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <ConfirmModal
        isOpen={confirmUnsavedModalOpen}
        title="放弃更改？"
        message="您有未保存的信息，确定要关闭吗？"
        onConfirm={() => {
          setConfirmUnsavedModalOpen(false);
          setShowFormModal(false);
        }}
        onCancel={() => setConfirmUnsavedModalOpen(false)}
        confirmText="确定关闭"
      />

      <ErrorListModal
        isOpen={showImportErrorsModal}
        errors={importErrors}
        onClose={() => setShowImportErrorsModal(false)}
      />

      <ConfirmModal
        isOpen={confirmDeleteModalOpen}
        title="安全警告"
        message={`确定要停售/删除成品鞋: '${deleteTarget?.name}' 吗？\n若已有历史采购订单，系统将自动进行安全下架封存（软删除），确保追责。`}
        onConfirm={executeDeleteProduct}
        onCancel={() => {
          setConfirmDeleteModalOpen(false);
          setDeleteTarget(null);
        }}
        confirmText="确定删除"
        isDanger={true}
      />

      {/* Price History Timeline Modal */}
      {priceHistoryModalOpen && activeHistoryProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
           <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden border border-slate-200 dark:border-slate-800">
              <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-900/50">
                 <h2 className="text-lg font-bold text-slate-800 dark:text-white flex items-center gap-2">
                    <History className="h-5 w-5 text-orange-500" />
                    【{activeHistoryProduct.sku}】工艺涨跌追溯日志
                 </h2>
                 <button onClick={() => setPriceHistoryModalOpen(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition cursor-pointer">&times;</button>
              </div>
              <div className="p-6 max-h-[60vh] overflow-y-auto">
                 {(() => {
                    const twoMonthsAgo = new Date();
                    twoMonthsAgo.setMonth(twoMonthsAgo.getMonth() - 2);
                    
                    const filteredRecords = (activeHistoryProduct.priceHistory || [])
                       .filter(ev => new Date(ev.date) >= twoMonthsAgo)
                       .reverse();
                       
                    if (filteredRecords.length === 0) {
                       return (
                          <div className="text-center py-12 text-slate-500">
                             <p className="text-sm">近2个月内该产品尚无任何外溢或缩减的溢价日志记录。</p>
                          </div>
                       );
                    }
                    
                    const pageSize = 8;
                    const totalPages = Math.ceil(filteredRecords.length / pageSize);
                    const paginatedRecords = filteredRecords.slice((historyPage - 1) * pageSize, historyPage * pageSize);
                    
                    return (
                       <>
                          <div className="relative border-l border-slate-200 dark:border-slate-700 ml-3 space-y-6">
                             {paginatedRecords.map((ev, i) => (
                                <div key={i} className="pl-6 relative">
                                   <div className="absolute w-3 h-3 bg-white dark:bg-slate-900 border-2 border-orange-500 rounded-full -left-1.5 top-1"></div>
                                   <div className="text-xs text-slate-400 font-mono mb-1">{new Date(ev.date).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })}</div>
                                   <div className="font-semibold text-slate-700 dark:text-slate-300 text-sm">{ev.reason}</div>
                                   <div className="mt-1.5 flex items-center gap-2 text-xs">
                                      <span className="text-slate-500">原平摊成本: ¥{ev.previousCost.toFixed(4)}</span>
                                      <span>➔</span>
                                      <span className={ev.newCost > ev.previousCost ? 'text-rose-500 font-bold' : 'text-emerald-500 font-bold'}>新平摊成本: ¥{ev.newCost.toFixed(4)}</span>
                                   </div>
                                </div>
                             ))}
                          </div>
                          {totalPages > 1 && (
                              <div className="mt-8 flex justify-center items-center gap-4">
                                 <button
                                    disabled={historyPage === 1}
                                    onClick={() => setHistoryPage(p => Math.max(1, p - 1))}
                                    className="px-3 py-1 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 text-sm cursor-pointer"
                                 >
                                    上一页
                                 </button>
                                 <span className="text-sm text-slate-500">{historyPage} / {totalPages}</span>
                                 <button
                                    disabled={historyPage === totalPages}
                                    onClick={() => setHistoryPage(p => Math.min(totalPages, p + 1))}
                                    className="px-3 py-1 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 text-sm cursor-pointer"
                                 >
                                    下一页
                                 </button>
                              </div>
                          )}
                       </>
                    );
                 })()}
              </div>
              <div className="px-6 py-4 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-200 dark:border-slate-800 flex justify-end">
                 <button onClick={() => setPriceHistoryModalOpen(false)} className="px-5 py-2 min-w-[100px] cursor-pointer bg-slate-800 text-white rounded-lg text-sm font-semibold hover:bg-slate-700 transition">关 闭</button>
              </div>
           </div>
        </div>
      )}
    </div>
  );
}
