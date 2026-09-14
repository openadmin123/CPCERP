const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/PlmModule.tsx');
let content = fs.readFileSync(file, 'utf8');

// 1. Add new state variables
const stateVars = `  const [lastCode, setLastCode] = useState('');
  const [fittingCount, setFittingCount] = useState(0);
  const [fittingSummary, setFittingSummary] = useState('');
  const [rectificationRecords, setRectificationRecords] = useState<string[]>([]);`;
content = content.replace(/  const \[lastCode, setLastCode\] = useState\(''\);/, stateVars);

// 2. Add empty SKU check and remove other validations
const submitLogic = `  const handleSubmit = async () => {
    if (!sku || sku.trim() === '') {
      alert('请输入款号 (SKU)，该字段为必填项！');
      return;
    }
    
    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('sku', sku.trim());
      formData.append('lastCode', lastCode);
      formData.append('materialsData', JSON.stringify(materials));
      formData.append('statusesData', JSON.stringify(phases));
      formData.append('currentStatusName', currentStatusName);
      formData.append('progressPercent', progressPercent.toString());
      formData.append('factoryPrice', factoryPrice.toString());
      formData.append('fittingCount', fittingCount.toString());
      formData.append('fittingSummary', fittingSummary);
      formData.append('rectificationRecordsJson', JSON.stringify(rectificationRecords));
      
      if (imageFile) {
        formData.append('productImg', imageFile);
      }

      await api.post('/plm', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      
      setIsFormOpen(false);
      resetForm();
      loadRecords();
    } catch (err: any) {
      console.error(err);
      if (err.response && err.response.data && err.response.data.error) {
        alert(err.response.data.error);
      } else {
        alert('保存失败，请检查网络或日志');
      }
    } finally {
      setIsSubmitting(false);
    }
  };`;
content = content.replace(/  const handleSubmit = async \(\) => \{[\s\S]*?  \};/, submitLogic);

// 3. Reset form
const resetLogic = `  const resetForm = () => {
    setSku('');
    setLastCode('');
    setFittingCount(0);
    setFittingSummary('');
    setRectificationRecords([]);
    setImageFile(null);`;
content = content.replace(/  const resetForm = \(\) => \{\n    setSku\(''\);\n    setLastCode\(''\);\n    setImageFile\(null\);/, resetLogic);

fs.writeFileSync(file, content, 'utf8');
console.log('PlmModule logic patched');
