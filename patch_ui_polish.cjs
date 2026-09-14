const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/PlmModule.tsx');
let content = fs.readFileSync(file, 'utf8');

// 1. Add Pagination States
content = content.replace(
  /const \[searchTerm, setSearchTerm\] = useState\(''\);/,
  `const [searchTerm, setSearchTerm] = useState('');\n  const [currentPage, setCurrentPage] = useState(1);`
);

// 2. Add Pagination Logic
content = content.replace(
  /  const filteredRecords = records\.filter\(r => [\s\S]*?  \);\n/,
  (match) => {
    return match + `
  const PAGE_SIZE = 20;
  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / PAGE_SIZE));
  const displayRecords = filteredRecords.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm]);\n`
  }
);

// Replace filteredRecords.map with displayRecords.map
content = content.replace(/filteredRecords\.map/g, 'displayRecords.map');
content = content.replace(/filteredRecords\.length === 0/g, 'displayRecords.length === 0');


// 3. Center Table Headers
// We only want to center the PLM list table, not the Materials table inside the form.
// Actually, it's safer to just target the exact headers.
content = content.replace(
  /<th className="px-6 py-4 text-left text-xs font-semibold/g,
  '<th className="px-6 py-4 text-center align-middle text-xs font-semibold'
);
content = content.replace(
  /<th className="px-6 py-4 text-right text-xs font-semibold/g,
  '<th className="px-6 py-4 text-center align-middle text-xs font-semibold'
);


// 4. Center Table Cells
content = content.replace(
  /<td className="px-6 py-4 whitespace-nowrap">/g,
  '<td className="px-6 py-4 whitespace-nowrap text-center align-middle">'
);
content = content.replace(
  /<td className="px-6 py-4 whitespace-nowrap w-48">/g,
  '<td className="px-6 py-4 whitespace-nowrap w-48 text-center align-middle">'
);
content = content.replace(
  /<td className="px-6 py-4 whitespace-nowrap text-right">/g,
  '<td className="px-6 py-4 whitespace-nowrap text-center align-middle">'
);
content = content.replace(
  /<td className="px-6 py-4 whitespace-nowrap font-medium text-slate-900 dark:text-white">/g,
  '<td className="px-6 py-4 whitespace-nowrap text-center align-middle font-medium text-slate-900 dark:text-white">'
);
content = content.replace(
  /<td className="px-6 py-4 whitespace-nowrap text-slate-600 dark:text-slate-300">/g,
  '<td className="px-6 py-4 whitespace-nowrap text-center align-middle text-slate-600 dark:text-slate-300">'
);
content = content.replace(
  /<td colSpan=\{6\} className="px-6 py-12 text-center text-slate-500 dark:text-slate-400">/g,
  '<td colSpan={6} className="px-6 py-12 text-center align-middle text-slate-500 dark:text-slate-400">'
);

// Wrap Image with Flex Center
content = content.replace(
  /(\{record\.image_url \? \([\s\S]*?\) : \([\s\S]*?\}\))/g,
  '<div className="flex justify-center items-center">$1</div>'
);

// Fix Progress Bar Flex
content = content.replace(
  /<div className="flex items-center gap-2">/g,
  '<div className="flex items-center justify-center gap-2 mx-auto">'
);

// Fix Actions Flex
content = content.replace(
  /<div className="flex justify-end gap-3">/g,
  '<div className="flex justify-center items-center gap-3">'
);

// 5. Glassmorphism Buttons
const viewBtn = `<button onClick={() => handleView(record)} className="px-4 py-2 text-base font-medium text-indigo-600 dark:text-indigo-400 bg-white/30 dark:bg-slate-800/30 backdrop-blur-md border border-slate-200/50 dark:border-slate-700/50 shadow-sm rounded-lg transition-all hover:bg-white/60 dark:hover:bg-slate-700/60">
                            查看
                          </button>`;
content = content.replace(
  /<button onClick=\{\(\) => handleView\(record\)\} className="text-indigo-600 hover:text-indigo-900 dark:text-indigo-400 dark:hover:text-indigo-300 font-medium text-sm">\s*查看\s*<\/button>/g,
  viewBtn
);

const delBtn = `<button onClick={() => handleDeleteClick(record.id)} className="px-4 py-2 text-base font-medium text-red-600 dark:text-red-400 bg-white/30 dark:bg-slate-800/30 backdrop-blur-md border border-slate-200/50 dark:border-slate-700/50 shadow-sm rounded-lg transition-all hover:bg-white/60 dark:hover:bg-slate-700/60">
                            删除
                          </button>`;
content = content.replace(
  /<button onClick=\{\(\) => handleDeleteClick\(record\.id\)\} className="text-red-600 hover:text-red-900 dark:text-red-400 dark:hover:text-red-300 font-medium text-sm">\s*删除\s*<\/button>/g,
  delBtn
);


// 6. Append Pagination Controls below the table
const paginationUI = `</table>
                
                {totalPages > 1 && (
                  <div className="flex items-center justify-center gap-4 p-4 border-t border-slate-200/60 dark:border-slate-700/60 bg-slate-50/30 dark:bg-slate-900/30 backdrop-blur-md">
                    <button 
                      onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                      className="px-4 py-2 rounded-lg text-sm font-medium bg-white/50 dark:bg-slate-800/50 border border-slate-200/50 dark:border-slate-700/50 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-white dark:hover:bg-slate-800 transition-colors"
                    >
                      上一页
                    </button>
                    <span className="text-sm font-medium text-slate-600 dark:text-slate-400">
                      第 {currentPage} 页 / 共 {totalPages} 页
                    </span>
                    <button 
                      onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                      disabled={currentPage === totalPages}
                      className="px-4 py-2 rounded-lg text-sm font-medium bg-white/50 dark:bg-slate-800/50 border border-slate-200/50 dark:border-slate-700/50 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-white dark:hover:bg-slate-800 transition-colors"
                    >
                      下一页
                    </button>
                  </div>
                )}`;

// We replace the exact closing </table> for the main list view.
// It should be the first </table> in the file.
content = content.replace(/<\/table>/, paginationUI);


fs.writeFileSync(file, content, 'utf8');
console.log('UI Polish Patched successfully.');
