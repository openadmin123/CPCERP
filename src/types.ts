/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type UserRole = 'admin' | 'buyer';

export interface User {
  id: string;
  username: string;
  passwordHash: string; // Simulated secure hashed passwords
  name: string;
  role: UserRole;
  createdAt: string;
}

export interface Material {
  id: string;
  sku: string; // Unique Material SKU
  name: string;
  imageUrl: string;
  price: number; // Unit price
  unit: string; // e.g., 米, 码, 平方米, 个, 双
  supplier: string;
  invoiceItemName: string;
  stock?: number; // Current stock inventory
  createdAt: string;
  updatedAt: string;
  isArchived: boolean; // Soft disable
}

export interface BOMItem {
  id: string;
  productId: string;
  materialId: string;
  quantityPerPair: number; // Consumption per pair of shoes (double, e.g. 0.03)
}

export interface Product {
  id: string;
  sku: string; // Unique Product SKU
  name: string;
  imageUrl: string;
  shop: string; // e.g., 淘宝店铺A, 独立站
  brand: string; // e.g., 耐克, 绝色双娇
  packagingCost?: number; // 包装费 (¥)
  laborCost?: number; // 人工费 (¥)
  shippingCost?: number; // 运费 (¥)
  miscCost?: number; // 杂费 (¥)
  settlementDiff?: number; // 核销结算差额 (¥)
  latestPurchasePrice?: number | null; // 独立快照存储的最新采购价 (¥)
  priceHistory?: { date: string; previousCost: number; newCost: number; reason: string }[];
  createdAt: string;
  isArchived: boolean; // Soft disable
}

export type POStatus = 'pending' | 'processing' | 'completed' | 'canceled';

export interface PurchaseOrder {
  id: string;
  orderNo: string; // e.g. PO-YYYYMMDD-XXXX
  orderSequenceNo?: string; // New: 订单序列号
  productId: string;
  productSku: string;
  productName: string;
  quantityPairs: number; // Number of pairs to manufacture
  creatorId: string;
  creatorName: string;
  status: POStatus;
  createdAt: string;
  totalEstimatedCost?: number;
}

export interface PurchaseOrderDetail {
  id: string;
  orderId: string;
  materialId: string;
  materialSku: string;
  materialName: string;
  quantityNeeded: number; // total quantity = quantityPerPair * quantityPairs
  price: number;
  unit: string;
  totalCost: number;
}

export interface AuditLog {
  id: string;
  username: string;
  role: UserRole;
  ip: string;
  action: string;
  details: string;
  timestamp: string;
}
