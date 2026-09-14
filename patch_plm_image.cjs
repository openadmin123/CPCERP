const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/PlmModule.tsx');
let content = fs.readFileSync(file, 'utf8');

// 1. Add state variables for preview and fullscreen
content = content.replace(
  /  const \[searchTerm, setSearchTerm\] = useState\(''\);/,
  `  const [searchTerm, setSearchTerm] = useState('');
  const [previewImage, setPreviewImage] = useState<{url: string, x: number, y: number} | null>(null);
  const [fullscreenImage, setFullscreenImage] = useState<string | null>(null);`
);

// 2. Replace the img tag with the hover and click logic
const newImgLogic = `
                        {record.image_url ? (
                          <div 
                            className="relative cursor-pointer"
                            onMouseEnter={(e) => setPreviewImage({ url: record.image_url!, x: e.clientX, y: e.clientY })}
                            onMouseMove={(e) => setPreviewImage(prev => prev ? { ...prev, x: e.clientX, y: e.clientY } : null)}
                            onMouseLeave={() => setPreviewImage(null)}
                            onClick={() => { setFullscreenImage(record.image_url!); setPreviewImage(null); }}
                          >
                            <img src={record.image_url} alt="产品" className="w-12 h-12 object-cover rounded-lg border border-slate-200/60 dark:border-slate-700/60 shadow-sm hover:shadow-md transition-all hover:scale-105" />
                          </div>
                        ) : (
`;
content = content.replace(
  /\s*\{record\.image_url \? \(\s*<img src=\{record\.image_url\} alt="产品" className="w-12 h-12 object-cover rounded-lg border border-slate-200 dark:border-slate-700" \/>\s*\) : \(/,
  newImgLogic
);

// 3. Add the preview and fullscreen overlays at the bottom of the component
const overlaysStr = `
      {/* 悬浮预览图 */}
      {previewImage && !fullscreenImage && (
        <div 
          className="fixed z-[90] pointer-events-none rounded-xl shadow-2xl border border-white/20 dark:border-slate-700/50 overflow-hidden bg-white/80 dark:bg-slate-900/80 backdrop-blur-md"
          style={{ 
            left: previewImage.x + 20 + 240 > window.innerWidth ? previewImage.x - 260 : previewImage.x + 20, 
            top: previewImage.y + 20 + 240 > window.innerHeight ? previewImage.y - 260 : previewImage.y + 20,
            width: '240px',
            height: '240px'
          }}
        >
          <img src={previewImage.url} alt="Preview" className="w-full h-full object-cover" />
        </div>
      )}

      {/* 点击全屏看图 */}
      {fullscreenImage && (
        <div 
          className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/90 backdrop-blur-xl cursor-zoom-out p-4 md:p-8"
          onClick={() => setFullscreenImage(null)}
        >
          <img src={fullscreenImage} alt="Fullscreen" className="max-w-full max-h-full object-contain rounded-2xl shadow-2xl" />
          <div className="absolute top-6 right-6 text-white/50 hover:text-white bg-black/40 hover:bg-black/60 p-3 rounded-full backdrop-blur-md transition-all">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </div>
        </div>
      )}
`;

content = content.replace(/    <\/div>\n  \);\n\}/, overlaysStr + '\n    </div>\n  );\n}');

fs.writeFileSync(file, content, 'utf8');
console.log('Image hover and fullscreen patched successfully.');
