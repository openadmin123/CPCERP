const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/OutboundModule.tsx');
let content = fs.readFileSync(file, 'utf8');

const targetRegex = /const map = new Map\(\);[\s\S]*?setOutboundOrders\(groupedOrders\);/g;
const replacement = `setOutboundOrders(rawOrders);`;

content = content.replace(targetRegex, replacement);

fs.writeFileSync(file, content, 'utf8');
