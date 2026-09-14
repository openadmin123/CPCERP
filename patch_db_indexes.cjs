const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'server/db.ts');
let content = fs.readFileSync(file, 'utf8');

// We will inject the index creation logic after the schema creations
const indexLogic = `
    // Add Indexes for big data performance
    try {
      const hasPoSeqIndex = await db.schema.hasColumn('purchase_orders', 'order_sequence_no');
      if (hasPoSeqIndex) {
        // Try creating index, catch if exists
        await db.schema.alterTable('purchase_orders', t => {
          t.index(['order_sequence_no'], 'idx_po_seq');
          t.index(['status'], 'idx_po_status');
        }).catch(() => {});
      }
      
      const hasOutboundSeqIndex = await db.schema.hasColumn('outbound_orders', 'order_sequence_no');
      if (hasOutboundSeqIndex) {
        await db.schema.alterTable('outbound_orders', t => {
          t.index(['order_sequence_no'], 'idx_outbound_seq');
        }).catch(() => {});
      }
    } catch(e) {
      console.warn('Indexes might already exist', e.message);
    }
`;

content = content.replace("const hasActionLogs = await db.schema.hasTable('action_logs');", indexLogic + "\n    const hasActionLogs = await db.schema.hasTable('action_logs');");

fs.writeFileSync(file, content, 'utf8');
