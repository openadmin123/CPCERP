const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/OutboundModule.tsx');
let content = fs.readFileSync(file, 'utf8');

const target = `  const filteredOrders = outboundOrders.filter(po => 
    po.orderNo.toLowerCase().includes(searchQuery.toLowerCase()) || 
    po.productSku.toLowerCase().includes(searchQuery.toLowerCase()) ||
    po.productName.toLowerCase().includes(searchQuery.toLowerCase())
  );`;

const replacement = `  const filteredOrders = outboundOrders.filter(po => 
    (po.orderNo || '').toLowerCase().includes(searchQuery.toLowerCase()) || 
    (po.productSku || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (po.productName || '').toLowerCase().includes(searchQuery.toLowerCase())
  );`;

content = content.replace(target, replacement);

fs.writeFileSync(file, content, 'utf8');
