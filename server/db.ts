import knex from 'knex';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

const isMysql = process.env.DB_CLIENT === 'mysql';

let config: knex.Knex.Config;

if (isMysql) {
  config = {
    client: 'mysql2',
    connection: {
      host: process.env.DB_HOST,
      port: parseInt(process.env.DB_PORT || '3306', 10),
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME
    }
  };
} else {
  config = {
    client: 'better-sqlite3',
    connection: {
      filename: path.join(process.cwd(), 'dev2.sqlite3')
    },
    useNullAsDefault: true,
    pool: {
      afterCreate: (conn: any, cb: any) => {
        conn.pragma('journal_mode = WAL');
        conn.pragma('foreign_keys = ON');
        cb(null, conn);
      }
    }
  };
}

export const db = knex(config);

export async function initDb() {
  try {
    const hasMaterials = await db.schema.hasTable('materials');
    if (!hasMaterials) {
      await db.schema.createTable('materials', (table) => {
        table.string('id').primary();
        table.string('sku').notNullable().unique();
        table.string('name').notNullable();
        table.decimal('price', 12, 4).notNullable();
        table.string('unit').notNullable();
        table.string('supplier');
        table.string('image_url');
        table.string('invoice_item_name').notNullable().defaultTo('');
        table.boolean('is_archived').defaultTo(false);
        table.decimal('stock', 12, 4).defaultTo(0);
        table.timestamps(true, true);
      });
    } else {
      const hasImg = await db.schema.hasColumn('materials', 'image_url');
      if (!hasImg) {
        await db.schema.table('materials', (table) => {
          table.string('image_url').defaultTo('');
        });
      }
      
      const hasStock = await db.schema.hasColumn('materials', 'stock');
      if (!hasStock) {
        await db.schema.table('materials', (table) => {
          table.decimal('stock', 12, 4).defaultTo(0);
        });
      }

      const hasInvoiceItemName = await db.schema.hasColumn('materials', 'invoice_item_name');
      if (!hasInvoiceItemName) {
        await db.schema.table('materials', (table) => {
          table.string('invoice_item_name').notNullable().defaultTo('');
        });
      }
    }

    const hasProducts = await db.schema.hasTable('products');
    if (!hasProducts) {
      await db.schema.createTable('products', (table) => {
        table.string('id').primary();
        table.string('sku').notNullable().unique();
        table.string('name').notNullable();
        table.string('shop');
        table.string('brand');
        table.string('image_url');
        table.decimal('packaging_cost', 12, 4).defaultTo(0);
        table.decimal('labor_cost', 12, 4).defaultTo(0);
        table.decimal('shipping_cost', 12, 4).defaultTo(0);
        table.decimal('misc_cost', 12, 4).defaultTo(0);
        table.decimal('settlement_diff', 12, 4).defaultTo(0);
        table.decimal('latest_purchase_price', 12, 4).nullable();
        table.text('price_history').defaultTo('[]');
        table.boolean('is_archived').defaultTo(false);
        table.timestamps(true, true);
      });
    } else {
      const hasPriceHistory = await db.schema.hasColumn('products', 'price_history');
      if (!hasPriceHistory) {
        await db.schema.table('products', (table) => {
          table.text('price_history').defaultTo('[]');
        });
      }
      const hasSettlementDiff = await db.schema.hasColumn('products', 'settlement_diff');
      if (!hasSettlementDiff) {
        await db.schema.table('products', (table) => {
          table.decimal('settlement_diff', 12, 4).defaultTo(0);
        });
      }
      const hasLatestPurchasePrice = await db.schema.hasColumn('products', 'latest_purchase_price');
      if (!hasLatestPurchasePrice) {
        await db.schema.table('products', (table) => {
          table.decimal('latest_purchase_price', 12, 4).nullable();
        });
      }
    }

    const hasBoms = await db.schema.hasTable('boms');
    if (!hasBoms) {
      await db.schema.createTable('boms', (table) => {
        table.string('id').primary();
        table.string('product_id').references('id').inTable('products').onDelete('CASCADE');
        table.string('material_id').references('id').inTable('materials').onDelete('RESTRICT');
        table.decimal('quantity', 12, 4).notNullable();
        table.boolean('is_archived').defaultTo(false);
        table.timestamps(true, true);
      });
    }

    const hasOrders = await db.schema.hasTable('purchase_orders');
    if (!hasOrders) {
      await db.schema.createTable('purchase_orders', (table) => {
        table.string('id').primary();
        table.string('order_no').notNullable().unique();
        table.string('order_sequence_no').defaultTo('');
        table.string('product_id').notNullable().references('id').inTable('products').onDelete('RESTRICT');
        table.integer('quantity_pairs').notNullable();
        table.string('creator_id').notNullable();
        table.string('creator_name').notNullable();
        table.string('status').defaultTo('pending');
        table.decimal('total_estimated_cost', 12, 4).notNullable();
        table.boolean('is_archived').defaultTo(false);
        table.timestamps(true, true);
      });
    } else {
      const hasOrderSeqNo = await db.schema.hasColumn('purchase_orders', 'order_sequence_no');
      if (!hasOrderSeqNo) {
        await db.schema.table('purchase_orders', (table) => {
          table.string('order_sequence_no').defaultTo('');
        });
      }
    }

    const hasOutbound = await db.schema.hasTable('outbound_orders');
    if (!hasOutbound) {
      await db.schema.createTable('outbound_orders', (table) => {
        table.string('id').primary();
        table.string('po_id').nullable();
        table.string('order_sequence_no').nullable(); // 暂时移除 unique 约束，等待手工清洗
        table.text('markup_data').defaultTo('[]');
        table.text('calculation_data').nullable();
        table.boolean('is_printed').defaultTo(false);
        table.string('outbound_date').nullable();
        table.string('invoice_no').nullable();
        table.boolean('is_invoiced').defaultTo(false);
        table.boolean('is_paid').defaultTo(false);
        table.boolean('is_financials_locked').defaultTo(false);
        table.string('shipping_img_url').nullable();
        table.string('payment_img_url').nullable();
        table.text('receipt_img_urls').nullable();
        table.text('purchase_receipt_img_urls').nullable();
        table.text('order_nos').nullable();
        table.text('product_skus').nullable();
        table.text('product_names').nullable();
        table.decimal('total_quantity_pairs', 12, 4).defaultTo(0);
        table.decimal('total_estimated_cost', 12, 4).defaultTo(0);
        table.string('latest_po_created_at').nullable();
        table.timestamps(true, true);
      });
    } else {
      const hasOutboundDate = await db.schema.hasColumn('outbound_orders', 'outbound_date');
      if (!hasOutboundDate) {
        await db.schema.alterTable('outbound_orders', (table) => {
          table.string('outbound_date').nullable();
          table.string('invoice_no').nullable();
          table.boolean('is_invoiced').defaultTo(false);
          table.boolean('is_paid').defaultTo(false);
          table.string('shipping_img_url').nullable();
          table.string('payment_img_url').nullable();
        });
      }
      const hasFinancialsLocked = await db.schema.hasColumn('outbound_orders', 'is_financials_locked');
      if (!hasFinancialsLocked) {
        await db.schema.alterTable('outbound_orders', (table) => {
          table.boolean('is_financials_locked').defaultTo(false);
        });
      }
      const hasReceiptImgUrls = await db.schema.hasColumn('outbound_orders', 'receipt_img_urls');
      if (!hasReceiptImgUrls) {
        await db.schema.alterTable('outbound_orders', (table) => {
          table.text('receipt_img_urls').nullable();
        });
      }
      const hasPurchaseReceiptImgUrls = await db.schema.hasColumn('outbound_orders', 'purchase_receipt_img_urls');
      if (!hasPurchaseReceiptImgUrls) {
        await db.schema.alterTable('outbound_orders', (table) => {
          table.text('purchase_receipt_img_urls').nullable();
        });
      }
      const hasCalculationData = await db.schema.hasColumn('outbound_orders', 'calculation_data');
      if (!hasCalculationData) {
        await db.schema.alterTable('outbound_orders', (table) => {
          table.text('calculation_data').nullable();
        });
      }
      const hasOrderSequenceNo = await db.schema.hasColumn('outbound_orders', 'order_sequence_no');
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
      }
    }

    const hasOrderItems = await db.schema.hasTable('purchase_order_items');
    if (!hasOrderItems) {
      await db.schema.createTable('purchase_order_items', (table) => {
        table.string('id').primary();
        table.string('order_id').references('id').inTable('purchase_orders').onDelete('CASCADE');
        table.string('material_id').notNullable().references('id').inTable('materials').onDelete('RESTRICT');
        table.decimal('quantity_needed', 12, 4).notNullable();
        table.decimal('price', 12, 4).notNullable();
        table.string('unit').notNullable();
        table.decimal('total_cost', 12, 4).notNullable();
      });
    }

    const hasUsers = await db.schema.hasTable('users');
    if (!hasUsers) {
      await db.schema.createTable('users', (table) => {
        table.string('id').primary();
        table.string('username').notNullable().unique();
        table.string('password_hash').notNullable();
        table.string('name').notNullable();
        table.string('role').notNullable();
        table.timestamps(true, true);
      });
      // Insert default users
      await db('users').insert([
        { id: 'u-1', username: 'admin', password_hash: 'hash_586034f', name: '张厂长 (管理员)', role: 'admin' },
        { id: 'u-2', username: 'buyer1', password_hash: 'hash_57df92b1', name: '李采购 (采购员)', role: 'buyer' } // hashes derived from db.ts INITIAL_USERS logic (admin123 -> hash_4b0253, buyer123 -> hash_57df92b1 based on standard java hash equivalent done in TS if consistent, actually we should re-hash if necessary, but string hash is fine or just those exact strings. The `hashPassword('admin123')` returns 'hash_4b0253' and 'hash_57df92b1'.)
      ]);
    }

    
    const hasPlmProducts = await db.schema.hasTable('plm_products');
    if (!hasPlmProducts) {
      await db.schema.createTable('plm_products', (table) => {
        table.string('id').primary();
        table.string('sku').notNullable().unique();
        table.string('last_code').nullable();
        table.string('image_url').nullable();
        table.text('materials_data').nullable();
        table.text('statuses_data').nullable();
        table.string('current_status_name').defaultTo('未开始');
        table.datetime('status_updated_at').nullable();
        table.decimal('progress_percent', 5, 2).defaultTo(0);
        table.decimal('factory_price', 12, 4).defaultTo(0);
        table.integer('fitting_count').defaultTo(0);
        table.text('fitting_summary').nullable();
        table.text('rectification_records_json').nullable();
        table.timestamps(true, true);
      });
    } else {
      const hasFittingCount = await db.schema.hasColumn('plm_products', 'fitting_count');
      if (!hasFittingCount) {
        await db.schema.alterTable('plm_products', (table) => {
          table.integer('fitting_count').defaultTo(0);
          table.text('fitting_summary').nullable();
          table.text('rectification_records_json').nullable();
        });
      }
    }

    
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

    
    try {
      const hasOrderNos = await db.schema.hasColumn('outbound_orders', 'order_nos');
      if (!hasOrderNos) {
        await db.schema.alterTable('outbound_orders', (table) => {
          table.text('order_nos').nullable();
          table.text('product_skus').nullable();
          table.text('product_names').nullable();
          table.decimal('total_quantity_pairs', 12, 4).defaultTo(0);
          table.decimal('total_estimated_cost', 12, 4).defaultTo(0);
          table.string('latest_po_created_at').nullable();
        });
      }
    } catch(e) {
      console.warn('Caching columns error', e);
    }

    


    const hasActionLogs = await db.schema.hasTable('action_logs');
    if (!hasActionLogs) {
      await db.schema.createTable('action_logs', (table) => {
        table.string('id').primary();
        table.string('username').notNullable();
        table.string('role').notNullable();
        table.string('ip').notNullable();
        table.string('action').notNullable();
        table.text('details').notNullable();
        table.timestamps(true, true);
      });
    }
  } catch (error) {
    console.error('Database initialization error:', error);
  }
}
