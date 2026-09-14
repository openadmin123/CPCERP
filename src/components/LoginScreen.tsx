/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { KeyRound, User, ChevronRight, Lock, Eye, EyeOff } from 'lucide-react';
import { Turnstile } from '@marsidev/react-turnstile';
import api from '../api';
import { User as UserType } from '../types';

interface LoginScreenProps {
  onLoginSuccess: (user: UserType) => void;
  theme: 'light' | 'dark';
}

export default function LoginScreen({ onLoginSuccess, theme }: LoginScreenProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !password) {
      setError('请输入完整的账号和密码');
      return;
    }

    if (failedAttempts >= 3 && !turnstileToken) {
      setError('请先完成人机验证');
      return;
    }

    try {
      const res = await api.post('/auth/login', { username, password, turnstileToken });
      const foundUser = res.data;
      setError('');
      setFailedAttempts(0);
      
      // Log audit with token explicitly since localStorage isn't updated yet
      await api.post('/logs', {
        username: foundUser.username,
        role: foundUser.role,
        action: '用户登录',
        details: `员工 ${foundUser.name} 登录了系统`
      }, {
        headers: {
          Authorization: `Bearer ${foundUser.token || foundUser.id}`
        }
      }).catch(err => console.error("Failed to log login action:", err));
      
      onLoginSuccess(foundUser);
    } catch (err: any) {
      setError(err.response?.data?.error || '登录失败，请检查账号密码');
      setFailedAttempts(prev => prev + 1);
      setTurnstileToken(null);
    }
  };



  return (
    <div className="flex min-h-screen items-center justify-center p-4 bg-radial from-slate-100 to-slate-200 dark:from-slate-900 dark:to-slate-950 transition-colors duration-300">
      <div 
        id="login-card"
        className="w-full max-w-md overflow-hidden rounded-3xl bg-white/75 dark:bg-slate-900/75 border border-white/30 dark:border-slate-800/50 backdrop-blur-2xl shadow-2xl transition-all duration-300 transform hover:scale-[1.01]"
      >
        {/* Banner/Header */}
        <div className="relative p-8 pb-4 text-center bg-gradient-to-br from-indigo-500/10 via-purple-500/10 to-pink-500/10 border-b border-white/20 dark:border-slate-800/30">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-xl shadow-indigo-600/30 dark:shadow-indigo-900/40">
            <KeyRound className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-800 dark:text-white">
            鞋类算料与采购微型ERP
          </h1>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            物料核算 • BOM配料 • 自动算料 • 一键采购
          </p>
        </div>

        {/* Content Form */}
        <form onSubmit={handleLogin} className="p-8 space-y-5">
          {error && (
            <div id="login-error" className="p-3 text-xs md:text-sm font-medium text-rose-600 bg-rose-50 dark:bg-rose-950/30 dark:text-rose-400 rounded-xl border border-rose-200/50 dark:border-rose-900/50 animate-pulse text-center">
              ⚠️ {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              用户账号
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                <User className="h-4 w-4" />
              </span>
              <input
                id="username-input"
                type="text"
                placeholder="请输入用户名"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-950/50 py-3 pl-10 pr-4 text-sm text-slate-800 dark:text-white placeholder:text-slate-400 focus:border-indigo-500 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 dark:focus:ring-indigo-500/10 transition-all font-sans"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              安全密码
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                <Lock className="h-4 w-4" />
              </span>
              <input
                id="password-input"
                type={showPassword ? 'text' : 'password'}
                placeholder="请输入登录密码"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-950/50 py-3 pl-10 pr-10 text-sm text-slate-800 dark:text-white placeholder:text-slate-400 focus:border-indigo-500 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 dark:focus:ring-indigo-500/10 transition-all font-sans"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-indigo-500 cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {failedAttempts >= 3 && (
            <div className="flex justify-center my-3">
              <Turnstile
                siteKey={import.meta.env.VITE_TURNSTILE_SITE_KEY}
                onSuccess={(token) => {
                  setTurnstileToken(token);
                  setError('');
                }}
              />
            </div>
          )}

          <button
            id="login-submit"
            type="submit"
            className="group flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 hover:bg-indigo-500 hover:shadow-indigo-500/30 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 dark:focus:ring-offset-slate-950 transition-all font-sans cursor-pointer"
          >
            登 录
            <ChevronRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
          </button>
        </form>
      </div>
    </div>
  );
}
