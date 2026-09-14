const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/PlmModule.tsx');
let content = fs.readFileSync(file, 'utf8');

// I need to REMOVE the inner-most </div> entirely to match the section.
content = content.replace(
  /            <\/div>\n          <\/div>\n        <\/div>\n      \)\}\n    <\/div>\n  \);\n\}/g,
  "            </div>\n        </div>\n      )}\n    </div>\n  );\n}"
);

fs.writeFileSync(file, content, 'utf8');
console.log('Fixed tags 9');
