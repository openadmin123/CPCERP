import { db } from './server/db.js';

async function query() {
    const prods = await db('products').select('*');
    console.log('Products:', prods.length);
    const mats = await db('materials').select('*');
    console.log('Materials:', mats.length);
    const boms = await db('boms').select('*');
    console.log('BOMs:', boms.length);
    
    console.log('First material:', mats[0]);
    console.log('First product:', prods[0]);
    
    await db.destroy();
}
query();
