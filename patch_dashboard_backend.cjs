const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'server/routes/dashboard.ts');
let content = fs.readFileSync(file, 'utf8');

const safeParseStr = `
const safeParseJSON = (str: any) => {
  if (!str) return [];
  try {
    return JSON.parse(str);
  } catch (e) {
    return [];
  }
};
`;

content = content.replace(/const router = Router\(\);/, 'const router = Router();\n' + safeParseStr);

// Fix #3: Remove is_archived: false for materials
content = content.replace(
  /const materials = await db\('materials'\)\.select\('\*'\)\.where\('is_archived', false\);/,
  "const materials = await db('materials').select('*');" // Fetch all materials so BOMs have historical costs
);

// Fix #5: Use safeParseJSON
content = content.replace(
  /priceHistory: p\.price_history \? JSON\.parse\(p\.price_history\) : \[\]/g,
  "priceHistory: safeParseJSON(p.price_history)"
);

fs.writeFileSync(file, content, 'utf8');
console.log('Backend patched successfully.');
