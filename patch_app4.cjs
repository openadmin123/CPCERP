const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/App.tsx');
let content = fs.readFileSync(file, 'utf8');

if (!content.includes('Wand2')) {
  // Let's add Wand2 to the imports
  content = content.replace(/(import \{[\s\S]*?)(\} from 'lucide-react';)/, "$1, Wand2$2");
  
  fs.writeFileSync(file, content, 'utf8');
  console.log('App.tsx wand patched');
}
