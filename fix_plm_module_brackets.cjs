const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/PlmModule.tsx');
let content = fs.readFileSync(file, 'utf8');

content = content.replace(
  /                  \}\)\}\n                <\/div>\n              \}/g,
  "                  }))}\n                </div>\n              )}</section>"
);

fs.writeFileSync(file, content, 'utf8');
console.log('Fixed tags');
