/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Package, Search, Plus, Trash2, Edit, AlertCircle, Layers , Loader2 } from 'lucide-react';
import { Material, User } from '../types';
import api from '../api';


import * as XLSX from 'xlsx';

import ConfirmModal from './ConfirmModal';
import ErrorListModal from './ErrorListModal';
import HoverImagePreview from './HoverImagePreview';

interface MaterialModuleProps {
  currentUser: User;
}

export default function MaterialModule({ currentUser }: MaterialModuleProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [archivedCount, setArchivedCount] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Create / Edit states
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [priceStr, setPriceStr] = useState('0.00'); // Use string to prevent NaN on "."
  const [unit, setUnit] = useState('平方米');
  const [supplier, setSupplier] = useState('');
  const [invoiceItemName, setInvoiceItemName] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [stockStr, setStockStr] = useState('0');

  const [message, setMessage] = useState({ text: '', type: '' });
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [showImportErrorsModal, setShowImportErrorsModal] = useState(false);
  
  // Custom Confirm Modals
  const [confirmUnsavedModalOpen, setConfirmUnsavedModalOpen] = useState(false);
  const [confirmDeleteModalOpen, setConfirmDeleteModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{id: string, name: string} | null>(null);

  useEffect(() => {
    loadMaterials();
  }, []);

  const loadMaterials = async () => {
    try {
      const response = await api.get('/materials');
      setMaterials(Array.isArray(response.data) ? response.data : []);
      // Backend isn't fully set up for archived items yet, set to 0 for canary
      setArchivedCount(0);
    } catch (err) {
      console.error(err);
      showToast('从服务器加载数据失败', 'err');
      setMaterials([]);
    } finally { setIsLoading(false); }
  };

  const showToast = (text: string, type: 'success' | 'err') => {
    setMessage({ text, type });
    setTimeout(() => setMessage({ text: '', type: '' }), 4500);
  };

  const openAddModal = () => {
    setEditingId(null);
    setSku(`MAT-${Math.floor(100 + Math.random() * 900)}-${Date.now().toString().slice(-4)}`);
    setName('');
    setPriceStr('0.00');
    setUnit('双');
    setSupplier('');
    setInvoiceItemName('');
    setImageUrl('');
    setStockStr('0');
    setShowFormModal(true);
  };

  const openEditModal = (m: Material) => {
    setEditingId(m.id);
    setSku(m.sku);
    setName(m.name);
    setPriceStr(m.price.toString());
    setUnit(m.unit);
    setSupplier(m.supplier);
    setInvoiceItemName(m.invoiceItemName || '');
    setImageUrl(m.imageUrl);
    setStockStr((m.stock || 0).toString());
    setShowFormModal(true);
  };

  const handleSaveMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedPrice = parseFloat(priceStr);
    const parsedStock = parseFloat(stockStr);
    
    if (!name || isNaN(parsedPrice) || parsedPrice <= 0 || !unit || !invoiceItemName.trim()) {
      showToast('请输入材料名称、有效单价、单位和发票项目名称', 'err');
      return;
    }

    try {
      if (editingId) {
        await api.put(`/materials/${editingId}`, {
          sku,
          name,
          price: Number(parsedPrice.toFixed(4)),
          unit,
          supplier,
          invoiceItemName: invoiceItemName.trim(),
          imageUrl,
          stock: isNaN(parsedStock) ? 0 : parsedStock
        });
        await api.post('/logs', {
          username: currentUser.username, 
          role: currentUser.role, 
          action: '更新材料字典', 
          details: `修改材料：${sku} / ${name}`
        }).catch(err => console.error("Logging failed", err));
        showToast(`材料：${name} 数据更新成功！`, 'success');
      } else {
        await api.post('/materials', {
          sku,
          name,
          price: Number(parsedPrice.toFixed(4)),
          unit,
          supplier,
          invoiceItemName: invoiceItemName.trim(),
          imageUrl,
          stock: isNaN(parsedStock) ? 0 : parsedStock
        });
        await api.post('/logs', {
          username: currentUser.username, 
          role: currentUser.role, 
          action: '入库新材料', 
          details: `成功新增物料字典：${sku} / ${name}`
        }).catch(err => console.error("Logging failed", err));
        showToast(`新物料：${name} 入库成功！`, 'success');
      }
      setShowFormModal(false);
      await loadMaterials();
    } catch (err: any) {
      showToast(err.response?.data?.error || err.message || '操作失败', 'err');
    }
  };

  const handleDeleteMaterial = (id: string, matName: string) => {
    setDeleteTarget({ id, name: matName });
    setConfirmDeleteModalOpen(true);
  };

  const executeDeleteMaterial = async () => {
    if (!deleteTarget) return;
    const { id, name: matName } = deleteTarget;
    try {
      // Logic for soft deletion validation can just rely on the existing state or backend response.
      // Call backend DELETE
      await api.delete(`/materials/${id}`);
      
      await loadMaterials();
      
      await api.post('/logs', {
        username: currentUser.username, 
        role: currentUser.role, 
        action: '材料下架停用 (软删除)', 
        details: `后台已安全归档/归类鞋材 '${matName}'`
      }).catch(err => console.error("Logging failed", err));
      showToast('材料已被安全软删除或物理删除。', 'success');
      
      setConfirmDeleteModalOpen(false);
      setDeleteTarget(null);
    } catch (err: any) {
      showToast(err.response?.data?.error || err.message, 'err');
    }
  };

  const downloadMaterialTemplate = () => {
    const ws_data = [
      ["材料SKU", "材料名称", "单价", "计量单位", "图片链接", "供应商归属分厂", "发票项目名称"],
      ["MAT-TEST-01", "特级测试面料", "15.50", "码", "https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?w=150", "测试分厂", "特级测试面料"]
    ];
    const ws = XLSX.utils.aoa_to_sheet(ws_data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Material Template");
    XLSX.writeFile(wb, "material_import_template.xlsx");
  };

  const handleImportCSV = (e: React.ChangeEvent<HTMLInputElement>) => {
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
        const validRows: Omit<Material, 'id' | 'updatedAt' | 'isArchived'>[] = [];
        
        const skuSet = new Set((Array.isArray(materials) ? materials : []).map(m => m.sku.toLowerCase()));
        
        for (let i = 1; i < rows.length; i++) { // Skip header
            const row = rows[i].map(c => String(c).trim());
            // Standard length: 7
            const c_sku = row[0] || '';
            const c_name = row[1] || '';
            const c_price = parseFloat(row[2]);
            const c_unit = row[3] || '个';
            const c_image = row[4] || '';
            const c_supplier = row[5] || '批量导入自动生成';
            const c_invoiceItemName = row[6] || '';
            
            if (!c_sku || !c_name || !c_invoiceItemName || isNaN(c_price)) {
                errors.push(`第 ${i + 1} 行：SKU、名称、发票项目名称必填，且单价必须是有效数字。`);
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
                price: c_price,
                unit: c_unit,
                supplier: c_supplier,
                invoiceItemName: c_invoiceItemName,
                imageUrl: c_image,
                createdAt: new Date().toISOString()
            });
        }
        
        if (errors.length > 0) {
            setImportErrors(errors);
            setShowImportErrorsModal(true);
        } else if (validRows.length > 0) {
            (async () => {
             const resArray = [];
             for (const row of validRows) {
               resArray.push(await api.post('/materials', row));
             }
               await api.post('/logs', {
                  username: currentUser.username, 
                  role: currentUser.role, 
                  action: '批量导入材料', 
                  details: `通过CSV模板导入了 ${resArray.length} 款材料。`
               }).catch(err => console.error(err));
               showToast(`成功导入 ${resArray.length} 条材料数据！`, 'success');
               await loadMaterials();
            })().catch((err: any) => {
               setImportErrors([err.response?.data?.error || err.message || "批量导入部分失败"]);
               setShowImportErrorsModal(true);
            });
        } else {
            showToast('未导入任何数据，可能是文件格式不匹配或为空。', 'err');
        }
      } catch (error) {
        showToast('解析文件时发生致命错误，请检查文件格式。', 'err');
        console.error(error);
      } finally {
        e.target.value = '';
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleImportStockCSV = (e: React.ChangeEvent<HTMLInputElement>) => {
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
        
        const entries = [];
        for (let i = 1; i < rows.length; i++) { // Skip header
           const row = rows[i].map(c => String(c).trim());
           entries.push({
             sku: row[0] || '',
             stock: row[1] || ''
           });
        }

        if (entries.length === 0) {
          showToast('未导入任何数据，可能是文件为空。', 'err');
          return;
        }

        api.put('/materials/bulk-stock', { entries })
          .then(async () => {
             await api.post('/logs', {
                username: currentUser.username, 
                role: currentUser.role, 
                action: '批量更新库存', 
                details: `通过CSV模板原子性更新了 ${entries.length} 款材料的库存。`
             }).catch(err => console.error(err));
             showToast(`成功更新 ${entries.length} 条库存数据！`, 'success');
             await loadMaterials();
          })
          .catch((err: any) => {
             const errorData = err.response?.data;
             if (errorData?.errors && Array.isArray(errorData.errors)) {
               setImportErrors(errorData.errors);
               setShowImportErrorsModal(true);
             } else {
               setImportErrors([errorData?.error || err.message || "批量更新库存失败"]);
               setShowImportErrorsModal(true);
             }
          });

      } catch (error) {
        showToast('解析文件时发生致命错误，请检查文件格式。', 'err');
        console.error(error);
      } finally {
        e.target.value = '';
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const downloadBlankStockTemplate = () => {
    const ws_data = [
      ["SKU", "当前库存"]
    ];
    const ws = XLSX.utils.aoa_to_sheet(ws_data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Stock Template");
    XLSX.writeFile(wb, "stock_blank_template.xlsx");
  };

  const downloadPrefilledStockTemplate = () => {
    const ws_data: string[][] = [
      ["SKU", "当前库存"],
      ...materials.map(m => [m.sku, String(m.stock || 0)])
    ];
    const ws = XLSX.utils.aoa_to_sheet(ws_data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Stock Data");
    XLSX.writeFile(wb, "current_stock_data.xlsx");
  };

  const downloadInvoiceItemData = () => {
    const ws_data: string[][] = [
      ["SKU", "材料名称", "发票项目"],
      ...materials.map(m => [m.sku, m.name, m.invoiceItemName || ''])
    ];
    const ws = XLSX.utils.aoa_to_sheet(ws_data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Invoice Items");
    XLSX.writeFile(wb, "material_invoice_items.xlsx");
  };

  const handleImportInvoiceItems = (e: React.ChangeEvent<HTMLInputElement>) => {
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
        const errors: string[] = [];
        const entries: { sku: string; invoiceItemName: string }[] = [];
        const skuSet = new Set<string>();

        for (let i = 1; i < rows.length; i++) {
          const row = rows[i].map(c => String(c).trim());
          const c_sku = row[0] || '';
          const c_invoiceItemName = row[2] || '';
          const skuKey = c_sku.toLowerCase();

          if (!c_sku || !c_invoiceItemName) {
            errors.push(`第 ${i + 1} 行：SKU 和发票项目名称不能为空。`);
            continue;
          }
          if (skuSet.has(skuKey)) {
            errors.push(`第 ${i + 1} 行：SKU '${c_sku}' 在文件中重复。`);
            continue;
          }

          skuSet.add(skuKey);
          entries.push({ sku: c_sku, invoiceItemName: c_invoiceItemName });
        }

        if (errors.length > 0) {
          setImportErrors(errors);
          setShowImportErrorsModal(true);
        } else if (entries.length > 0) {
          api.put('/materials/bulk-invoice-items', { entries })
            .then(async (response) => {
              await api.post('/logs', {
                username: currentUser.username,
                role: currentUser.role,
                action: '批量更新发票项目',
                details: `通过发票项目表更新了 ${response.data?.updatedCount || entries.length} 款材料。`
              }).catch(err => console.error(err));
              showToast(`成功更新 ${response.data?.updatedCount || entries.length} 条发票项目！`, 'success');
              await loadMaterials();
            })
            .catch((err: any) => {
              const errorData = err.response?.data;
              if (errorData?.errors && Array.isArray(errorData.errors)) {
                setImportErrors(errorData.errors);
              } else {
                setImportErrors([errorData?.error || err.message || '批量更新发票项目失败']);
              }
              setShowImportErrorsModal(true);
            });
        } else {
          showToast('未导入任何数据，可能是文件格式不匹配或为空。', 'err');
        }
      } catch (error) {
        showToast('解析文件时发生致命错误，请检查文件格式。', 'err');
        console.error(error);
      } finally {
        e.target.value = '';
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleCloseForm = () => {
    const hasData = name || supplier || invoiceItemName || imageUrl || (priceStr !== '0.00' && priceStr !== '');
    if (hasData) {
      setConfirmUnsavedModalOpen(true);
    } else {
      setShowFormModal(false);
    }
  };

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(30);

  const filteredMaterials = (Array.isArray(materials) ? materials : []).filter(m =>
    m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    m.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (m.supplier && m.supplier.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (m.invoiceItemName && m.invoiceItemName.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const totalPages = Math.ceil(filteredMaterials.length / itemsPerPage);
  const paginatedMaterials = filteredMaterials.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, itemsPerPage]);

  useEffect(() => {
    if (filteredMaterials.length > 0 && paginatedMaterials.length === 0 && currentPage > 1) {
      setCurrentPage(prev => prev - 1);
    }
  }, [filteredMaterials.length, paginatedMaterials.length, currentPage]);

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

      {/* Intro Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-xl md:text-2xl font-bold tracking-tight text-slate-800 dark:text-white flex items-center gap-2">
            <Package className="h-6 w-6 text-indigo-500" />
            基础材料物料字典 (Materials)
          </h2>
          <p className="text-xs md:text-sm text-slate-500 dark:text-slate-400">
            录入材料SKU、图片与单价。支撑后续主BOM算料。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-col gap-1 items-end mr-2">
            <div className="flex gap-2 justify-end">
              <button
                onClick={downloadMaterialTemplate}
                className="text-[10px] text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 underline whitespace-nowrap cursor-pointer"
              >
                下载导入模板
              </button>
              <button
                onClick={downloadInvoiceItemData}
                className="text-[10px] text-amber-600 dark:text-amber-400 hover:text-amber-500 underline whitespace-nowrap cursor-pointer"
              >
                导出发票项目
              </button>
              <label className="text-[10px] text-amber-600 dark:text-amber-400 hover:text-amber-500 underline whitespace-nowrap cursor-pointer">
                导入发票项目
                <input type="file" accept=".xlsx, .xls" className="hidden" onChange={handleImportInvoiceItems} />
              </label>
            </div>
            <div className="flex gap-2 justify-end">
              <button
                onClick={downloadBlankStockTemplate}
                className="text-[10px] text-emerald-600 dark:text-emerald-400 hover:text-emerald-500 underline whitespace-nowrap cursor-pointer"
              >
                下载空盘点模板
              </button>
              <button
                onClick={downloadPrefilledStockTemplate}
                className="text-[10px] text-emerald-600 dark:text-emerald-400 hover:text-emerald-500 underline whitespace-nowrap cursor-pointer"
              >
                导出当前库存数据
              </button>
            </div>
          </div>
          
          <label className="flex items-center gap-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-800/50 px-3 py-2 text-xs md:text-sm font-semibold text-emerald-700 dark:text-emerald-300 transition-all cursor-pointer">
            <Package className="h-4 w-4" />
            批量更新库存
            <input type="file" accept=".xlsx, .xls" className="hidden" onChange={handleImportStockCSV} />
          </label>

          <label className="flex items-center gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 px-3 py-2 text-xs md:text-sm font-semibold text-slate-700 dark:text-slate-300 transition-all cursor-pointer">
            <Package className="h-4 w-4" />
            批量导入材料包
            <input type="file" accept=".xlsx, .xls" className="hidden" onChange={handleImportCSV} />
          </label>

          <button
            id="btn-add-material"
            onClick={openAddModal}
            className="flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-xs md:text-sm font-semibold text-white shadow-md transition-all cursor-pointer font-sans"
          >
            <Plus className="h-4 w-4" />
            增设鞋材
          </button>
        </div>
      </div>

      {/* Query Bar */}
      <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div className="relative w-full sm:max-w-xs">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
            <Search className="h-4 w-4" />
          </span>
          <input
            id="mat-search"
            type="text"
            placeholder="搜索SKU、材料名称或供应商..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-900/50 py-2.5 pl-9 pr-4 text-xs md:text-sm text-slate-800 dark:text-white placeholder:text-slate-400 focus:border-indigo-500 focus:outline-hidden"
          />
        </div>

        <div className="text-xs text-slate-400 dark:text-slate-500 bg-slate-100/50 dark:bg-slate-900/80 rounded-lg px-3 py-1.5 flex items-center gap-2 border border-slate-100 dark:border-slate-800">
          <span>共录入 <b>{materials.length}</b> 款可用物料</span>
          <span>•</span>
          <span><b>{archivedCount}</b> 款绑定下架归档</span>
        </div>
      </div>

      {/* Materials grid layout */}
      {filteredMaterials.length === 0 ? (
        <div className="text-center py-12 rounded-2xl bg-white/30 dark:bg-slate-900/20 border border-slate-100 dark:border-slate-800/50 backdrop-blur-md">
          <AlertCircle className="mx-auto h-12 w-12 text-slate-300 dark:text-slate-600" />
          <h3 className="mt-4 text-sm font-semibold text-slate-900 dark:text-white">暂未检索到相关鞋材</h3>
          <p className="mt-1 text-xs text-slate-400">请清空查询词，或点击上方“增设鞋材”录入单品或进行批量导入。</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl bg-white/70 dark:bg-slate-900/60 border border-white/20 dark:border-slate-800/50 backdrop-blur-md shadow-sm">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 bg-slate-100/80 dark:bg-slate-800/80 backdrop-blur-lg border-b border-slate-200/50 dark:border-slate-700/50 z-10">
              <tr>
                <th className="p-4 text-sm font-semibold text-slate-500 dark:text-slate-400">参考图</th>
                <th className="p-4 text-sm font-semibold text-slate-500 dark:text-slate-400">材料SKU</th>
                <th className="p-4 text-sm font-semibold text-slate-500 dark:text-slate-400">材料名称</th>
                <th className="p-4 text-sm font-semibold text-slate-500 dark:text-slate-400">发票项目</th>
                <th className="p-4 text-sm font-semibold text-slate-500 dark:text-slate-400 text-right">当前库存</th>
                <th className="p-4 text-sm font-semibold text-slate-500 dark:text-slate-400 text-right">计量单位</th>
                <th className="p-4 text-sm font-semibold text-slate-500 dark:text-slate-400 text-right">材料单价</th>
                <th className="p-4 text-sm font-semibold text-slate-500 dark:text-slate-400">供应商-厂供</th>
                <th className="p-4 text-sm font-semibold text-slate-500 dark:text-slate-400">录入时间</th>
                <th className="p-4 text-sm font-semibold text-slate-500 dark:text-slate-400">最后校检时间</th>
                <th className="p-4 text-sm font-semibold text-slate-500 dark:text-slate-400 text-center">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700/70 border-b border-slate-200 dark:border-slate-700/70">
              {paginatedMaterials.map((m) => (
                <tr
                  id={`material-row-${m.id}`}
                  key={m.id}
                  className="group even:bg-slate-50 dark:even:bg-slate-800/60 hover:!bg-indigo-50/60 dark:hover:!bg-indigo-900/30 transition-colors duration-150"
                  style={{ borderBottom: '1px solid currentColor', borderBottomColor: 'inherit' }}
                >
                  <td className="p-4">
                    <div className="relative group/img h-10 w-10 flex shrink-0 border border-slate-200/50 dark:border-slate-700/50 bg-slate-100 dark:bg-slate-900 cursor-pointer rounded-lg">
                      {m.imageUrl && m.imageUrl.trim() !== '' ? (
                        <>
                          <img src={m.imageUrl} alt={m.name} referrerPolicy="no-referrer" className="w-full h-full object-cover rounded-lg group-hover/img:scale-110 transition-transform" />
                          <HoverImagePreview imageUrl={m.imageUrl} />
                        </>
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[8px] text-slate-400 rounded-lg group-hover/img:scale-110 transition-transform">暂无</div>
                      )}
                    </div>
                  </td>
                  <td className="p-4">
                    <span className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono text-sm px-2 py-1 rounded-md font-bold tracking-tight">
                      {m.sku}
                    </span>
                  </td>
                  <td className="p-4 text-base font-bold text-slate-800 dark:text-slate-200">
                    {m.name}
                  </td>
                  <td className="p-4 text-base text-slate-600 dark:text-slate-400">
                    {m.invoiceItemName || '未填写'}
                  </td>
                  <td className="p-4 text-base text-right font-mono font-bold">
                    <span className={(m.stock !== undefined && m.stock <= 0) ? "text-rose-500" : "text-emerald-600 dark:text-emerald-400"}>
                      {m.stock || 0}
                    </span>
                  </td>
                  <td className="p-4 text-base text-right text-slate-500 dark:text-slate-400">
                    {m.unit}
                  </td>
                  <td className="p-4 text-right">
                    <span className="text-base font-extrabold text-indigo-600 dark:text-indigo-400 font-mono">
                      ¥ {Number(m.price || 0).toFixed(4)}
                    </span>
                  </td>
                  <td className="p-4 text-base text-slate-600 dark:text-slate-400">
                    {m.supplier || '未归属'}
                  </td>
                  <td className="p-4 text-sm font-mono text-slate-500 dark:text-slate-500">
                    {m.createdAt ? new Date(m.createdAt).toLocaleDateString('zh-CN', { timeZone: 'Asia/Shanghai' }) : '-'}
                  </td>
                  <td className="p-4 text-sm font-mono text-slate-500 dark:text-slate-500">
                    {m.updatedAt ? new Date(m.updatedAt).toLocaleDateString('zh-CN', { timeZone: 'Asia/Shanghai' }) : '-'}
                  </td>
                  <td className="p-4">
                    <div className="flex gap-2 justify-center">
                      <button
                        onClick={() => openEditModal(m)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 transition cursor-pointer"
                        title="参数修改"
                      >
                        <Edit className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteMaterial(m.id, m.name)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/30 transition cursor-pointer"
                        title="注销除名"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination Controls */}
      {filteredMaterials.length > 0 && (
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
              （共 <span className="font-bold">{filteredMaterials.length}</span> 条记录）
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

      {/* Form Modal: Add/Edit Material */}
      {showFormModal && (
        <div id="material-form-modal" className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 p-6 shadow-xl border border-slate-100 dark:border-slate-800">
            <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-3 mb-4">
              <h3 className="text-base font-bold text-slate-800 dark:text-white flex items-center gap-2">
                <Layers className="h-5 w-5 text-indigo-500" />
                {editingId ? '编辑鞋材档案' : '增设新鞋材档案'}
              </h3>
              <button 
                onClick={handleCloseForm}
                className="text-slate-400 hover:text-slate-600 text-lg cursor-pointer"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSaveMaterial} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-300">
                    唯一材料SKU (唯一标识)
                  </label>
                  <input
                    type="text"
                    disabled={!!editingId}
                    value={sku}
                    onChange={(e) => setSku(e.target.value.toUpperCase())}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 p-2 text-sm bg-white dark:bg-slate-950 text-slate-800 dark:text-white disabled:bg-slate-100 dark:disabled:bg-slate-950/60 font-mono disabled:text-slate-400"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-300">
                    鞋材名称 (说明)
                  </label>
                  <input
                    type="text"
                    placeholder="如：头层进口黄牛皮"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 p-2 text-sm bg-white dark:bg-slate-950 text-slate-800 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-300">
                    发票项目名称 (必填)
                  </label>
                  <input
                    type="text"
                    placeholder="如：皮革、鞋材辅料"
                    value={invoiceItemName}
                    onChange={(e) => setInvoiceItemName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 p-2 text-sm bg-white dark:bg-slate-950 text-slate-800 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-300">
                    材料单价 (支持带小数操作)
                  </label>
                  <input
                    type="text"
                    placeholder="0.00"
                    value={priceStr}
                    onChange={(e) => setPriceStr(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 p-2 text-sm bg-white dark:bg-slate-950 text-slate-800 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-300">
                    计量单位 (如：平方米、双、码)
                  </label>
                  <input
                    type="text"
                    placeholder="平方米"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 p-2 text-sm bg-white dark:bg-slate-950 text-slate-800 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-300">
                    当前库存 (允许调整)
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    placeholder="0"
                    value={stockStr}
                    onChange={(e) => setStockStr(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 p-2 text-sm bg-white dark:bg-slate-950 text-slate-800 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 font-mono text-emerald-600 dark:text-emerald-400 font-bold"
                  />
                </div>
                
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-300">
                    供应商归属分厂
                  </label>
                  <input
                    type="text"
                    placeholder="如：温州皮革直供大厂"
                    value={supplier}
                    onChange={(e) => setSupplier(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 p-2 text-sm bg-white dark:bg-slate-950 text-slate-800 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-300">
                  材料质感图片外链 (支持直接填入 URL 网址)
                </label>
                <input
                  type="url"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://...图片源地址"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 p-2 text-xs bg-white dark:bg-slate-950 text-slate-800 dark:text-white font-mono focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div className="flex gap-3 justify-end pt-3 text-right">
                <button
                  type="button"
                  onClick={handleCloseForm}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 px-4 py-2 text-xs font-medium text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-950 cursor-pointer"
                >
                  放弃更改
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 shadow-md cursor-pointer"
                >
                  完成并保存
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
        message={`确定要移除物料 '${deleteTarget?.name}' 吗？\n若已绑定BOM，系统将自动安全归档下架。`}
        onConfirm={executeDeleteMaterial}
        onCancel={() => {
          setConfirmDeleteModalOpen(false);
          setDeleteTarget(null);
        }}
        confirmText="确定移除"
        isDanger={true}
      />
    </div>
  );
}
