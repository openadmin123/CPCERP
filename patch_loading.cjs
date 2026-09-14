const fs = require('fs');
const path = require('path');

const filesToPatch = [
  'DashboardModule.tsx',
  'MaterialModule.tsx',
  'ProductModule.tsx',
  'PurchasingModule.tsx',
  'StatusModule.tsx',
  'OutboundModule.tsx',
  'UserModule.tsx',
  'LogsModule.tsx'
];

const overlayCode = `
      {isLoading && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-white/60 dark:bg-slate-900/60 backdrop-blur-sm rounded-xl">
          <div className="flex flex-col items-center space-y-4 p-6 bg-white/80 dark:bg-slate-800/80 rounded-2xl shadow-xl ring-1 ring-slate-900/5 dark:ring-white/10 backdrop-blur-md">
            <Loader2 className="w-10 h-10 text-blue-600 dark:text-blue-400 animate-spin" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              数据加载中...
            </p>
          </div>
        </div>
      )}
`;

for (const filename of filesToPatch) {
  const filepath = path.join(__dirname, 'src/components', filename);
  if (!fs.existsSync(filepath)) {
    console.log(`Skipping ${filename} (not found)`);
    continue;
  }
  let content = fs.readFileSync(filepath, 'utf8');

  // 1. Add Loader2 to lucide-react imports if not there
  if (!content.includes('Loader2')) {
    content = content.replace(/import \{([^}]+)\} from 'lucide-react';/, (match, group1) => {
      return `import {${group1}, Loader2 } from 'lucide-react';`;
    });
  }

  // 2. Add isLoading state if not there
  if (!content.includes('const [isLoading, setIsLoading] = useState')) {
    content = content.replace(/export default function[^{]+\{[ \n\r]*(.*?)useState/s, (match) => {
       // Insert it right after the component declaration
       return match.replace(/\{/, '{\n  const [isLoading, setIsLoading] = useState(true);');
    });
  }

  // 3. Update useEffect to set isLoading(false)
  // We look for `catch` or `finally` in the main fetch function.
  // Actually, simplest is to just append `.finally(() => setIsLoading(false))` if it's a promise chain,
  // or add it to a finally block. Let's do it manually for each or use a regex.
  // Many modules have `const fetchData = async () => { ... }` and `fetchData();`.
  // We can inject `finally { setIsLoading(false); }` inside `fetchData` try/catch.
  if (content.includes('const fetchData = async () => {') || content.includes('async function fetchData()')) {
    if (!content.includes('setIsLoading(false)')) {
      content = content.replace(/catch \(([^)]+)\) \{([\s\S]*?)\}/, (match, err, catchBody) => {
        return `catch (${err}) {${catchBody}} finally { setIsLoading(false); }`;
      });
      // Handle catch without argument
      content = content.replace(/catch \{([\s\S]*?)\}/, (match, catchBody) => {
        return `catch {${catchBody}} finally { setIsLoading(false); }`;
      });
    }
  } else if (content.includes('api.get')) {
    // If not named fetchData, just try to find the api.get and if it's in a try/catch.
    if (!content.includes('setIsLoading(false)')) {
      content = content.replace(/catch \(([^)]+)\) \{([\s\S]*?)\}/, (match, err, catchBody) => {
        return `catch (${err}) {${catchBody}} finally { setIsLoading(false); }`;
      });
    }
  }

  // 4. Inject the overlay into the top-level return wrapper div.
  // We'll find `return (` and then the next `<div`.
  if (!content.includes('数据加载中...')) {
    content = content.replace(/return\s*\(\s*<div\s+className="([^"]+)"\s*>/, (match, classes) => {
      let newClasses = classes;
      if (!newClasses.includes('relative')) {
        newClasses += ' relative';
      }
      return `return (\n    <div className="${newClasses}">${overlayCode}`;
    });
  }

  fs.writeFileSync(filepath, content, 'utf8');
  console.log(`Patched ${filename}`);
}
