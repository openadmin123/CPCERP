import { db } from './server/db';
import { syncOutboundOrder } from './server/services/sync';

async function run() {
  try {
    const sequences = await db('purchase_orders')
      .whereNotIn('status', ['canceled', '废弃阻截'])
      .whereNotNull('order_sequence_no')
      .distinct('order_sequence_no');
      
    for (const seq of sequences) {
      if (seq.order_sequence_no) {
        await syncOutboundOrder(seq.order_sequence_no);
      }
    }
    console.log("Backfill complete");
  } catch(e) {
    console.error(e);
  } finally {
    db.destroy();
  }
}
run();
