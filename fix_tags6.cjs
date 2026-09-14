const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/PlmModule.tsx');
let content = fs.readFileSync(file, 'utf8');

// I need to add one more </div> right before the final closing brace, because the modal needs to be closed.
content = content.replace(
  /        <\/div>\n      \)\}\n    <\/div>\n  \);\n\}/g,
  "          </div>\n        </div>\n      )}\n    </div>\n  );\n}"
);

fs.writeFileSync(file, content, 'utf8');
console.log('Fixed tags 6');
