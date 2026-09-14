const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/OutboundModule.tsx');
let content = fs.readFileSync(file, 'utf8');

// For handleSaveFin
const targetSaveFin = `  const handleSaveFin = async () => {
    if (!finTargetPO) return;
    setIsFinSaving(true);
    try {`;

const replacementSaveFin = `  const handleSaveFin = async () => {
    if (!finTargetPO) return;
    const seqNo = String(finTargetPO.orderSequenceNo || finTargetPO.id || '').trim();
    if (!seqNo) {
      showToast('缺少订单序号，无法操作', 'err');
      return;
    }
    setIsFinSaving(true);
    try {`;
content = content.replace(targetSaveFin, replacementSaveFin);

content = content.replace(/await api\.post\(\`\/outbound\/\$\{finTargetPO\.id\}\/financials\`/g, "await api.post(`/outbound/${encodeURIComponent(seqNo)}/financials`");

// For handleRevokeFin
const targetRevokeFin = `  const handleRevokeFin = async () => {
    if (!finTargetPO) return;
    
    try {`;

const replacementRevokeFin = `  const handleRevokeFin = async () => {
    if (!finTargetPO) return;
    const seqNo = String(finTargetPO.orderSequenceNo || finTargetPO.id || '').trim();
    if (!seqNo) {
      showToast('缺少订单序号，无法操作', 'err');
      return;
    }
    
    try {`;
content = content.replace(targetRevokeFin, replacementRevokeFin);

content = content.replace(/await api\.post\(\`\/outbound\/\$\{finTargetPO\.id\}\/financials\/revoke\`\)/g, "await api.post(`/outbound/${encodeURIComponent(seqNo)}/financials/revoke`)");

// For saving ship outbound
content = content.replace(/await api\.post\(\`\/outbound\/\$\{shipTargetPO\.id\}\`, \{ markupData \}\)/g, "await api.post(`/outbound/${encodeURIComponent(String(shipTargetPO.orderSequenceNo || shipTargetPO.id || '').trim())}`, { markupData })");


fs.writeFileSync(file, content, 'utf8');
