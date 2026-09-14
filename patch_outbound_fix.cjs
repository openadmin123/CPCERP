const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'src/components/OutboundModule.tsx');
let content = fs.readFileSync(file, 'utf8');

const target = `  const mergeOrderItems = (details: any[]) => {
    setOutboundOrders(rawOrders);
      setProducts(Array.isArray(prodsRes.data) ? prodsRes.data : []);
      setMaterials(Array.isArray(matsRes.data) ? matsRes.data : []);
    } catch (e) {
      showToast('加载数据失败', 'err');
    } finally { setIsLoading(false); }
  };`;

const replacement = `  const mergeOrderItems = (details: any[]) => {
    const map = new Map();
    for (const d of details) {
      const mid = d.materialId || d.material_id;
      if (map.has(mid)) {
        const existing = map.get(mid);
        existing.quantityNeeded = new BigNumber(existing.quantityNeeded).plus(d.quantityNeeded || 0).toNumber();
        existing.totalCost = new BigNumber(existing.totalCost).plus(d.totalCost || 0).toNumber();
      } else {
        map.set(mid, { ...d, quantityNeeded: new BigNumber(d.quantityNeeded || 0).toNumber(), totalCost: new BigNumber(d.totalCost || 0).toNumber() });
      }
    }
    return Array.from(map.values());
  };

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [ordersRes, prodsRes, matsRes] = await Promise.all([
        api.get('/outbound'),
        api.get('/products'),
        api.get('/materials')
      ]);
      const rawOrders = Array.isArray(ordersRes.data) ? ordersRes.data : [];
      setOutboundOrders(rawOrders);
      setProducts(Array.isArray(prodsRes.data) ? prodsRes.data : []);
      setMaterials(Array.isArray(matsRes.data) ? matsRes.data : []);
    } catch (e) {
      showToast('加载数据失败', 'err');
    } finally { setIsLoading(false); }
  };

  useEffect(() => {
    loadData();
  }, []);`;

content = content.replace(target, replacement);

fs.writeFileSync(file, content, 'utf8');
