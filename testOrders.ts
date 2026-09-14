import axios from 'axios';

const payload = {
  productId: 'dummy-id',
  quantityPairs: 10,
  creatorId: 'user-1',
  creatorName: 'admin',
  totalEstimatedCost: 100,
  items: [{
    materialId: 'mat-1',
    quantityNeeded: 2,
    price: 10,
    unit: 'kg',
    totalCost: 20
  }]
};

axios.post('http://127.0.0.1:3000/api/orders', payload).then(res => {
  console.log('Orders POST:', res.data);
}).catch(err => {
  console.error('Orders POST ERROR:', err.response?.data || err.message);
});
