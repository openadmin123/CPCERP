const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/PlmModule.tsx');
let content = fs.readFileSync(file, 'utf8');

// 1. Add states for delete modal
content = content.replace(
  /  const \[selectedRecordId, setSelectedRecordId\] = useState<string \| null>\(null\);/,
  `  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);\n  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);\n  const [deleteCountdown, setDeleteCountdown] = useState(0);`
);

// 2. Add useEffect for countdown
const effectStr = `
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
      await api.delete(\`/plm/\${deleteConfirmId}\`);
      setRecords(records.filter(r => r.id !== deleteConfirmId));
      setDeleteConfirmId(null);
    } catch (error) {
      console.error(error);
      alert('删除失败，请重试');
    }
  };
`;
content = content.replace(/  const handleView = \(record: PlmRecord\) => \{/, effectStr + '\n  const handleView = (record: PlmRecord) => {');

// 3. Add Delete Button in Table
content = content.replace(
  /<td className="px-6 py-4 whitespace-nowrap text-right">\s*<button onClick=\{\(\) => handleView\(record\)\} className="text-indigo-600 hover:text-indigo-900 dark:text-indigo-400 dark:hover:text-indigo-300 font-medium text-sm">\s*查看\s*<\/button>\s*<\/td>/,
  `<td className="px-6 py-4 whitespace-nowrap text-right">
                        <div className="flex justify-end gap-3">
                          <button onClick={() => handleView(record)} className="text-indigo-600 hover:text-indigo-900 dark:text-indigo-400 dark:hover:text-indigo-300 font-medium text-sm">
                            查看
                          </button>
                          <button onClick={() => handleDeleteClick(record.id)} className="text-red-600 hover:text-red-900 dark:text-red-400 dark:hover:text-red-300 font-medium text-sm">
                            删除
                          </button>
                        </div>
                      </td>`
);

// 4. Add Delete Modal at the bottom
const deleteModalStr = `
      {deleteConfirmId && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-xl w-full max-w-sm p-6 overflow-hidden">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">确认删除</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">您确定要删除这份新品开发档案吗？此操作无法撤销。</p>
            <div className="flex justify-end gap-3">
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
                {deleteCountdown > 0 ? \`请稍候 (\${deleteCountdown}s)\` : '确认删除'}
              </button>
            </div>
          </div>
        </div>
      )}
`;

content = content.replace(/    <\/div>\n  \);\n\}/, deleteModalStr + '\n    </div>\n  );\n}');

// Add maxLength to textareas
content = content.replace(/<textarea([^>]*?)value=\{fittingSummary\}/, '<textarea maxLength={2000} $1value={fittingSummary}');
content = content.replace(/<textarea([^>]*?)value=\{record\}/, '<textarea maxLength={2000} $1value={record}');

fs.writeFileSync(file, content, 'utf8');
console.log('Frontend patched successfully.');
