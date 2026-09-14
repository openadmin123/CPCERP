import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('outbound uses the existing order-items route and scopes revoke sequence locally', () => {
  const source = read('src/components/OutboundModule.tsx');
  assert.equal(source.includes('/orders/sequence/'), false);
  assert.match(
    source,
    /const handleRevokeFin = async \(\) => \{[\s\S]*?const seqNo = String\(finTargetPO\.orderSequenceNo \|\| finTargetPO\.id \|\| ''\)\.trim\(\);/
  );
});

test('dashboard hooks and memo dependencies are stable', () => {
  const source = read('src/components/DashboardModule.tsx');
  const errorIndex = source.indexOf('if (error)');
  const searchHookIndex = source.indexOf("const [searchQuery, setSearchQuery] = useState('')");
  assert.ok(searchHookIndex !== -1 && searchHookIndex < errorIndex);
  assert.match(source, /\}, \[purchases, poDetails\]\);/);
  assert.match(source, /\}, \[selectedProducts, materials, boms\]\);/);
});

test('dashboard backend returns only active purchase details as numbers', () => {
  const source = read('server/routes/dashboard.ts');
  assert.match(source, /purchase_orders\.is_archived/);
  assert.match(source, /purchase_orders\.status/);
  assert.match(source, /totalCost:\s*parseFloat\(/);
});

test('orders and product inputs have minimum business validation', () => {
  const orders = read('server/routes/orders.ts');
  const products = read('server/routes/products.ts');
  assert.match(orders, /Number\.isInteger\(/);
  assert.match(orders, /quantityNumber.*<= 0/);
  assert.match(products, /BOM 材料和单双耗料量必须有效/);
  assert.match(products, /Number\.isFinite\(quantity\)/);
  assert.match(products, /whereNot\('status', 'canceled'\)/);
});

test('password updates allow an admin or the current user', () => {
  const source = read('server/routes/users.ts');
  assert.match(source, /user\?\.role === 'admin' \|\| user\?\.id === req\.params\.id/);
  assert.doesNotMatch(source, /router\.put\('\/:id\/password', requireAdmin,/);
});

test('new material form resets stock and import copy is not falsely atomic', () => {
  const material = read('src/components/MaterialModule.tsx');
  const product = read('src/components/ProductModule.tsx');
  assert.match(material, /const openAddModal[\s\S]*setStockStr\('0'\)/);
  assert.doesNotMatch(material, /原子性导入/);
  assert.doesNotMatch(product, /原子性导入/);
  assert.doesNotMatch(product, /materials\[0\]\?\.id.*quantityPerPair !== 1\.0/);
});

test('outbound print template includes the merged sequence number', () => {
  const source = read('src/components/OutboundModule.tsx');
  const printTargetIndex = source.indexOf('id="print-outbound-target"');
  assert.ok(printTargetIndex !== -1);
  const printSection = source.slice(printTargetIndex, printTargetIndex + 5000);
  assert.match(printSection, /合单序号/);
  assert.match(printSection, /printTargetPO\.orderSequenceNo/);
  assert.match(printSection, /print-outbound-sequence[^>]*text-red-600/);
  assert.match(source, /\.print-outbound-sequence[\s\S]*?color:\s*#dc2626\s*!important/);
  assert.match(source, /\.print-outbound-table[\s\S]*?table-layout:\s*auto\s*!important/);
  assert.match(source, /font-size:\s*10\.5pt\s*!important/);
  assert.match(source, /\.print-outbound-table thead[\s\S]*?display:\s*table-header-group/);
});
