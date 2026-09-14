const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/OutboundModule.tsx');
let content = fs.readFileSync(file, 'utf8');

const target = `        existingShippingUrls: po.shippingImgUrl ? (Array.isArray(po.shippingImgUrl) ? po.shippingImgUrl : [po.shippingImgUrl]) : [],
        existingPaymentUrls: po.paymentImgUrl ? (Array.isArray(po.paymentImgUrl) ? po.paymentImgUrl : [po.paymentImgUrl]) : [],
        existingReceiptUrls: po.receiptImgUrls ? (Array.isArray(po.receiptImgUrls) ? po.receiptImgUrls : [po.receiptImgUrls]) : [],`;

const replacement = `        existingShippingUrls: po.shippingImgUrls || [],
        existingPaymentUrls: po.paymentImgUrls || [],
        existingReceiptUrls: po.receiptImgUrls || [],`;

content = content.replace(target, replacement);

fs.writeFileSync(file, content, 'utf8');
