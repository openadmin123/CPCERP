const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'server/routes/plm.ts');
let content = fs.readFileSync(file, 'utf8');

const jsonValidatorStr = `
const safeParseJSON = (str: any) => {
  if (!str) return '[]';
  try {
    JSON.parse(str);
    return str;
  } catch (e) {
    throw new Error('无效的 JSON 数据格式');
  }
};
`;

// Insert after safeUpload
content = content.replace(/const safeUpload = .*?};\n/s, match => match + '\n' + jsonValidatorStr);

// In POST and PUT, apply safeParseJSON
content = content.replace(/materials_data: materialsData \|\| '\[\]',/g, "materials_data: safeParseJSON(materialsData),");
content = content.replace(/statuses_data: statusesData \|\| '\[\]',/g, "statuses_data: safeParseJSON(statusesData),");
content = content.replace(/rectification_records_json: rectificationRecordsJson \|\| '\[\]'/g, "rectification_records_json: safeParseJSON(rectificationRecordsJson)");

// Add DELETE route
const deleteRoute = `
// DELETE /api/plm/:id
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const existing = await db('plm_products').where({ id }).first();
    if (!existing) {
      return res.status(404).json({ error: '档案不存在' });
    }
    
    await db('plm_products').where({ id }).del();
    res.json({ message: '档案已成功删除' });
  } catch (error: any) {
    console.error('[DB DELETE PLM ERROR]:', error);
    res.status(500).json({ error: error.message || error.toString() });
  }
});

export default router;
`;

content = content.replace(/export default router;/, deleteRoute);

fs.writeFileSync(file, content, 'utf8');
console.log('Backend patched successfully.');
