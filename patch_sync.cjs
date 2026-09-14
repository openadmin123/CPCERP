const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'server/services/sync.ts');
let content = fs.readFileSync(file, 'utf8');

// replace require crypto
content = "import crypto from 'crypto';\n" + content.replace("const crypto = require('crypto');", "");
fs.writeFileSync(file, content, 'utf8');
