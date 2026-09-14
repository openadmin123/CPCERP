/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { ShieldAlert, Search, Trash2, Calendar, User, Eye, Terminal , Loader2 } from 'lucide-react';
import api from '../api';
import { AuditLog, User as UserType } from '../types';
import ConfirmModal from './ConfirmModal';

interface LogsModuleProps {
  currentUser: UserType;
}

export default function LogsModule({ currentUser }: LogsModuleProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [search, setSearch] = useState('');
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);

  useEffect(() => {
    loadLogs();
  }, []);

  const loadLogs = async () => {
    try {
      const res = await api.get('/logs');
      setLogs(res.data);
    } catch (err) {
      console.error("Failed to fetch logs", err);
    } finally { setIsLoading(false); }
  };

  const handleClear = () => {
    if (currentUser.role !== 'admin') {
      setShowErrorModal(true);
      return;
    }
    setShowConfirmModal(true);
  };

  const executeClear = async () => {
    try {
      await api.delete('/logs');
      await api.post('/logs', {
        username: currentUser.username,
        role: currentUser.role,
        action: '清理审计日志',
        details: `${currentUser.name} 强制清空了历史操作审计日志。`
      });
      await loadLogs();
      setShowConfirmModal(false);
    } catch (err) {
      console.error("Failed to clear logs", err);
    }
  };

  const filteredLogs = logs.filter(l => 
    l.username.toLowerCase().includes(search.toLowerCase()) ||
    l.action.toLowerCase().includes(search.toLowerCase()) ||
    l.details.toLowerCase().includes(search.toLowerCase()) ||
    l.ip.toLowerCase().includes(search.toLowerCase())
  );

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(30);

  const totalPages = Math.ceil(filteredLogs.length / itemsPerPage);
  const paginatedLogs = filteredLogs.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [search, itemsPerPage]);

  useEffect(() => {
    if (filteredLogs.length > 0 && paginatedLogs.length === 0 && currentPage > 1) {
      setCurrentPage(prev => prev - 1);
    }
  }, [filteredLogs.length, paginatedLogs.length, currentPage]);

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

      {/* Description header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-xl md:text-2xl font-bold tracking-tight text-slate-800 dark:text-white flex items-center gap-2">
            <Terminal className="h-6 w-6 text-indigo-500" />
            车间审计与核心操作日志 (Audit Logs)
          </h2>
          <p className="text-xs md:text-sm text-slate-500 dark:text-slate-400">
            全生命周期自动追责刻录，包含用户系统登入时间、代理IP、配方改写、单据编制事件，杜绝工厂账目推诿。
          </p>
        </div>

        {currentUser.role === 'admin' && (
          <button
            onClick={handleClear}
            className="flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-950 px-4 py-2.5 text-xs md:text-sm font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/20 shadow-xs transition-all cursor-pointer font-sans"
          >
            <Trash2 className="h-4 w-4" />
            销毁全部审计印记
          </button>
        )}
      </div>

      {/* Query panel */}
      <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div className="relative w-full sm:max-w-xs">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
            <Search className="h-4 w-4" />
          </span>
          <input
            id="log-search-input"
            type="text"
            placeholder="在日志详情、员工名称或IP中过滤..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-900/50 py-2.5 pl-9 pr-4 text-xs md:text-sm text-slate-800 dark:text-white placeholder:text-slate-400 focus:outline-hidden"
          />
        </div>

        <div className="text-xs text-slate-400 bg-slate-100/50 dark:bg-slate-900/80 rounded-lg px-3 py-1.5 flex items-center gap-2 border border-slate-100 dark:border-slate-800">
          <span>共记录 <b>{logs.length}</b> 条操作轨迹</span>
        </div>
      </div>

      {/* Real-time terminal log viewer */}
      <div className="rounded-2xl bg-slate-950 p-5 shadow-inner border border-slate-900 font-mono text-xs overflow-hidden">
        <div className="flex justify-between items-center text-[10px] text-slate-500 pb-3 mb-3 border-b border-slate-900">
          <span>🖥️ LOGS AUDIT SHELL v2.0 - SECURE PROTOCOL ACTIVE</span>
          <span>● OPERATIONAL LEDGER</span>
        </div>

        {filteredLogs.length === 0 ? (
          <div className="text-center py-20 text-slate-600">
            &gt; SYSTEM_LEDGER: NO AUDIT RECORDS MATCH THE QUERY
          </div>
        ) : (
          <div className="space-y-3.5 max-h-[500px] overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-slate-800">
            {paginatedLogs.map((log) => (
              <div id={`log-item-${log.id}`} key={log.id} className="flex gap-4 items-start even:bg-slate-900/50 hover:bg-slate-800/60 p-2 rounded-lg transition-colors leading-relaxed">
                <span className="text-slate-500 flex-shrink-0 select-none">[{new Date(log.timestamp).toLocaleTimeString('zh-CN', { timeZone: 'Asia/Shanghai' })}]</span>
                <span className="text-cyan-400 flex-shrink-0 select-none">@{log.username} ({log.role.toUpperCase()})</span>
                <span className="text-slate-500 font-bold flex-shrink-0 select-none">IP:{log.ip}</span>
                <div className="flex-1">
                  <span className="text-amber-400 font-bold mr-2">&gt; [{log.action}]</span>
                  <span className="text-slate-300">{log.details}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pagination Controls */}
      {filteredLogs.length > 0 && (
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
              （共 <span className="font-bold">{filteredLogs.length}</span> 条记录）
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

      <ConfirmModal
        isOpen={showConfirmModal}
        title="安全警告"
        message="🚨 确定要清空系统中积攒的所有系统审计日志吗？清空后将无法查证。"
        onConfirm={executeClear}
        onCancel={() => setShowConfirmModal(false)}
        confirmText="清空日志"
        isDanger={true}
      />
      <ConfirmModal
        isOpen={showErrorModal}
        title="权限不足"
        message="⚠️ 操作受拦截：只有车间厂长(管理员)有权限销毁审计印记！"
        onConfirm={() => setShowErrorModal(false)}
        onCancel={() => setShowErrorModal(false)}
        confirmText="我知道了"
        cancelText="关闭"
      />
    </div>
  );
}
