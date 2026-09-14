const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/OutboundModule.tsx');
let content = fs.readFileSync(file, 'utf8');

content = content.replace(/api\.get\(\`\/orders\/\$\{po\.id\}\/items\`\)/g, "api.get(`/orders/sequence/${po.id}/items`)"); // 在 outbound 中，po.id 实际上是 order_sequence_no

fs.writeFileSync(file, content, 'utf8');
