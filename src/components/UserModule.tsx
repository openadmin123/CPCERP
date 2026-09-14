/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Users, ShieldAlert, Key, UserCheck, Plus, UserPlus, Eye, EyeOff , Loader2 } from 'lucide-react';
import api from '../api';
import { User, UserRole } from '../types';
import ConfirmModal from './ConfirmModal';

interface UserModuleProps {
  currentUser: User;
}

export default function UserModule({ currentUser }: UserModuleProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [users, setUsers] = useState<User[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newConfirmPassword, setNewConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showNewConfirmPassword, setShowNewConfirmPassword] = useState(false);
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('buyer');
  
  const [selectedUserForPasswordChange, setSelectedUserForPasswordChange] = useState<User | null>(null);
  const [newPasswordForSelected, setNewPasswordForSelected] = useState('');
  const [confirmPasswordForSelected, setConfirmPasswordForSelected] = useState('');
  const [showPasswordForSelected, setShowPasswordForSelected] = useState(false);
  const [showConfirmPasswordForSelected, setShowConfirmPasswordForSelected] = useState(false);

  const [message, setMessage] = useState({ text: '', type: '' });
  
  const [confirmUnsavedModalOpen, setConfirmUnsavedModalOpen] = useState(false);
  const [closeTarget, setCloseTarget] = useState<'add' | 'password' | null>(null);

  useEffect(() => {
    refreshUsersList();
  }, []);

  const refreshUsersList = async () => {
    try {
      const res = await api.get('/users');
      setUsers(res.data);
    } catch (err) {
      console.error('Failed to load users:', err);
    } finally { setIsLoading(false); }
  };

  const showToast = (text: string, type: 'success' | 'err') => {
    setMessage({ text, type });
    setTimeout(() => setMessage({ text: '', type: '' }), 4000);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (currentUser.role !== 'admin') {
      showToast('操作拦截：只有管理员可以创建新用户', 'err');
      return;
    }
    
    if (!newUsername || !newPassword || !newName || !newConfirmPassword) {
      showToast('请将表单项填写完整', 'err');
      return;
    }

    if (newPassword !== newConfirmPassword) {
      showToast('两次输入的密码不一致', 'err');
      return;
    }

    try {
      await api.post('/users', {
        username: newUsername,
        password: newPassword,
        name: newName,
        role: newRole
      });
      
      await api.post('/logs', {
        username: currentUser.username, 
        role: currentUser.role, 
        action: '创建新用户', 
        details: `管理员 ${currentUser.name} 注册了新用户：${newName} (${newRole === 'admin' ? '管理员' : '采购员'})`
      }).catch(err => console.error("Log error", err));

      showToast(`员工 ${newName} 账户创建成功！`, 'success');
      setShowAddModal(false);
      setNewUsername('');
      setNewPassword('');
      setNewConfirmPassword('');
      setShowNewPassword(false);
      setShowNewConfirmPassword(false);
      setNewName('');
      refreshUsersList();
    } catch (err: any) {
      showToast(err.response?.data?.error || err.message || '注册失败', 'err');
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserForPasswordChange) return;

    if (currentUser.role !== 'admin' && currentUser.id !== selectedUserForPasswordChange.id) {
      showToast('出于安全性考虑，您只能修改自己的密码或由管理员重置', 'err');
      return;
    }

    if (!newPasswordForSelected || !confirmPasswordForSelected) {
      showToast('新密码不能为空', 'err');
      return;
    }

    if (newPasswordForSelected !== confirmPasswordForSelected) {
      showToast('两次输入的密码不一致', 'err');
      return;
    }

    try {
      await api.put(`/users/${selectedUserForPasswordChange.id}/password`, {
        password: newPasswordForSelected
      });

      await api.post('/logs', {
        username: currentUser.username,
        role: currentUser.role,
        action: '修改用户密码',
        details: `${currentUser.name} 修改/重置了用户 ${selectedUserForPasswordChange.name} 的密码`
      }).catch(err => console.error("Log error", err));

      showToast(`用户 ${selectedUserForPasswordChange.name} 的安全密码修改成功！`, 'success');
      setSelectedUserForPasswordChange(null);
      setNewPasswordForSelected('');
      setConfirmPasswordForSelected('');
      setShowPasswordForSelected(false);
      setShowConfirmPasswordForSelected(false);
      refreshUsersList();
    } catch (err: any) {
      showToast(err.response?.data?.error || '重置密码失败', 'err');
    }
  };

  const handleCloseAdd = () => {
    const hasData = newUsername || newPassword || newName;
    if (hasData) {
      setCloseTarget('add');
      setConfirmUnsavedModalOpen(true);
    } else {
      setShowAddModal(false);
    }
  };

  const handleClosePassword = () => {
    const hasData = newPasswordForSelected;
    if (hasData) {
      setCloseTarget('password');
      setConfirmUnsavedModalOpen(true);
    } else {
      setSelectedUserForPasswordChange(null);
    }
  };

  const executeClose = () => {
    if (closeTarget === 'add') {
      setShowAddModal(false);
    } else if (closeTarget === 'password') {
      setSelectedUserForPasswordChange(null);
    }
    setConfirmUnsavedModalOpen(false);
    setCloseTarget(null);
  };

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

      {/* Intro & Cards */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-xl md:text-2xl font-bold tracking-tight text-slate-800 dark:text-white flex items-center gap-2">
            <Users className="h-6 w-6 text-indigo-500" />
            系统用户与安全权限
          </h2>
          <p className="text-xs md:text-sm text-slate-500 dark:text-slate-400">
            规范车间操作等级，支持自主密码校改与采购追责管理。
          </p>
        </div>

        {currentUser.role === 'admin' && (
          <button
            id="btn-add-user"
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2.5 text-xs md:text-sm font-semibold text-white shadow-md shadow-indigo-600/10 transition-all cursor-pointer"
          >
            <UserPlus className="h-4 w-4" />
            注册新采购层级
          </button>
        )}
      </div>

      {/* Grid container */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Main User List Table */}
        <div className="md:col-span-2 rounded-2xl bg-white/70 dark:bg-slate-900/60 border border-white/20 dark:border-slate-800/50 backdrop-blur-md shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-950/20">
            <span className="text-sm font-semibold text-slate-800 dark:text-white">在册职员列表</span>
            <span className="rounded-full bg-indigo-100 dark:bg-indigo-950/50 px-2 py-0.5 text-xs text-indigo-700 dark:text-indigo-300 font-bold">
              共 {users.length} 名
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs md:text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 font-medium">
                  <th className="p-3">姓名</th>
                  <th className="p-3">账号</th>
                  <th className="p-3">安全角色</th>
                  <th className="p-3">注册时间</th>
                  <th className="p-3 text-right">安全配置</th>
                </tr>
              </thead>
              <tbody className="divide-y border-b border-slate-50 dark:border-slate-700/80 divide-slate-50 dark:divide-slate-700/80 text-slate-600 dark:text-slate-300">
                {users.map((u) => (
                  <tr key={u.id} className="even:bg-slate-50/40 dark:even:bg-slate-800/20 hover:bg-indigo-50/60 dark:hover:bg-indigo-900/30 transition-colors">
                    <td className="p-3 font-semibold text-slate-800 dark:text-white flex items-center gap-1.5">
                      <div className="h-7 w-7 rounded-lg bg-indigo-50 dark:bg-slate-800 flex items-center justify-center text-indigo-600 dark:text-indigo-400 font-bold text-xs">
                        {u.name.substring(0, 1)}
                      </div>
                      {u.name}
                    </td>
                    <td className="p-3 font-mono">{u.username}</td>
                    <td className="p-3">
                      {u.role === 'admin' ? (
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-rose-50 dark:bg-rose-950/20 px-2 py-1 text-xs text-rose-600 dark:text-rose-400 font-medium">
                          管理员 (Admin)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-sky-50 dark:bg-sky-950/20 px-2 py-1 text-xs text-sky-600 dark:text-sky-400 font-medium">
                          采购职员 (Buyer)
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-slate-400 font-mono text-[11px]">
                      {new Date(u.createdAt).toLocaleDateString('zh-CN', { timeZone: 'Asia/Shanghai' })}
                    </td>
                    <td className="p-3 text-right">
                      {(currentUser.role === 'admin' || currentUser.id === u.id) ? (
                        <button
                          onClick={() => setSelectedUserForPasswordChange(u)}
                          className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Key className="h-3.5 w-3.5" />
                          重置密码
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400 select-none">不允许越权</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Permissions & Security Help Card */}
        <div className="space-y-4">
          <div className="rounded-2xl bg-white/70 dark:bg-slate-900/60 border border-white/20 dark:border-slate-800/50 backdrop-blur-md p-5 shadow-sm">
            <h3 className="text-sm font-bold text-slate-800 dark:text-white flex items-center gap-1.5 border-b border-slate-100 dark:border-slate-800 pb-3 mb-4">
              <ShieldAlert className="h-4.5 w-4.5 text-amber-500" />
              微ERP权限树划分说明
            </h3>
            
            <div className="space-y-4 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              <div>
                <p className="font-semibold text-slate-800 dark:text-slate-200">1. 车间厂长 (管理员角色)</p>
                <p className="mt-1">拥有一切管理操作。可创建采购账号，重置所有人密码；添加删除物料与产品工艺；更改任何订单状态。</p>
              </div>

              <div>
                <p className="font-semibold text-slate-800 dark:text-slate-200">2. 外部采购执行/买家 (操作员</p>
                <p className="mt-1">专注于核心算料环节。不能硬性删除物料/产品 (防止错乱)；仅可对采购计划书进行采购中或完成状态的更新。密码修改仅支持本级密码校对。</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Modals 1: Create user (Admin Only) */}
      {showAddModal && currentUser.role === 'admin' && (
        <div id="add-user-modal" className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 p-6 shadow-xl border border-slate-100 dark:border-slate-800">
            <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-3 mb-4">
              <h3 className="text-base font-bold text-slate-800 dark:text-white flex items-center gap-2">
                <UserCheck className="h-5 w-5 text-indigo-500" />
                注册新采购层级账号
              </h3>
              <button onClick={handleCloseAdd} className="text-slate-400 hover:text-slate-600 text-lg cursor-pointer">×</button>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-300">
                  职员姓名 (如：王五)
                </label>
                <input
                  type="text"
                  placeholder="请输入姓名"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 p-2 text-sm bg-white dark:bg-slate-950 text-slate-800 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-300">
                  登录账号 (拼音/英文)
                </label>
                <input
                  type="text"
                  placeholder="如：buyer2"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 p-2 text-sm bg-white dark:bg-slate-950 text-slate-800 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-300">
                  初始极简密码
                </label>
                <div className="relative">
                  <input
                    type={showNewPassword ? "text" : "password"}
                    placeholder="请输入安全密码"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 p-2 pr-10 text-sm bg-white dark:bg-slate-950 text-slate-800 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-indigo-500 cursor-pointer"
                  >
                    {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-300">
                  确认密码
                </label>
                <div className="relative">
                  <input
                    type={showNewConfirmPassword ? "text" : "password"}
                    placeholder="请再次填写密码以确认"
                    value={newConfirmPassword}
                    onChange={(e) => setNewConfirmPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 p-2 pr-10 text-sm bg-white dark:bg-slate-950 text-slate-800 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewConfirmPassword(!showNewConfirmPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-indigo-500 cursor-pointer"
                  >
                    {showNewConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-300">
                  角色阶级选择
                </label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as UserRole)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 p-2 text-sm bg-white dark:bg-slate-950 text-slate-800 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                >
                  <option value="buyer">采购执行官 (Buyer)</option>
                  <option value="admin">厂长级高层 (Admin)</option>
                </select>
              </div>

              <div className="flex gap-3 justify-end pt-3">
                <button
                  type="button"
                  onClick={handleCloseAdd}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 px-4 py-2 text-xs font-medium text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-950 cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 shadow-md cursor-pointer"
                >
                  注册入网
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modals 2: Reset Password */}
      {selectedUserForPasswordChange && (
        <div id="reset-password-modal" className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 p-6 shadow-xl border border-slate-100 dark:border-slate-800">
            <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-3 mb-4">
              <h3 className="text-base font-bold text-slate-800 dark:text-white flex items-center gap-2">
                <Key className="h-5 w-5 text-indigo-500" />
                重置用户密码: {selectedUserForPasswordChange.name}
              </h3>
              <button onClick={handleClosePassword} className="text-slate-400 hover:text-slate-600 text-lg cursor-pointer">×</button>
            </div>

            <form onSubmit={handleUpdatePassword} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-300">
                  设置最新密码
                </label>
                <div className="relative">
                  <input
                    type={showPasswordForSelected ? "text" : "password"}
                    placeholder="请输入新安全密码"
                    value={newPasswordForSelected}
                    onChange={(e) => setNewPasswordForSelected(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 p-2 pr-10 text-sm bg-white dark:bg-slate-950 text-slate-800 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasswordForSelected(!showPasswordForSelected)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-indigo-500 cursor-pointer"
                  >
                    {showPasswordForSelected ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-300">
                  确认密码
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPasswordForSelected ? "text" : "password"}
                    placeholder="请再次确认新密码"
                    value={confirmPasswordForSelected}
                    onChange={(e) => setConfirmPasswordForSelected(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 p-2 pr-10 text-sm bg-white dark:bg-slate-950 text-slate-800 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPasswordForSelected(!showConfirmPasswordForSelected)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-indigo-500 cursor-pointer"
                  >
                    {showConfirmPasswordForSelected ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="flex gap-3 justify-end pt-3">
                <button
                  type="button"
                  onClick={handleClosePassword}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 px-4 py-2 text-xs font-medium text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-950 cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 shadow-md cursor-pointer"
                >
                  重置加密密码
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
        onConfirm={executeClose}
        onCancel={() => {
          setConfirmUnsavedModalOpen(false);
          setCloseTarget(null);
        }}
        confirmText="确定关闭"
      />
    </div>
  );
}
