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

  // Replace `{\n  const [isLoading, setIsLoading] = useState(true); currentUser }:`
  // with `{ currentUser }:`
  // Then inject `const [isLoading, setIsLoading] = useState(true);` after `) {`
  
  content = content.replace(/\{\n\s*const \[isLoading, setIsLoading\] = useState\(true\);\s*currentUser\s*\}/g, '{ currentUser }');
  
  // Also for PurchasingModule which has `{ currentUser, onNavigateToPOs }`
  content = content.replace(/\{\n\s*const \[isLoading, setIsLoading\] = useState\(true\);\s*currentUser,\s*onNavigateToPOs\s*\}/g, '{ currentUser, onNavigateToPOs }');
  
  // Now add it properly. Let's find the closing brace of the component signature.
  // export default function XYZ({ currentUser }: XYZProps) {
  content = content.replace(/(export default function [^{]+\{[^{]+\) \{)/g, "$1\n  const [isLoading, setIsLoading] = useState(true);");

  fs.writeFileSync(filepath, content, 'utf8');
}
