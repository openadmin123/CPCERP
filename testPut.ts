import axios from 'axios';

async function testPut() {
    try {
        const prodId = '5e71ad8c-c7ba-4b07-84de-caab51b5fa7b'; // the Test Product
        const matId = 'd7c0855c-4db5-486f-84e1-69349b1e53c1'; // the Test Mat
        
        await axios.put(`http://localhost:3000/api/products/${prodId}/boms`, {
            boms: [
                { materialId: matId, quantityPerPair: 2.5 }
            ]
        });
        console.log("Success put boms");
    } catch (e: any) {
        console.error("PUT failed:", e.response?.data || e.message);
    }
}
testPut();
