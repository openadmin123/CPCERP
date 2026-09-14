const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/PlmModule.tsx');
let content = fs.readFileSync(file, 'utf8');

content = content.replace(
  /import \{ Plus, Search, ChevronRight, Save, Image as ImageIcon, CheckCircle2, Circle, Clock \} from 'lucide-react';/,
  "import { Plus, Search, ChevronRight, Save, Image as ImageIcon, CheckCircle2, Circle, Clock, Trash2 } from 'lucide-react';"
);

fs.writeFileSync(file, content, 'utf8');
console.log('Lucide import patched');
