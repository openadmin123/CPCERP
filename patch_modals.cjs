const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/OutboundModule.tsx');
let content = fs.readFileSync(file, 'utf8');

const helper = `  const mergeOrderItems = (details: any[]) => {
    const map = new Map();
    details.forEach(d => {
      const matId = d.materialId || d.material_id;
      if (!map.has(matId)) {
        map.set(matId, { ...d, quantityNeeded: new BigNumber(d.quantityNeeded || 0), totalCost: new BigNumber(d.totalCost || 0) });
      } else {
        const existing = map.get(matId);
        existing.quantityNeeded = existing.quantityNeeded.plus(d.quantityNeeded || 0);
        existing.totalCost = existing.totalCost.plus(d.totalCost || 0);
      }
    });
    return Array.from(map.values()).map(d => ({
      ...d,
      quantityNeeded: d.quantityNeeded.toNumber(),
      totalCost: d.totalCost.toNumber()
    }));
  };
`;

// Insert the helper right after the state declarations
content = content.replace('  // Modal configuration', helper + '\n  // Modal configuration');

// Apply merge to handleOpenShipModal
const shipModalTarget = `const details = Array.isArray(res.data) ? res.data : [];`;
const shipModalReplacement = `const details = mergeOrderItems(Array.isArray(res.data) ? res.data : []);`;
content = content.replace(shipModalTarget, shipModalReplacement);

// Apply merge to handleOpenPrintModal
const printModalTarget = `const details = Array.isArray(res.data) ? res.data : [];`;
const printModalReplacement = `const details = mergeOrderItems(Array.isArray(res.data) ? res.data : []);`;
content = content.replace(printModalTarget, printModalReplacement);

// Apply merge to handleOpenFinModal
const finModalTarget = `const details = Array.isArray(res.data) ? res.data : [];`;
const finModalReplacement = `const details = mergeOrderItems(Array.isArray(res.data) ? res.data : []);`;
content = content.replace(finModalTarget, finModalReplacement);

fs.writeFileSync(file, content, 'utf8');
