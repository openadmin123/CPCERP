const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/DashboardModule.tsx');
let content = fs.readFileSync(file, 'utf8');

// 1. Add error state
content = content.replace(
  /const \[isLoading, setIsLoading\] = useState\(true\);/,
  "const [isLoading, setIsLoading] = useState(true);\n  const [error, setError] = useState<string | null>(null);"
);

// 2. Set error state in catch
content = content.replace(
  /console\.error\("Dashboard fetch error", err\);/,
  "console.error(\"Dashboard fetch error\", err);\n        setError('报表数据获取异常，请刷新重试');"
);

// 3. Render Error UI
const errorUI = `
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
`;
content = content.replace(/  const \[searchQuery, setSearchQuery\] = useState\(''\);/, errorUI + '\n  const [searchQuery, setSearchQuery] = useState(\'\');');

// 4. Replace monthlyPurchaseData O(N^2)
const newMonthlyDataBlock = `
  const monthlyPurchaseData = useMemo(() => {
    const currentMonthIdx = new Date().getMonth();
    const currentYear = new Date().getFullYear();
    const data = [];
    
    // [Performance Fix] Pre-group poDetails by orderId to drop complexity from O(N^2) to O(N)
    const poDetailsByOrder = new Map<string, PurchaseOrderDetail[]>();
    poDetails.forEach(d => {
      let list = poDetailsByOrder.get(d.orderId);
      if (!list) {
        list = [];
        poDetailsByOrder.set(d.orderId, list);
      }
      list.push(d);
    });
    
    for (let i = 5; i >= 0; i--) {
      // [Robustness Fix] Calculate explicit boundary to avoid local timezone offset drift cross-month
      const targetDate = new Date(currentYear, currentMonthIdx - i, 1);
      const monthLabel = \`\${targetDate.getFullYear()}年\${targetDate.getMonth() + 1}月\`;
      const monthIndex = targetDate.getMonth();
      const monthYear = targetDate.getFullYear();
      
      const posForMonth = purchases.filter(po => {
        // Since dates are saved in backend, parse safely to local context
        const poDate = new Date(po.createdAt);
        return poDate.getMonth() === monthIndex && poDate.getFullYear() === monthYear;
      });
      
      const matTotals = new Map<string, { amount: number; name: string }>();
      let monthlyTotal = 0;
      posForMonth.forEach(po => {
         const details = poDetailsByOrder.get(po.id) || [];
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
      
      data.push({
         month: monthLabel,
         monthlyTotal: Number((Number(monthlyTotal) || 0).toFixed(2)),
         topMaterialName: topMat ? \`\${topMat}\` : '无采购',
         topMaterialAmt: highestAmt
      });
    }
    return data;
  }, [purchases, poDetails]);
`;

content = content.replace(/  \/\/ Generate Monthly Purchase Finance Data[\s\S]*?  \}, \[purchases, poDetails\]\);/, newMonthlyDataBlock.trim());

fs.writeFileSync(file, content, 'utf8');
console.log('Frontend patched successfully.');
