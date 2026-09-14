const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/StatusModule.tsx');
let content = fs.readFileSync(file, 'utf8');

const deleteButtonLogic = `
function DeletePOButton({ po, onDelete }: { po: any, onDelete: (id: string) => void }) {
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let interval: any;
    if (holding) {
      interval = setInterval(() => {
        setProgress(p => {
          if (p >= 100) {
            clearInterval(interval);
            setHolding(false);
            onDelete(po.id);
            return 100;
          }
          return p + (100 / (3000 / 50)); // 3 seconds total, updating every 50ms
        });
      }, 50);
    } else {
      setProgress(0);
    }
    return () => clearInterval(interval);
  }, [holding, po.id, onDelete]);

  const remainingSeconds = Math.ceil(3 - (progress / 100) * 3);

  return (
    <button
      onMouseDown={(e) => { e.stopPropagation(); setHolding(true); }}
      onMouseUp={(e) => { e.stopPropagation(); setHolding(false); }}
      onMouseLeave={(e) => { e.stopPropagation(); setHolding(false); }}
      onTouchStart={(e) => { e.stopPropagation(); setHolding(true); }}
      onTouchEnd={(e) => { e.stopPropagation(); setHolding(false); }}
      className={\`relative overflow-hidden px-3 py-1.5 rounded-lg text-xs font-bold transition-all ml-2 border \${
        holding ? 'bg-rose-100 text-rose-700 border-rose-300' : 'bg-slate-50 text-slate-400 border-slate-200 hover:bg-rose-50 hover:text-rose-500'
      }\`}
    >
      <div 
        className="absolute left-0 top-0 bottom-0 bg-rose-200/50 transition-all ease-linear"
        style={{ width: \`\${progress}%\` }}
      />
      <span className="relative z-10 flex items-center gap-1">
        {holding ? \`\${remainingSeconds}s 后删除\` : '删除'}
      </span>
    </button>
  );
}
`;

if (!content.includes('function DeletePOButton')) {
  // Inject before export default function StatusModule
  content = content.replace('export default function StatusModule', deleteButtonLogic + '\nexport default function StatusModule');
}

// Inject the delete handler
const deleteHandler = `
  const handleDeletePO = async (id: string) => {
    try {
      await api.delete(\`/orders/\${id}\`);
      showToast('删除成功', 'success');
      loadOrders();
      if (selectedPO?.id === id) {
        setSelectedPO(null);
      }
    } catch(err: any) {
      showToast(err.message || '删除失败', 'err');
    }
  };
`;
if (!content.includes('const handleDeletePO =')) {
  content = content.replace('const onStatusItemClick = async', deleteHandler + '\n  const onStatusItemClick = async');
}

// Inject the button into the table. Wait, we need a new TH for it?
// Let's add it to the last TD (status TD) or a new TD.
const theadTarget = `<th className="p-4 text-xs font-semibold text-slate-500 text-left">执行状态节点</th>`;
const theadReplacement = `<th className="p-4 text-xs font-semibold text-slate-500 text-left">执行状态节点</th>
                    <th className="p-4 text-xs font-semibold text-slate-500 text-center">操作</th>`;
content = content.replace(theadTarget, theadReplacement);

const tdTarget = `<td className="p-4 flex flex-col justify-center">
                        <div className={\`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-bold w-max \${StatusIcon.bgColor} \${StatusIcon.color} \${StatusIcon.borderColor} border\`}>
                          <StatusIcon.icon className="h-4 w-4" />
                          {StatusIcon.label}
                        </div>
                      </td>
                    </tr>`;
const tdReplacement = `<td className="p-4 flex flex-col justify-center">
                        <div className={\`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-bold w-max \${StatusIcon.bgColor} \${StatusIcon.color} \${StatusIcon.borderColor} border\`}>
                          <StatusIcon.icon className="h-4 w-4" />
                          {StatusIcon.label}
                        </div>
                      </td>
                      <td className="p-4 text-center align-middle">
                        <DeletePOButton po={po} onDelete={handleDeletePO} />
                      </td>
                    </tr>`;
content = content.replace(tdTarget, tdReplacement);

fs.writeFileSync(file, content, 'utf8');
