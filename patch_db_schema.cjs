const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'server/db.ts');
let content = fs.readFileSync(file, 'utf8');

// 1. 新建表时，增加 po_id 并且去掉 order_sequence_no 的 unique 约束
const targetCreateTable = `    const hasOutbound = await db.schema.hasTable('outbound_orders');
    if (!hasOutbound) {
      await db.schema.createTable('outbound_orders', (table) => {
        table.string('id').primary();
        table.string('order_sequence_no').nullable().unique();`;

const replacementCreateTable = `    const hasOutbound = await db.schema.hasTable('outbound_orders');
    if (!hasOutbound) {
      await db.schema.createTable('outbound_orders', (table) => {
        table.string('id').primary();
        table.string('po_id').nullable();
        table.string('order_sequence_no').nullable(); // 暂时移除 unique 约束，等待手工清洗`;

content = content.replace(targetCreateTable, replacementCreateTable);

// 2. 如果表已存在但没有 order_sequence_no，添加时也不要加 unique 约束
const targetAlterSeqNo = `      const hasOrderSequenceNo = await db.schema.hasColumn('outbound_orders', 'order_sequence_no');
      if (!hasOrderSequenceNo) {
        await db.schema.alterTable('outbound_orders', (table) => {
          table.string('order_sequence_no').nullable().unique();
        });
      }`;

const replacementAlterSeqNo = `      const hasOrderSequenceNo = await db.schema.hasColumn('outbound_orders', 'order_sequence_no');
      if (!hasOrderSequenceNo) {
        await db.schema.alterTable('outbound_orders', (table) => {
          table.string('order_sequence_no').nullable(); // 暂时移除 unique 约束
        });
      }
      
      const hasPoId = await db.schema.hasColumn('outbound_orders', 'po_id');
      if (!hasPoId) {
        await db.schema.alterTable('outbound_orders', (table) => {
          table.string('po_id').nullable(); // 保留对老数据的兼容性
        });
      }`;

content = content.replace(targetAlterSeqNo, replacementAlterSeqNo);

fs.writeFileSync(file, content, 'utf8');
