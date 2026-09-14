const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'server/routes/outbound.ts');
let content = fs.readFileSync(file, 'utf8');

const target = `      shippingImgUrl: r.shipping_img_url,
      paymentImgUrl: r.payment_img_url,
      receiptImgUrls: r.receipt_img_urls`;

const replacement = `      shippingImgUrls: safeParseJsonArray(r.shipping_img_url),
      paymentImgUrls: safeParseJsonArray(r.payment_img_url),
      receiptImgUrls: safeParseJsonArray(r.receipt_img_urls)`;

content = content.replace(target, replacement);

fs.writeFileSync(file, content, 'utf8');
