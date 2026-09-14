const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/PlmModule.tsx');
let content = fs.readFileSync(file, 'utf8');

content = content.replace(
  /                  \}\)\}\n                <\/div>\n              \)\}\n\n            \{\/\* 材料清单 \*\/\}/g,
  "                  }))}\n                </div>\n              )}</section>\n\n            {/* 材料清单 */}"
);

fs.writeFileSync(file, content, 'utf8');
console.log('Fixed tags');
