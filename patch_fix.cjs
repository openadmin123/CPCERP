const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/PlmModule.tsx');
let content = fs.readFileSync(file, 'utf8');

// Fix the typo on line 731
content = content.replace(/                \)\}\n                <\/div>\n              <\/section>/, '                )})}\n                </div>\n              </section>');

fs.writeFileSync(file, content, 'utf8');
