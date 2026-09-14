const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/StatusModule.tsx');
let content = fs.readFileSync(file, 'utf8');

if (!content.includes('const [updatingId, setUpdatingId] = useState<string | null>(null);')) {
  content = content.replace('const [searchQuery, setSearchQuery] = useState(\'\');', 'const [searchQuery, setSearchQuery] = useState(\'\');\n  const [updatingId, setUpdatingId] = useState<string | null>(null);');
}

const targetStatusHandler = `try {
      await api.put(\`/orders/\${poId}/status\`, { status: newStatus });`;
const replaceStatusHandler = `try {
      setUpdatingId(poId);
      await api.put(\`/orders/\${poId}/status\`, { status: newStatus });`;
content = content.replace(targetStatusHandler, replaceStatusHandler);

const targetStatusCatch = `} catch(e: any) {
      const errorMsg = e.response?.data?.error || e.message || '发生未知错误无法更新流转节点';
      showToast(errorMsg, 'err');
    }`;
const replaceStatusCatch = `} catch(e: any) {
      const errorMsg = e.response?.data?.error || e.message || '发生未知错误无法更新流转节点';
      showToast(errorMsg, 'err');
    } finally {
      setUpdatingId(null);
    }`;
content = content.replace(targetStatusCatch, replaceStatusCatch);

// Also inside onStatusItemClick for completed logic
const completedTarget = `try {
         const res = await api.get(\`/orders/\${po.id}/items\`);`;
const completedReplace = `try {
         setUpdatingId(po.id);
         const res = await api.get(\`/orders/\${po.id}/items\`);`;
content = content.replace(completedTarget, completedReplace);

const completedCatch = `} catch (err) {
           showToast('获取订单明细失败，无法进入结算流', 'err');
         }`;
const completedCatchReplace = `} catch (err) {
           showToast('获取订单明细失败，无法进入结算流', 'err');
         } finally {
           setUpdatingId(null);
         }`;
content = content.replace(completedCatch, completedCatchReplace);

// Now in the render of buttons
const buttonsTarget = `{(Object.entries(STATUS_CONFIGS) as [POStatus, typeof STATUS_CONFIGS[POStatus]][]).map(([key, config]) => {
                           const IconClass = config.icon;
                           const isActive = selectedPO.status === key;
                           return (
                             <button
                               key={key}
                               onClick={(e) => { e.stopPropagation(); onStatusItemClick(selectedPO, key); }}
                               className={\`
                                 flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-bold rounded-lg border transition-all cursor-pointer
                                 \${isActive ? \`bg-white dark:bg-slate-800 shadow-md shadow-slate-200/50 dark:shadow-none \${config.color} \${config.borderColor} scale-105\` : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700/50'}
                               \`}
                             >
                               <IconClass className="h-3.5 w-3.5" />
                               {config.label}
                               {isActive && <CheckCircle2 className="h-3 w-3 ml-1" />}
                             </button>
                           )
                        })}`;

const buttonsReplace = `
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
                                 className={\`
                                   flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-bold rounded-lg border transition-all cursor-pointer
                                   \${isActive ? \`bg-white dark:bg-slate-800 shadow-md shadow-slate-200/50 dark:shadow-none \${config.color} \${config.borderColor} scale-105\` : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700/50'}
                                 \`}
                               >
                                 <IconClass className="h-3.5 w-3.5" />
                                 {config.label}
                                 {isActive && <CheckCircle2 className="h-3 w-3 ml-1" />}
                               </button>
                             )
                          })
                        )}
`;

content = content.replace(buttonsTarget, buttonsReplace);
fs.writeFileSync(file, content, 'utf8');
