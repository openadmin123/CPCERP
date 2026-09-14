import axios from 'axios';
axios.put('http://127.0.0.1:3000/api/products/5e71ad8c-c7ba-4b07-84de-caab51b5fa7b/boms', {
   boms: [{ materialId: 'd7c0855c-4db5-486f-84e1-69349b1e53c1', quantityPerPair: 2.5 }]
}).then((res) => console.log('success', res.data)).catch(e => {
    console.log("STATUS:", e.response?.status);
    console.log("DATA:", e.response?.data);
});
