import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ErrorListModalProps {
  isOpen: boolean;
  errors: string[];
  onClose: () => void;
  title?: string;
}

export default function ErrorListModal({ isOpen, errors, onClose, title = "批量导入数据校验失败" }: ErrorListModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[250] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm shadow-2xl">
      <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 shadow-xl border border-rose-100 dark:border-rose-900/30 flex flex-col max-h-[80vh]">
        <div className="flex justify-between items-center px-6 py-4 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-rose-100 dark:bg-rose-900/40 rounded-xl">
              <AlertTriangle className="h-5 w-5 text-rose-600 dark:text-rose-400" />
            </div>
            <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">{title}</h3>
          </div>
          <button onClick={onClose} className="p-1 sm:p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>
        
        <div className="p-6 overflow-y-auto">
          <div className="text-sm text-slate-600 dark:text-slate-300 mb-4 font-semibold">
            系统共拦截了 <span className="text-rose-600 dark:text-rose-400 font-bold">{errors.length}</span> 处严重校验异常，请根据以下提示核对您的文件数据并修正：
          </div>
          <div className="bg-rose-50 dark:bg-rose-950/20 rounded-xl p-4 border border-rose-100 dark:border-rose-900/30">
            <ul className="space-y-2 text-xs text-rose-600 dark:text-rose-400 font-mono">
              {errors.map((err, i) => (
                <li key={i} className="flex gap-2">
                  <span className="shrink-0 font-bold opacity-50">#{i + 1}</span>
                  <span className="break-words">{err}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        
        <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 flex justify-end shrink-0 bg-slate-50 dark:bg-slate-900/50 rounded-b-2xl">
          <button
            onClick={onClose}
            className="rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 px-6 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-300 transition-colors shadow-sm cursor-pointer"
          >
            我知道了，前往修改
          </button>
        </div>
      </div>
    </div>
  );
}
