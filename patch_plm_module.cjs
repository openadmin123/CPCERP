const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/PlmModule.tsx');
let content = fs.readFileSync(file, 'utf8');

// 1. Update PlmRecord interface
content = content.replace(
  /interface PlmRecord \{[\s\S]*?created_at: string;\n\}/,
  `interface PlmRecord {
  id: string;
  sku: string;
  last_code: string;
  image_url: string;
  materials_data: string;
  statuses_data: string;
  current_status_name: string;
  status_updated_at: string;
  progress_percent: number;
  factory_price: number;
  fitting_count: number;
  fitting_summary: string;
  rectification_records_json: string;
  created_at: string;
}`
);

// 2. Add selectedRecordId state
content = content.replace(
  /  const \[searchTerm, setSearchTerm\] = useState\(''\);/,
  `  const [searchTerm, setSearchTerm] = useState('');\n  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);`
);

// 3. Add handleView function
const handleViewStr = `
  const handleView = (record: PlmRecord) => {
    setSelectedRecordId(record.id);
    setSku(record.sku || '');
    setLastCode(record.last_code || '');
    setFittingCount(record.fitting_count || 0);
    setFittingSummary(record.fitting_summary || '');
    
    try {
      setRectificationRecords(JSON.parse(record.rectification_records_json || '[]'));
    } catch {
      setRectificationRecords([]);
    }
    
    try {
      setMaterials(JSON.parse(record.materials_data || '{}'));
    } catch {
      // Keep default
    }
    
    try {
      setPhases(JSON.parse(record.statuses_data || '{}'));
    } catch {
      // Keep default
    }
    
    setImagePreview(record.image_url ? (record.image_url.startsWith('http') ? record.image_url : \`\${api.defaults.baseURL?.replace('/api', '')}\${record.image_url}\`) : '');
    setImageFile(null);
    setIsFormOpen(true);
  };
`;
content = content.replace(/  const handleSubmit = async \(\) => \{/, handleViewStr + '\n  const handleSubmit = async () => {');

// 4. Update handleSubmit to support PUT
content = content.replace(
  /      await api\.post\('\/plm', formData, \{\n        headers: \{ 'Content-Type': 'multipart\/form-data' \}\n      \}\);/,
  `      if (selectedRecordId) {
        await api.put(\`/plm/\${selectedRecordId}\`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
      } else {
        await api.post('/plm', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
      }`
);

// 5. Update resetForm
content = content.replace(
  /    setSku\(''\);\n    setLastCode\(''\);/,
  `    setSku('');\n    setLastCode('');\n    setSelectedRecordId(null);`
);

// 6. Fix "新增开发" button (make sure it resets the form)
content = content.replace(
  /onClick=\{.*?setIsFormOpen\(true\).*?\}/,
  `onClick={() => { resetForm(); setIsFormOpen(true); }}`
);

// 7. Update "查看" button
content = content.replace(
  /<button className="text-indigo-600 hover:text-indigo-900 dark:text-indigo-400 dark:hover:text-indigo-300 font-medium text-sm">\s*查看\s*<\/button>/,
  `<button onClick={() => handleView(record)} className="text-indigo-600 hover:text-indigo-900 dark:text-indigo-400 dark:hover:text-indigo-300 font-medium text-sm">
                          查看
                        </button>`
);

fs.writeFileSync(file, content, 'utf8');
console.log('Patched PlmModule');
