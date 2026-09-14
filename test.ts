import crypto from 'crypto';
import { db } from './server/db.js';

async function test() {
    try {
        const productId = crypto.randomUUID();
        await db('products').insert({
            id: productId,
            sku: 'TX123' + Math.random(),
            name: 'Test Product',
        });
        console.log('product created:', productId);
        
        const matId = crypto.randomUUID();
        await db('materials').insert({
            id: matId,
            sku: 'MAT1' + Math.random(),
            name: 'Test Mat',
            price: 10,
            unit: 'kg'
        });
        console.log('material created:', matId);
        
        await db.transaction(async (trx) => {
            const inserts = [{
                id: crypto.randomUUID(),
                product_id: productId,
                material_id: matId,
                quantity: 1,
                is_archived: false
            }];
            await trx('boms').insert(inserts);
        });
        console.log('bom created');
    } catch (e) {
        console.error('ERROR:', e);
    } finally {
        await db.destroy();
    }
}
test();
