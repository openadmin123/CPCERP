const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'server/routes/orders.ts');
let content = fs.readFileSync(file, 'utf8');

// Also in GET / we might want to exclude it if it's there. 
// Wait, GET / doesn't exclude canceled. Canceled should show up in "Purchasing Follow-up" list!
// The user explicitly stated: "采购跟进中 PO-20260811-0002我改为了废弃阻截状态 但是出库功能依然有这个信息"
// So it is intended that it stays in 采购跟进 but disappears from 出库. 
