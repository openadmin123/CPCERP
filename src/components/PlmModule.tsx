import React, { useState, useEffect, useMemo } from 'react';
import { Plus, Search, ChevronRight, Save, Image as ImageIcon, CheckCircle2, Circle, Clock, Trash2 } from 'lucide-react';
import api from '../api';
import BigNumber from 'bignumber.js';

interface PlmMaterial {
  sku: string;
  name: string;
  supplier: string;
  price: string;
  unit: string;
  quantity: string;
}

interface PlmPhase {
  status: '未开始' | '进行中' | '已完成';
}

interface PlmRecord {
  id: string;
  sku: string;
  last_code: string;
  image_url: string;
  materials_data: string;
  statuses_data: string;
  current_status_name: string;
  status_updated_at: string;
  progress_percent: number;
  factory_price: number;
  fitting_count: number;
  fitting_summary: string;
  rectification_records_json: string;
  created_at: string;
}

const MATERIAL_CATEGORIES = ['面料A', '面料B', '面料C', '扣件', '大底', '中底', '跟', '内里', '后套里'];
const PHASES = ['打楦', '取版', '找材料', '样鞋制作', '试脚', '成品'];

export default function PlmModule() {
  const [isLoading, setIsLoading] = useState(true);
  const [records, setRecords] = useState<PlmRecord[]>([]);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [previewImage, setPreviewImage] = useState<{url: string, x: number, y: number} | null>(null);
  const [fullscreenImage, setFullscreenImage] = useState<string | null>(null);
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [deleteCountdown, setDeleteCountdown] = useState(0);

  // Form State
  const [sku, setSku] = useState('');
  const [lastCode, setLastCode] = useState('');
  const [fittingCount, setFittingCount] = useState(0);
  const [fittingSummary, setFittingSummary] = useState('');
  const [rectificationRecords, setRectificationRecords] = useState<string[]>([]);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string>('');

  const [materials, setMaterials] = useState<Record<string, PlmMaterial>>(
    MATERIAL_CATEGORIES.reduce((acc, cat) => {
      acc[cat] = { sku: '', name: '', supplier: '', price: '', unit: '', quantity: '' };
      return acc;
    }, {} as Record<string, PlmMaterial>)
  );

  const [phases, setPhases] = useState<Record<string, PlmPhase>>(
    PHASES.reduce((acc, phase) => {
      acc[phase] = { status: '未开始' };
      return acc;
    }, {} as Record<string, PlmPhase>)
  );

  const loadRecords = async () => {
    setIsLoading(true);
    try {
      const res = await api.get('/plm');
      if (Array.isArray(res.data)) {
        setRecords(res.data);
      } else {
        console.error('API did not return an array', res.data);
        setRecords([]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadRecords();
  }, []);

  const handleMaterialChange = (cat: string, field: keyof PlmMaterial, value: string) => {
    setMaterials(prev => ({
      ...prev,
      [cat]: { ...prev[cat], [field]: value }
    }));
  };

  const handlePhaseChange = (phase: string, status: '未开始' | '进行中' | '已完成') => {
    setPhases(prev => {
      const next = { ...prev, [phase]: { status } };
      const phaseIndex = PHASES.indexOf(phase);
      if (status !== '已完成') {
        for (let i = phaseIndex + 1; i < PHASES.length; i++) {
          next[PHASES[i]] = { status: '未开始' };
        }
      }
      return next;
    });
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  useEffect(() => {
    return () => {
      if (imagePreview) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  const factoryPrice = useMemo(() => {
    let total = new BigNumber(0);
    Object.values(materials).forEach((mat: any) => {
      const rawPrice = (mat.price || '').toString().trim();
      const rawQuantity = (mat.quantity || '').toString().trim();
      
      if (rawPrice === '' || rawPrice === '.' || rawPrice === '-') return;
      if (rawQuantity === '' || rawQuantity === '.' || rawQuantity === '-') return;

      const p = new BigNumber(rawPrice);
      const q = new BigNumber(rawQuantity);
      if (!p.isNaN() && !q.isNaN()) {
        total = total.plus(p.multipliedBy(q));
      }
    });
    return total.toNumber();
  }, [materials]);

  const { currentStatusName, progressPercent } = useMemo(() => {
    let completedCount = 0;
    let latestStatus = '未开始';
    
    for (let i = 0; i < PHASES.length; i++) {
      const phase = PHASES[i];
      const status = phases[phase].status;
      if (status === '已完成') {
        completedCount++;
        latestStatus = `${phase} - 已完成`;
      } else if (status === '进行中') {
        latestStatus = `${phase} - 进行中`;
      }
    }
    
    const progress = Math.round((completedCount / PHASES.length) * 100);
    return { currentStatusName: latestStatus, progressPercent: progress };
  }, [phases]);



  useEffect(() => {
    let timer: any;
    if (deleteConfirmId && deleteCountdown > 0) {
      timer = setTimeout(() => setDeleteCountdown(deleteCountdown - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [deleteConfirmId, deleteCountdown]);
  
  const handleDeleteClick = (id: string) => {
    setDeleteConfirmId(id);
    setDeleteCountdown(3);
  };
  
  const confirmDelete = async () => {
    if (!deleteConfirmId) return;
    try {
      await api.delete(`/plm/${deleteConfirmId}`);
      setRecords(records.filter(r => r.id !== deleteConfirmId));
      setDeleteConfirmId(null);
    } catch (error) {
      console.error(error);
      alert('删除失败，请重试');
    }
  };

  const handleView = (record: PlmRecord) => {
    setSelectedRecordId(record.id);
    setSku(record.sku || '');
    setLastCode(record.last_code || '');
    setFittingCount(record.fitting_count || 0);
    setFittingSummary(record.fitting_summary || '');
    
    try {
      setRectificationRecords(JSON.parse(record.rectification_records_json || '[]'));
    } catch {
      setRectificationRecords([]);
    }
    
    try {
      setMaterials(JSON.parse(record.materials_data || '{}'));
    } catch {
      // Keep default
    }
    
    try {
      setPhases(JSON.parse(record.statuses_data || '{}'));
    } catch {
      // Keep default
    }
    
    setImagePreview(record.image_url ? (record.image_url.startsWith('http') ? record.image_url : `${api.defaults.baseURL?.replace('/api', '')}${record.image_url}`) : '');
    setImageFile(null);
    setIsFormOpen(true);
  };

  const handleSubmit = async () => {
    if (!sku || sku.trim() === '') {
      alert('请输入款号 (SKU)，该字段为必填项！');
      return;
    }
    
    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('sku', sku.trim());
      formData.append('lastCode', lastCode);
      formData.append('materialsData', JSON.stringify(materials));
      formData.append('statusesData', JSON.stringify(phases));
      formData.append('currentStatusName', currentStatusName);
      formData.append('progressPercent', progressPercent.toString());
      formData.append('factoryPrice', factoryPrice.toString());
      formData.append('fittingCount', fittingCount.toString());
      formData.append('fittingSummary', fittingSummary);
      formData.append('rectificationRecordsJson', JSON.stringify(rectificationRecords));
      
      if (imageFile) {
        formData.append('productImg', imageFile);
      }

      if (selectedRecordId) {
        await api.put(`/plm/${selectedRecordId}`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
      } else {
        await api.post('/plm', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
      }
      
      setIsFormOpen(false);
      resetForm();
      loadRecords();
    } catch (err: any) {
      console.error(err);
      if (err.response && err.response.data && err.response.data.error) {
        alert(err.response.data.error);
      } else {
        alert('保存失败，请检查网络或日志');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setSku('');
    setLastCode('');
    setSelectedRecordId(null);
    setFittingCount(0);
    setFittingSummary('');
    setRectificationRecords([]);
    setImageFile(null);
    setImagePreview('');
    setMaterials(
      MATERIAL_CATEGORIES.reduce((acc, cat) => {
        acc[cat] = { sku: '', name: '', supplier: '', price: '', unit: '', quantity: '' };
        return acc;
      }, {} as Record<string, PlmMaterial>)
    );
    setPhases(
      PHASES.reduce((acc, phase) => {
        acc[phase] = { status: '未开始' };
        return acc;
      }, {} as Record<string, PlmPhase>)
    );
  };

  const filteredRecords = records.filter(r => 
    (r.sku || '').toLowerCase().includes(searchTerm.toLowerCase()) || 
    (r.last_code || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  const PAGE_SIZE = 20;
  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / PAGE_SIZE));
  const displayRecords = filteredRecords.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm]);

  return (
    <div className="space-y-6 relative">
      {isLoading && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-white/60 dark:bg-slate-900/60 backdrop-blur-sm rounded-xl">
          <div className="flex flex-col items-center space-y-4 p-6 bg-white/80 dark:bg-slate-800/80 rounded-2xl shadow-xl ring-1 ring-slate-900/5 dark:ring-white/10 backdrop-blur-md">
            <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              数据加载中...
            </p>
          </div>
        </div>
      )}

      {!isFormOpen ? (
        <>
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <h2 className="text-xl md:text-2xl font-bold tracking-tight text-slate-800 dark:text-white flex items-center gap-2">
              <span className="bg-gradient-to-r from-indigo-100 to-purple-100 dark:from-indigo-900/40 dark:to-purple-900/40 text-indigo-700 dark:text-indigo-300 px-3 py-1.5 rounded-xl border border-indigo-200/50 dark:border-indigo-700/30">新品开发</span>
            </h2>
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="搜索 SKU 或 楦号..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
                />
              </div>
              <button
                onClick={() => { resetForm(); setIsFormOpen(true); }}
                className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors shadow-sm"
              >
                <Plus className="h-4 w-4" />
                <span>新增开发</span>
              </button>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
                <thead className="bg-slate-50 dark:bg-slate-800/50">
                  <tr>
                    <th className="px-6 py-4 text-center align-middle text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">产品图片</th>
                    <th className="px-6 py-4 text-center align-middle text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">SKU</th>
                    <th className="px-6 py-4 text-center align-middle text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">楦号</th>
                    <th className="px-6 py-4 text-center align-middle text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">当前状态</th>
                    <th className="px-6 py-4 text-center align-middle text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">总进度</th>
                    <th className="px-6 py-4 text-center align-middle text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {displayRecords.map(record => (
                    <tr key={record.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap text-center align-middle">
                        <div className="flex justify-center items-center">{record.image_url ? (
                          <div 
                            className="relative cursor-pointer"
                            onMouseEnter={(e) => setPreviewImage({ url: record.image_url!, x: e.clientX, y: e.clientY })}
                            onMouseMove={(e) => setPreviewImage(prev => prev ? { ...prev, x: e.clientX, y: e.clientY } : null)}
                            onMouseLeave={() => setPreviewImage(null)}
                            onClick={() => { setFullscreenImage(record.image_url!); setPreviewImage(null); }}
                          >
                            <img src={record.image_url} alt="产品" className="w-12 h-12 object-cover rounded-lg border border-slate-200/60 dark:border-slate-700/60 shadow-sm hover:shadow-md transition-all hover:scale-105" />
                          </div>
                        ) : (

                          <div className="w-12 h-12 bg-slate-100 dark:bg-slate-800 rounded-lg flex items-center justify-center border border-slate-200 dark:border-slate-700">
                            <ImageIcon className="h-5 w-5 text-slate-400" />
                          </div>
                        )}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-center align-middle font-medium text-slate-900 dark:text-white">
                        {record.sku}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-center align-middle text-slate-600 dark:text-slate-300">
                        {record.last_code || '-'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-center align-middle">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400">
                          {record.current_status_name}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap w-48 text-center align-middle">
                        <div className="flex items-center justify-center gap-2 mx-auto">
                          <div className="flex-1 h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                            <div 
                              className="h-full bg-emerald-500 rounded-full transition-all duration-500" 
                              style={{ width: `${record.progress_percent || 0}%` }}
                            />
                          </div>
                          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                            {record.progress_percent}%
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-center align-middle">
                        <div className="flex justify-center items-center gap-3">
                          <button onClick={() => handleView(record)} className="px-4 py-2 text-base font-medium text-indigo-600 dark:text-indigo-400 bg-white/30 dark:bg-slate-800/30 backdrop-blur-md border border-slate-200/50 dark:border-slate-700/50 shadow-sm rounded-lg transition-all hover:bg-white/60 dark:hover:bg-slate-700/60">
                            查看
                          </button>
                          <button onClick={() => handleDeleteClick(record.id)} className="px-4 py-2 text-base font-medium text-red-600 dark:text-red-400 bg-white/30 dark:bg-slate-800/30 backdrop-blur-md border border-slate-200/50 dark:border-slate-700/50 shadow-sm rounded-lg transition-all hover:bg-white/60 dark:hover:bg-slate-700/60">
                            删除
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {displayRecords.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-6 py-12 text-center align-middle text-slate-500 dark:text-slate-400">
                        未找到开发档案
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
                
                {totalPages > 1 && (
                  <div className="flex items-center justify-center gap-4 p-4 border-t border-slate-200/60 dark:border-slate-700/60 bg-slate-50/30 dark:bg-slate-900/30 backdrop-blur-md">
                    <button 
                      onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                      className="px-4 py-2 rounded-lg text-sm font-medium bg-white/50 dark:bg-slate-800/50 border border-slate-200/50 dark:border-slate-700/50 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-white dark:hover:bg-slate-800 transition-colors"
                    >
                      上一页
                    </button>
                    <span className="text-sm font-medium text-slate-600 dark:text-slate-400">
                      第 {currentPage} 页 / 共 {totalPages} 页
                    </span>
                    <button 
                      onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                      disabled={currentPage === totalPages}
                      className="px-4 py-2 rounded-lg text-sm font-medium bg-white/50 dark:bg-slate-800/50 border border-slate-200/50 dark:border-slate-700/50 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-white dark:hover:bg-slate-800 transition-colors"
                    >
                      下一页
                    </button>
                  </div>
                )}
            </div>
          </div>
        </>
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center">
            <h3 className="text-lg font-bold text-slate-800 dark:text-white">新增开发档案</h3>
            <button
              onClick={() => {
                setIsFormOpen(false);
                resetForm();
              }}
              className="text-sm text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
            >
              返回列表
            </button>
          </div>
          <div className="p-6 space-y-8">
            {/* 基础信息 */}
            <section className="space-y-4">
              <h4 className="text-base md:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2"><span className="w-1.5 h-6 bg-indigo-500 rounded-full"></span>基础概况</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="col-span-1 md:col-span-2 lg:col-span-1">
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">产品图片</label>
                  <label className="flex flex-col items-center justify-center w-full aspect-square md:h-48 md:w-auto border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors overflow-hidden">
                    {imagePreview ? (
                      <img src={imagePreview} alt="Preview" className="w-full h-full object-contain p-2" />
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
                    <textarea maxLength={2000} 
                      value={fittingSummary}
                      onChange={e => setFittingSummary(e.target.value)}
                      rows={2}
                      className="w-full p-3 bg-slate-50/50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 outline-none resize-none transition-all focus:bg-white dark:focus:bg-slate-900"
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
                      <textarea maxLength={2000} 
                        value={record}
                        onChange={(e) => {
                          const newRecords = [...rectificationRecords];
                          newRecords[index] = e.target.value;
                          setRectificationRecords(newRecords);
                        }}
                        placeholder="输入退货分析与整改措施..."
                        rows={2}
                        className="flex-1 p-3 bg-slate-50/50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 outline-none resize-none transition-all focus:bg-white dark:focus:bg-slate-900"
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
              )}

            </section>

            {/* 材料清单 */}
            <section className="space-y-4">
              <div className="flex justify-between items-end">
                <h4 className="text-base md:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2"><span className="w-1.5 h-6 bg-blue-500 rounded-full"></span>BOM 核心材料清单</h4>
                <div className="text-right">
                  <span className="text-sm text-slate-500 dark:text-slate-400 mr-2">预估出厂价:</span>
                  <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono">
                    ¥{factoryPrice.toFixed(4)}
                  </span>
                </div>
              </div>
              <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
                    <thead className="bg-slate-50 dark:bg-slate-800/50">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 dark:text-slate-400">部位</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 dark:text-slate-400">SKU</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 dark:text-slate-400">名称</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 dark:text-slate-400">厂家</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 w-24">价格</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 w-20">计量单位</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 w-24">单双用量</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-900">
                      {MATERIAL_CATEGORIES.map(cat => (
                        <tr key={cat}>
                          <td className="px-4 py-2 whitespace-nowrap text-sm font-medium text-slate-700 dark:text-slate-300 bg-slate-50/50 dark:bg-slate-800/20">
                            {cat}
                          </td>
                          <td className="px-4 py-2">
                            <input
                              type="text"
                              value={materials[cat].sku}
                              onChange={(e) => handleMaterialChange(cat, 'sku', e.target.value)}
                              className="w-full px-2 py-1 text-sm border border-slate-200 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-transparent"
                            />
                          </td>
                          <td className="px-4 py-2">
                            <input
                              type="text"
                              value={materials[cat].name}
                              onChange={(e) => handleMaterialChange(cat, 'name', e.target.value)}
                              className="w-full px-2 py-1 text-sm border border-slate-200 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-transparent"
                            />
                          </td>
                          <td className="px-4 py-2">
                            <input
                              type="text"
                              value={materials[cat].supplier}
                              onChange={(e) => handleMaterialChange(cat, 'supplier', e.target.value)}
                              className="w-full px-2 py-1 text-sm border border-slate-200 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-transparent"
                            />
                          </td>
                          <td className="px-4 py-2">
                            <input
                              type="number"
                              min="0"
                              step="0.0001"
                              value={materials[cat].price}
                              onChange={(e) => handleMaterialChange(cat, 'price', e.target.value)}
                              className="w-full px-2 py-1 text-sm border border-slate-200 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-transparent"
                            />
                          </td>
                          <td className="px-4 py-2">
                            <input
                              type="text"
                              value={materials[cat].unit}
                              onChange={(e) => handleMaterialChange(cat, 'unit', e.target.value)}
                              className="w-full px-2 py-1 text-sm border border-slate-200 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-transparent"
                            />
                          </td>
                          <td className="px-4 py-2">
                            <input
                              type="number"
                              min="0"
                              step="0.0001"
                              value={materials[cat].quantity}
                              onChange={(e) => handleMaterialChange(cat, 'quantity', e.target.value)}
                              className="w-full px-2 py-1 text-sm border border-slate-200 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-transparent"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>

            {/* 开发进度 */}
            <section className="space-y-4">
              <div className="flex justify-between items-center">
                <h4 className="text-base md:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2"><span className="w-1.5 h-6 bg-emerald-500 rounded-full"></span>开发流程节点</h4>
                <div className="flex items-center gap-3 bg-slate-50 dark:bg-slate-800 px-4 py-2 rounded-lg">
                  <span className="text-sm text-slate-500 dark:text-slate-400">总进度:</span>
                  <div className="w-32 h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-emerald-500 rounded-full transition-all duration-500" 
                      style={{ width: `${progressPercent || 0}%` }}
                    />
                  </div>
                  <span className="text-sm font-bold text-slate-700 dark:text-slate-300">{progressPercent}%</span>
                </div>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
                {PHASES.map((phase, index) => {
                  const isLocked = index > 0 && phases[PHASES[index - 1]].status !== '已完成';
                  return (
                  <div key={phase} className={`p-5 rounded-2xl border transition-all ${isLocked ? 'border-slate-100 dark:border-slate-800/30 bg-slate-50/50 dark:bg-slate-900/30 opacity-60' : 'border-slate-200/60 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 shadow-sm hover:shadow-md'} space-y-4`}>
                    <div className="font-medium text-slate-800 dark:text-slate-200 flex items-center gap-2">
                      {phase}
                      {isLocked && <span className="text-xs text-slate-400 font-normal">🔒 锁定</span>}
                    </div>
                    <div className="space-y-2">
                      {['未开始', '进行中', '已完成'].map(status => (
                        <label key={status} className={`flex items-center gap-2 group ${isLocked ? 'cursor-not-allowed' : 'cursor-pointer'}`}>
                          <input 
                            type="radio" 
                            name={`phase-${phase}`}
                            value={status}
                            checked={phases[phase].status === status}
                            onChange={() => !isLocked && handlePhaseChange(phase, status as any)}
                            disabled={isLocked}
                            className="hidden"
                          />
                          <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                            phases[phase].status === status 
                              ? (status === '已完成' ? 'border-emerald-500 bg-emerald-500' : 
                                 status === '进行中' ? 'border-blue-500 bg-blue-500' : 'border-slate-400 bg-slate-400')
                              : (isLocked ? 'border-slate-200 dark:border-slate-700' : 'border-slate-300 dark:border-slate-600')
                          }`}>
                            {phases[phase].status === status && <div className={`w-1.5 h-1.5 bg-white rounded-full ${isLocked ? 'opacity-50' : ''}`} />}
                          </div>
                          <span className={`text-sm ${
                            phases[phase].status === status 
                              ? (status === '已完成' ? 'text-emerald-700 dark:text-emerald-400' : 
                                 status === '进行中' ? 'text-blue-700 dark:text-blue-400' : 'text-slate-700 dark:text-slate-300')
                              : `text-slate-500 dark:text-slate-400 ${!isLocked ? 'group-hover:text-slate-700 dark:group-hover:text-slate-300' : ''}`
                          }`}>
                            {status}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                )})}
              </div>
            </section>
            
            <div className="flex justify-end pt-4">
              <button
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="flex items-center gap-2 px-8 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl hover:from-indigo-700 hover:to-purple-700 transition-all shadow-md hover:shadow-lg disabled:opacity-50 transform hover:-translate-y-0.5 font-medium"
              >
                {isSubmitting ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  <Save className="h-5 w-5" />
                )}
                <span className="font-medium">保存开发档案</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteConfirmId && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-xl w-full max-w-sm p-6 overflow-hidden">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">确认删除</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">您确定要删除这份新品开发档案吗？此操作无法撤销。</p>
            <div className="flex justify-center items-center gap-3">
              <button 
                onClick={() => setDeleteConfirmId(null)}
                className="px-4 py-2 bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300 rounded-lg text-sm hover:bg-slate-200 dark:hover:bg-slate-600"
              >
                取消
              </button>
              <button 
                onClick={confirmDelete}
                disabled={deleteCountdown > 0}
                className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed min-w-[80px]"
              >
                {deleteCountdown > 0 ? `请稍候 (${deleteCountdown}s)` : '确认删除'}
              </button>
            </div>
          </div>
        </div>
      )}


      {/* 悬浮预览图 */}
      {previewImage && !fullscreenImage && (
        <div 
          className="fixed z-[90] pointer-events-none rounded-xl shadow-2xl border border-white/20 dark:border-slate-700/50 overflow-hidden bg-white/80 dark:bg-slate-900/80 backdrop-blur-md"
          style={{ 
            left: previewImage.x + 20 + 240 > window.innerWidth ? previewImage.x - 260 : previewImage.x + 20, 
            top: previewImage.y + 20 + 240 > window.innerHeight ? previewImage.y - 260 : previewImage.y + 20,
            width: '240px',
            height: '240px'
          }}
        >
          <img src={previewImage.url} alt="Preview" className="w-full h-full object-cover" />
        </div>
      )}

      {/* 点击全屏看图 */}
      {fullscreenImage && (
        <div 
          className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/90 backdrop-blur-xl cursor-zoom-out p-4 md:p-8"
          onClick={() => setFullscreenImage(null)}
        >
          <img src={fullscreenImage} alt="Fullscreen" className="max-w-full max-h-full object-contain rounded-2xl shadow-2xl" />
          <div className="absolute top-6 right-6 text-white/50 hover:text-white bg-black/40 hover:bg-black/60 p-3 rounded-full backdrop-blur-md transition-all">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </div>
        </div>
      )}

    </div>
  );
}