const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/StatusModule.tsx');
let content = fs.readFileSync(file, 'utf8');

const target = `      // 2. Isolate update to the specific Product unconditionally
      const prodsRes = await api.get('/products');
      const prods = Array.isArray(prodsRes.data) ? prodsRes.data : [];
      const targetProd = prods.find((p: any) => p.id === settlementTargetPO.productId);
      
      const matsRes = await api.get('/materials');
      const mats = Array.isArray(matsRes.data) ? matsRes.data : [];
      
      if (targetProd) {
          let absoluteMatSum = 0;
          
          let bomsList: any[] = [];
          try {
             // Fetch real BOM list
             const bomsRes = await api.get(\`/products/\${targetProd.id}/boms\`);
             bomsList = Array.isArray(bomsRes.data) ? bomsRes.data : [];
          } catch(e) {
             console.error('Fetch boms failed', e);
          }
          
          bomsList.forEach((b: any) => {
              const matId = b.materialId || b.material_id;
              const quantity = b.quantityPerPair || b.quantity || 0;
              
              const m = mats.find((m: any) => m.id === matId);
              const settledItem = settlementDetails.find((s: any) => s.materialId === matId);
              
              let effectiveUnitPrice = 0;
              if (settledItem && settledItem.qty > 0) {
                  effectiveUnitPrice = (parseFloat(settledItem.inputCostStr) || 0) / settledItem.qty;
              } else if (m) {
                  effectiveUnitPrice = m.price || 0;
              }
              
              absoluteMatSum += Number((quantity * effectiveUnitPrice).toFixed(4));
          });
          
          const fixedCosts = (targetProd.packagingCost || 0) + (targetProd.laborCost || 0) + (targetProd.shippingCost || 0) + (targetProd.miscCost || 0);
          const snapshotPurchasePrice = Number((absoluteMatSum + fixedCosts).toFixed(4));
          
          const pHistory = Array.isArray(targetProd.priceHistory) 
              ? targetProd.priceHistory 
              : (typeof targetProd.priceHistory === 'string' ? JSON.parse(targetProd.priceHistory) : []);
              
          pHistory.push({
              date: new Date().toISOString(),
              previousCost: targetProd.latestPurchasePrice || 0,
              newCost: snapshotPurchasePrice,
              reason: \`核销单 [\${settlementTargetPO.orderNo}] 绝对覆盖 (新采购单价重新核算)\`
          });
          
          await api.put(\`/products/\${targetProd.id}\`, {
              ...targetProd,
              latestPurchasePrice: snapshotPurchasePrice,
              priceHistory: pHistory
          });
      }`;

const replacement = `      // 2. (已移除) 产品价格更新已下沉至后端事务内，确保事务一致性。`;

content = content.replace(target, replacement);

fs.writeFileSync(file, content, 'utf8');
