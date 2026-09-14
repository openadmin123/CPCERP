/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  LogOut, Sun, Moon, Package, Layers, Calculator, 
  ClipboardList, Users, Terminal, User, Factory, Layout, Menu, X, Send 
, Wand2} from 'lucide-react';

import api from './api';
import { User as UserType } from './types';

// Importing Custom Views
import LoginScreen from './components/LoginScreen';
import MaterialModule from './components/MaterialModule';
import ProductModule from './components/ProductModule';
import PurchasingModule from './components/PurchasingModule';
import StatusModule from './components/StatusModule';
import UserModule from './components/UserModule';
import LogsModule from './components/LogsModule';
import PlmModule from './components/PlmModule';
import DashboardModule from './components/DashboardModule';
import OutboundModule from './components/OutboundModule';

export default function App() {
  const [currentUser, setCurrentUser] = useState<UserType | null>(() => {
    const saved = localStorage.getItem('erp_logged_in_user');
    return saved ? JSON.parse(saved) : null;
  });

  const [activeTab, setActiveTab] = useState<string>('materials');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('erp_theme');
    return (saved as 'light' | 'dark') || 'light';
  });

  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Sync dark class on page root is highly compatible with tailwind dark variants
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('erp_theme', theme);
  }, [theme]);

  const handleLoginSuccess = (user: UserType) => {
    setCurrentUser(user);
    localStorage.setItem('erp_logged_in_user', JSON.stringify(user));
  };

  const handleLogout = async () => {
    if (currentUser) {
      await api.post('/logs', {
        username: currentUser.username,
        role: currentUser.role,
        action: '用户登出',
        details: `员工 ${currentUser.name} 登出了系统`
      }).catch(err => console.error(err));
    }
    setCurrentUser(null);
    localStorage.removeItem('erp_logged_in_user');
  };

  const toggleTheme = () => {
    setTheme(prev => prev === 'light' ? 'dark' : 'light');
  };

  if (!currentUser) {
    return <LoginScreen onLoginSuccess={handleLoginSuccess} theme={theme} />;
  }

  // ERP Sidebar Option List
  const TAB_ITEMS = [
    { id: 'dashboard', label: '数据分析', icon: Layout, component: DashboardModule },
    { id: 'plm', label: '新品开发', icon: Wand2, component: PlmModule },
    { id: 'materials', label: '材物料库', icon: Package, component: MaterialModule },
    { id: 'products', label: '成品款式', icon: Layers, component: ProductModule },
    { id: 'purchasing', label: '算料采购', icon: Calculator, component: PurchasingModule },
    { id: 'status', label: '采购跟进', icon: ClipboardList, component: StatusModule },
    { id: 'outbound', label: '出库功能', icon: Send, component: OutboundModule },
    { id: 'users', label: '用户安全', icon: Users, component: UserModule },
    { id: 'logs', label: '操作日志', icon: Terminal, component: LogsModule },
  ];

  // Render active view type-safely to comply with distinct parameter requirements
  const renderActiveModule = () => {
    switch (activeTab) {
      case 'dashboard':
        return <DashboardModule />;
      case 'plm':
        return <PlmModule />;
      case 'materials':
        return <MaterialModule currentUser={currentUser} />;
      case 'products':
        return <ProductModule currentUser={currentUser} />;
      case 'purchasing':
        return <PurchasingModule currentUser={currentUser} onNavigateToPOs={() => setActiveTab('status')} />;
      case 'status':
        return <StatusModule currentUser={currentUser} />;
      case 'outbound':
        return <OutboundModule currentUser={currentUser} />;
      case 'users':
        return <UserModule currentUser={currentUser} />;
      case 'logs':
        return <LogsModule currentUser={currentUser} />;
      default:
        return <MaterialModule currentUser={currentUser} />;
    }
  };

  return (
    <div id="erp-wrapper" className="min-h-screen font-sans flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 transition-colors duration-300">
      
      {/* Header Bar */}
      <header id="erp-header" className="sticky top-0 z-40 bg-white/75 dark:bg-slate-900/75 backdrop-blur-xl border-b border-slate-200/50 dark:border-slate-800/40 px-4 md:px-6 py-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          {/* Mobile menu Toggle */}
          <button 
            type="button" 
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="md:hidden text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 p-1.5 rounded-lg cursor-pointer"
          >
            {sidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          {/* Logo Brand area */}
          <div className="flex items-center gap-2">
            <div className="rounded-xl bg-indigo-600 p-2 text-white shadow-md shadow-indigo-600/10">
              <Factory className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-sm font-black md:text-base tracking-tight dark:text-white">鞋业算料微型ERP系统</h1>
              <p className="text-[10px] text-slate-400 font-medium">鞋类算料 • BOM测算 • 状态流转控制舱</p>
            </div>
          </div>
        </div>

        {/* User profile details and Theme Controls */}
        <div className="flex items-center gap-2 md:gap-4 shrink-0">
          {/* Theme switcher */}
          <button
            id="theme-toggle"
            type="button"
            onClick={toggleTheme}
            className="p-2 text-slate-500 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-900/60 rounded-xl transition duration-150 cursor-pointer"
            title={theme === 'light' ? '切换到深色模式' : '切换到浅色模式'}
          >
            {theme === 'light' ? <Moon className="h-5 w-5 text-indigo-500" /> : <Sun className="h-5 w-5 text-amber-400" />}
          </button>

          {/* User details badge */}
          <div className="flex items-center gap-2 bg-slate-100/50 dark:bg-slate-900/60 border border-slate-200/20 px-3 py-1.5 rounded-xl">
            <div className="h-6 w-6 rounded-md bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center text-xs font-bold text-indigo-600 dark:text-indigo-400">
              <User className="h-3.5 w-3.5" />
            </div>
            <span className="text-xs font-bold hidden sm:inline text-slate-700 dark:text-slate-300">
              {currentUser.name}
            </span>
          </div>

          {/* Exit logout */}
          <button
            id="btn-logout"
            type="button"
            onClick={handleLogout}
            className="p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded-xl transition duration-150 cursor-pointer"
            title="退出登录"
          >
            <LogOut className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Main workspace (split into Left tree side-panel + Right view grid) */}
      <div className="flex-1 flex relative overflow-hidden">
        
        {/* Left Side Tree Navigation Drawer */}
        <aside 
          id="erp-sidebar"
          className={`
            fixed md:relative inset-y-0 left-0 z-30 w-64 border-r border-slate-200/50 dark:border-slate-800/50 bg-white/60 dark:bg-slate-900/60 backdrop-blur-2xl transition-transform duration-300 transform p-5 space-y-2 shrink-0 md:translate-x-0
            ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
          `}
        >
          {/* Section banner */}
          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 tracking-wider uppercase mb-6 px-3 flex items-center gap-2">
            <span className="w-1.5 h-4 bg-indigo-500 rounded-full"></span>
            功能导航
          </div>

          <div className="space-y-1">
            {TAB_ITEMS.map((item) => {
              const IconComp = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  id={`nav-tab-${item.id}`}
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    setSidebarOpen(false); // Auto toggle off drawer on mobile
                  }}
                  className={`
                    w-full flex items-center gap-3 px-3 py-3 rounded-xl text-xs md:text-sm font-semibold transition-all duration-150 cursor-pointer text-left
                    ${isActive 
                      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/15' 
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900/50 hover:text-indigo-600 dark:hover:text-indigo-400'}
                  `}
                >
                  <div className={`absolute left-0 top-0 bottom-0 w-1 bg-indigo-600 dark:bg-indigo-500 transition-transform duration-300 ${isActive ? 'scale-y-100' : 'scale-y-0'}`}></div>
                  <IconComp className={`h-5 w-5 transition-colors duration-200 ${isActive ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400 group-hover:text-indigo-500'}`} />
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="absolute bottom-4 left-4 right-4 pointer-events-none p-3.5 rounded-xl bg-slate-50/50 dark:bg-slate-800/30 border border-slate-200/50 dark:border-slate-700/50 text-[11px] text-slate-500 dark:text-slate-400 backdrop-blur-sm shadow-sm">
            <p className="font-bold text-slate-500">🧱 车间安全管控等级</p>
            <p className="mt-1">
              您当前处于：<b className="text-indigo-600 dark:text-indigo-400 uppercase">{currentUser.role}</b> 阶级。
              系统规则对物料具有防呆限制。
            </p>
          </div>
        </aside>

        {/* Mobile menu overlay backdrop */}
        {sidebarOpen && (
          <div 
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 z-20 bg-slate-950/30 backdrop-blur-xs md:hidden"
          />
        )}

        {/* Right content terminal */}
        <main id="erp-content" className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 space-y-6">
          <div className="max-w-7xl mx-auto">
            {renderActiveModule()}
          </div>
        </main>

      </div>
    </div>
  );
}
