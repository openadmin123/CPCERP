const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'server/routes/orders.ts');
let content = fs.readFileSync(file, 'utf8');

if (!content.includes("import { syncOutboundOrder }")) {
  content = content.replace("import { db } from '../db';", "import { db } from '../db';\nimport { syncOutboundOrder } from '../services/sync';");
}

// In POST /, we need to add the sync call after the transaction succeeds.
const postTarget = `res.json({ message: '采购订单创建成功', id: orderId, orderNo: orderNo });
  } catch (error: any) {`;
const postReplacement = `
    if (orderSequenceNo) {
      await syncOutboundOrder(orderSequenceNo);
    }
    res.json({ message: '采购订单创建成功', id: orderId, orderNo: orderNo });
  } catch (error: any) {`;
content = content.replace(postTarget, postReplacement);

// In PUT /:id/status, we need to fetch the orderSequenceNo to sync
const putStatusTarget = `res.json({ message: '状态更新成功' });
  } catch (error: any) {`;
const putStatusReplacement = `
    const updatedOrder = await db('purchase_orders').where({ id: req.params.id }).first();
    if (updatedOrder && updatedOrder.order_sequence_no) {
      await syncOutboundOrder(updatedOrder.order_sequence_no);
    }
    res.json({ message: '状态更新成功' });
  } catch (error: any) {`;
content = content.replace(putStatusTarget, putStatusReplacement);

fs.writeFileSync(file, content, 'utf8');
