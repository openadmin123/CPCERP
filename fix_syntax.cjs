const fs = require('fs');
const path = require('path');

const filesToFix = [
  'LogsModule.tsx',
  'MaterialModule.tsx',
  'OutboundModule.tsx',
  'ProductModule.tsx',
  'PurchasingModule.tsx',
  'StatusModule.tsx',
  'UserModule.tsx'
];

for (const filename of filesToFix) {
  const filepath = path.join(__dirname, 'src/components', filename);
  if (!fs.existsSync(filepath)) continue;
  
  let content = fs.readFileSync(filepath, 'utf8');

  // We need to revert the broken signature and add `const [isLoading, setIsLoading] = useState(true);` in the correct place.
  // The broken signature looks like:
  // export default function LogsModule({
  //   const [isLoading, setIsLoading] = useState(true); currentUser }: LogsModuleProps) {
  
  content = content.replace(/\{\n\s*const \[isLoading, setIsLoading\] = useState\(true\);/, '{');
  
  // Now add it correctly after `) {`
  // We look for `export default function [a-zA-Z]+\(.*\) {` roughly.
  content = content.replace(/(export default function [^{]+\{)/, "$1\n  const [isLoading, setIsLoading] = useState(true);");

  fs.writeFileSync(filepath, content, 'utf8');
  console.log(`Fixed syntax in ${filename}`);
}
