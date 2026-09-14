const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/PlmModule.tsx');
let content = fs.readFileSync(file, 'utf8');

// Update form image upload preview
content = content.replace(
  /<label className="flex flex-col items-center justify-center w-full h-32 border-2/g,
  '<label className="flex flex-col items-center justify-center w-full aspect-square md:h-48 md:w-auto border-2'
);

content = content.replace(
  /<img src=\{imagePreview\} alt="Preview" className="w-full h-full object-cover" \/>/g,
  '<img src={imagePreview} alt="Preview" className="w-full h-full object-contain p-2" />'
);

fs.writeFileSync(file, content, 'utf8');
console.log('Image upload display patched.');
