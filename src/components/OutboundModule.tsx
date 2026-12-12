import React, { useState, useEffect } from 'react';
import { ClipboardList, ArrowLeft, Send, Printer, Search, PlayCircle, XCircle, Loader2, Download } from 'lucide-react';
import BigNumber from 'bignumber.js';
import { User } from '../types';
import api from '../api';
import ConfirmModal from './ConfirmModal';
import * as XLSX from 'xlsx';

interface OutboundModuleProps {
  currentUser: User;
}

const financialImageFields = [
  ['发货图', 'shippingImgUrls'],
  ['采购收据图片', 'purchaseReceiptImgUrls'],
  ['入库单签字', 'receiptImgUrls'],
  ['支付凭证', 'paymentImgUrls']
] as const;

const roundOutboundValue = (value: any) => {
  const number = new BigNumber(value ?? 0);
  return number.isFinite() ? number.toFixed(2) : '0.00';
};

const buildCalculationData = (details: any[], savedMarkup: any[]) => details.map((item: any) => {
  const saved = savedMarkup.find((entry: any) => entry.materialId === item.materialId);
  const quantity = roundOutboundValue(item.quantityNeeded ?? item.qty);
  const inboundUnitPrice = roundOutboundValue(item.price ?? item.inboundPrice ?? 0);
  const unitPrice = roundOutboundValue(saved?.outboundPrice ?? item.outboundPrice ?? 0);
  const inboundAmount = roundOutboundValue(new BigNumber(quantity).times(inboundUnitPrice));
  const amount = roundOutboundValue(new BigNumber(quantity).times(unitPrice));
  const profit = roundOutboundValue(new BigNumber(amount).minus(inboundAmount));

  return {
    materialId: item.materialId,
    sku: item.materialSku || item.sku || '',
    quantity,
    inboundUnitPrice,
    unitPrice,
    inboundAmount,
    amount,
    profit
  };
});

const getCalculationData = (details: any[], savedMarkup: any[], savedCalculationData: any[]) => {
  const fallback = buildCalculationData(details, savedMarkup);
  if (!Array.isArray(savedCalculationData) || savedCalculationData.length === 0) {
    return fallback;
  }

  const savedByMaterialId = new Map(savedCalculationData.map((item: any) => [item.materialId, item]));
  return fallback.map((item: any) => savedByMaterialId.get(item.materialId) || item);
};

export default function OutboundModule({ currentUser }: OutboundModuleProps) {
  const getSequenceNo = (po: any) => String(po.orderSequenceNo || po.id || '').trim();

  const [isLoading, setIsLoading] = useState(true);
  const [outboundOrders, setOutboundOrders] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [materials, setMaterials] = useState<any[]>([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [message, setMessage] = useState({ text: '', type: '' });

  const [shipModalOpen, setShipModalOpen] = useState(false);
  const [shipTargetPO, setShipTargetPO] = useState<any>(null);
  const [shipDetails, setShipDetails] = useState<any[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmPrintModal, setConfirmPrintModal] = useState<{isOpen: boolean, poToPrint: any | null}>({isOpen: false, poToPrint: null});
  const [finModalOpen, setFinModalOpen] = useState(false);
  const [finTargetPO, setFinTargetPO] = useState<any>(null);
  const [finData, setFinData] = useState<any>({
    invoiceNo: '',
    isInvoiced: false,
    isPaid: false,
    existingShippingUrls: [],
    shippingFiles: [],
    existingPaymentUrls: [],
    paymentFiles: [],
    existingReceiptUrls: [],
    receiptFiles: [],
    existingPurchaseReceiptUrls: [],
    purchaseReceiptFiles: [],
    originalShippingUrls: [],
    originalPaymentUrls: [],
    originalReceiptUrls: [],
    originalPurchaseReceiptUrls: []
  });
  const [isFinSaving, setIsFinSaving] = useState(false);
  const [bulkProfitInput, setBulkProfitInput] = useState('');
  const [zoomImgUrl, setZoomImgUrl] = useState<string | null>(null);

  const [countdownModalOpen, setCountdownModalOpen] = useState(false);
  const [countdownMessage, setCountdownMessage] = useState('');
  const [countdownValue, setCountdownValue] = useState(3);
  const [countdownAction, setCountdownAction] = useState<'save' | 'revoke' | null>(null);

  useEffect(() => {
    if (!countdownModalOpen || countdownValue <= 0) return;

    const timer = window.setTimeout(() => {
      setCountdownValue(value => Math.max(0, value - 1));
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [countdownModalOpen, countdownValue]);

  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [printTargetPO, setPrintTargetPO] = useState<any>(null);
  const [finMetrics, setFinMetrics] = useState<any>({ qty: 0, inbound: 0, outbound: 0, profit: 0 });




  const mergeOrderItems = (details: any[]) => {
    const map = new Map();
    for (const d of details) {
      const mid = d.materialId || d.material_id;
      if (map.has(mid)) {
        const existing = map.get(mid);
        existing.quantityNeeded = new BigNumber(existing.quantityNeeded).plus(d.quantityNeeded || 0).toNumber();
        existing.totalCost = new BigNumber(existing.totalCost).plus(d.totalCost || 0).toNumber();
        existing.price = existing.quantityNeeded > 0 
          ? new BigNumber(existing.totalCost).dividedBy(existing.quantityNeeded).toNumber() 
          : 0;
      } else {
        map.set(mid, { 
          ...d, 
          quantityNeeded: new BigNumber(d.quantityNeeded || 0).toNumber(), 
          totalCost: new BigNumber(d.totalCost || 0).toNumber(),
          price: new BigNumber(d.price || 0).toNumber()
        });
      }
    }
    return Array.from(map.values());
  };

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [ordersRes, prodsRes, matsRes] = await Promise.all([
        api.get('/outbound'),
        api.get('/products'),
        api.get('/materials')
      ]);
      const rawOrders = Array.isArray(ordersRes.data) ? ordersRes.data : [];
      setOutboundOrders(rawOrders);
      setProducts(Array.isArray(prodsRes.data) ? prodsRes.data : []);
      setMaterials(Array.isArray(matsRes.data) ? matsRes.data : []);
    } catch (e) {
      showToast('加载数据失败', 'err');
    } finally { setIsLoading(false); }
  };

  useEffect(() => {
    loadData();
  }, []);

  const showToast = (text: string, type: 'success' | 'err') => {
    setMessage({ text, type });
    setTimeout(() => setMessage({ text: '', type: '' }), 4500);
  };

  const handleOpenShipModal = async (po: any) => {
    try {
      const ordersRes = await api.get('/orders');
      const seqNo = String(po.orderSequenceNo || po.id || '').trim();
      if (!seqNo) { showToast('缺少订单序号，无法操作', 'err'); return; }
      const seqOrders = ordersRes.data.filter((o: any) => String(o.orderSequenceNo || '').trim() === seqNo && o.status !== 'canceled' && o.status !== '废弃阻截');
      const allCompleted = seqOrders.length > 0 && seqOrders.every((o: any) => o.status === 'completed');
      if (!allCompleted) {
        showToast('该系列存在未核销完成的采购单，正式生成出库单前必须确保核销完毕', 'err');
        return;
      }

      const res = await api.get(`/orders/${encodeURIComponent(seqNo)}/items`);
      const details = mergeOrderItems(Array.isArray(res.data) ? res.data : []);
      
      const hasZeroQty = details.some(d => d.quantityNeeded <= 0 || new BigNumber(d.quantityNeeded).isNaN());
      if (hasZeroQty) {
        showToast('存在数量为0或无效的物料合并项，无法进行出库定价', 'err');
        return;
      }

      setShipTargetPO(po);
      
      const savedMarkup = Array.isArray(po.markupData) ? po.markupData : [];

      setShipDetails(details.map(d => {
        const inboundPrice = d.price || 0;
        const totalCost = d.totalCost || 0;
        
        const existing = savedMarkup.find((m: any) => m.materialId === d.materialId);
        const profitInput = existing ? existing.profit : '0';
        let outboundPrice = inboundPrice;
        
        if (profitInput.includes('%')) {
          const pctStr = profitInput.replace('%', '');
          const pct = new BigNumber(pctStr).isNaN() ? new BigNumber(0) : new BigNumber(pctStr).dividedBy(100);
          outboundPrice = new BigNumber(inboundPrice).times(new BigNumber(1).plus(pct)).toNumber();
        } else {
          const add = new BigNumber(profitInput);
          outboundPrice = new BigNumber(inboundPrice).plus(add.isNaN() ? 0 : add).toNumber();
        }

        return {
          id: d.id,
          name: d.materialName,
          sku: d.materialSku,
          inboundPrice,
          totalCost,
          qty: d.quantityNeeded,
          unit: d.unit,
          materialId: d.materialId,
          profitInput,
          outboundPrice
        };
      }));
      setShipModalOpen(true);
    } catch (e) {
      showToast('无法获取订单明细', 'err');
    }
  };

  const handleSaveOutbound = async () => {
    if (!shipTargetPO) return;
    setIsSaving(true);
    try {
      const markupData = shipDetails.map(d => ({
        materialId: d.materialId,
        profit: d.profitInput,
        outboundPrice: d.outboundPrice
      }));
      const calculationData = buildCalculationData(
        shipDetails.map(d => ({
          materialId: d.materialId,
          materialSku: d.sku,
          quantityNeeded: d.qty,
          price: d.inboundPrice,
          totalCost: d.totalCost
        })),
        markupData
      );

      await api.post(`/outbound/${encodeURIComponent(String(shipTargetPO.orderSequenceNo || shipTargetPO.id || '').trim())}`, { markupData, calculationData });
      
      const poToPrint = {
        ...shipTargetPO,
        outboundId: shipTargetPO.outboundId || 'new',
        markupData,
        calculationData
      };

      showToast('出库单已成功保存', 'success');
      await loadData();
      setIsSaving(false);

      setConfirmPrintModal({ isOpen: true, poToPrint });
    } catch (err: any) {
      setIsSaving(false);
      showToast(err.message || '保存发生错误', 'err');
    }
  };

  const handleOpenPrintModal = async (po: any) => {
    try {
      const seqNo = String(po.orderSequenceNo || po.id || '').trim();
      if (!seqNo) { showToast('缺少订单序号，无法操作', 'err'); return; }
      const res = await api.get(`/orders/${encodeURIComponent(seqNo)}/items`);
      const details = mergeOrderItems(Array.isArray(res.data) ? res.data : []);
      
      const savedMarkup = Array.isArray(po.markupData) ? po.markupData : [];
      const calculationData = getCalculationData(details, savedMarkup, po.calculationData);
      const calculationByMaterialId = new Map(calculationData.map((item: any) => [item.materialId, item]));

      const printableDetails = details.map(d => {
        const existing = savedMarkup.find((m: any) => m.materialId === d.materialId);
        return {
          ...d,
          outboundPrice: existing ? existing.outboundPrice : 0,
          calculationData: calculationByMaterialId.get(d.materialId)
        };
      });

      setPrintTargetPO({ ...po, calculationData, items: printableDetails });
      setPrintModalOpen(true);
    } catch (err) {
      showToast('获取打印信息失败', 'err');
    }
  };

  const handleTriggerPrint = async () => {
    window.print();
    if (printTargetPO && !printTargetPO.isPrinted) {
      try {
        await api.put(`/outbound/${printTargetPO.id}/print`, {});
        loadData();
      } catch (err) {
        console.error('Auto status transition failed', err);
      }
    }
  };

  const handleOpenFinModal = async (po: any) => {
    try {
      const seqNo = String(po.orderSequenceNo || po.id || '').trim();
      if (!seqNo) { showToast('缺少订单序号，无法操作', 'err'); return; }
      const res = await api.get(`/orders/${encodeURIComponent(seqNo)}/items`);
      const details = mergeOrderItems(Array.isArray(res.data) ? res.data : []);
      const savedMarkup = Array.isArray(po.markupData) ? po.markupData : [];
      const calculationData = getCalculationData(details, savedMarkup, po.calculationData);
      const totalIn = calculationData.reduce((sum: BigNumber, item: any) => sum.plus(item.inboundAmount), new BigNumber(0));
      const totalOut = calculationData.reduce((sum: BigNumber, item: any) => sum.plus(item.amount), new BigNumber(0));

      const absoluteProfit = totalOut.minus(totalIn);
      const margin = totalIn.gt(0) ? absoluteProfit.dividedBy(totalIn).times(100) : new BigNumber(0);

      setFinMetrics({ 
        in: totalIn.toNumber(), 
        out: totalOut.toNumber(), 
        profit: absoluteProfit.toNumber(), 
        margin: margin.toNumber() 
      });
      setFinTargetPO({ ...po, calculationData });
      setFinData({
        invoiceNo: po.invoiceNo || '',
        isInvoiced: po.isInvoiced || false,
        isPaid: po.isPaid || false,
        shippingFiles: [],
        paymentFiles: [],
        receiptFiles: [],
        purchaseReceiptFiles: [],
        existingShippingUrls: po.shippingImgUrls || [],
        existingPaymentUrls: po.paymentImgUrls || [],
        existingReceiptUrls: po.receiptImgUrls || [],
        existingPurchaseReceiptUrls: po.purchaseReceiptImgUrls || [],
        originalShippingUrls: po.shippingImgUrls || [],
        originalPaymentUrls: po.paymentImgUrls || [],
        originalReceiptUrls: po.receiptImgUrls || [],
        originalPurchaseReceiptUrls: po.purchaseReceiptImgUrls || []
      });
      setFinModalOpen(true);
    } catch (err) {
      showToast('获取财务数据失败', 'err');
    }
  };

  const handleExportInvoiceItems = async () => {
    if (!finTargetPO) return;

    const seqNo = getSequenceNo(finTargetPO);
    if (!seqNo) {
      showToast('缺少订单序号，无法导出发票项目表', 'err');
      return;
    }

    try {
      const [itemsRes, materialsRes, templateRes] = await Promise.all([
        api.get(`/orders/${encodeURIComponent(seqNo)}/items`),
        api.get('/materials'),
        fetch('/invoice_export_template.xlsx')
      ]);

      if (!templateRes.ok) {
        throw new Error('发票项目模板加载失败');
      }

      const details = mergeOrderItems(Array.isArray(itemsRes.data) ? itemsRes.data : []);
      if (details.length === 0) {
        showToast('当前出库单没有可导出的物料明细', 'err');
        return;
      }

      const currentMaterials = Array.isArray(materialsRes.data) ? materialsRes.data : [];
      const materialBySku = new Map<string, any>(
        currentMaterials.map((material: any) => [String(material.sku || '').trim().toLowerCase(), material])
      );
      const savedMarkup = Array.isArray(finTargetPO.markupData) ? finTargetPO.markupData : [];
      const calculationData = getCalculationData(details, savedMarkup, finTargetPO.calculationData);
      const calculationByMaterialId = new Map(calculationData.map((item: any) => [item.materialId, item]));
      const exportRows = details.map((item: any) => {
        const sku = String(item.materialSku || '').trim();
        const material = materialBySku.get(sku.toLowerCase());
        const calculation = calculationByMaterialId.get(item.materialId);
        const quantity = Number(calculation?.quantity || 0);
        const unitPrice = Number(calculation?.unitPrice || 0);
        const amount = Number(calculation?.amount || 0);

        return [
          material?.invoiceItemName || '',
          '',
          sku,
          material?.unit || item.unit || '',
          quantity,
          unitPrice,
          amount,
          0.01,
          '',
          '',
          ''
        ];
      });

      const templateBuffer = await templateRes.arrayBuffer();
      const workbook = XLSX.read(templateBuffer, { type: 'array', cellStyles: true });
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      XLSX.utils.sheet_add_aoa(worksheet, exportRows, { origin: 'A4' });

      exportRows.forEach((row, rowIndex) => {
        for (let columnIndex = 0; columnIndex < row.length; columnIndex += 1) {
          const address = XLSX.utils.encode_cell({ r: rowIndex + 3, c: columnIndex });
          const cell = worksheet[address];
          if (cell && [4, 5, 6, 7].includes(columnIndex)) {
            cell.z = '0.00';
          }
        }
      });

      const safeSeqNo = seqNo.replace(/[\\/:*?"<>|]/g, '-');
      XLSX.writeFile(workbook, `发票项目导入_${safeSeqNo}.xlsx`, { cellStyles: true });
      showToast(`已导出当前出库单 ${exportRows.length} 条发票项目`, 'success');
    } catch (error: any) {
      console.error('Export invoice items failed:', error);
      showToast(error.message || '导出发票项目表失败', 'err');
    }
  };

  const handleSaveFin = async () => {
    if (!finTargetPO) return;
    const seqNo = String(finTargetPO.orderSequenceNo || finTargetPO.id || '').trim();
    if (!seqNo) {
      showToast('缺少订单序号，无法操作', 'err');
      return;
    }
    setIsFinSaving(true);
    try {
      const formData = new FormData();
      formData.append('invoiceNo', finData.invoiceNo);
      formData.append('isInvoiced', String(finData.isInvoiced));
      formData.append('isPaid', String(finData.isPaid));
      
      formData.append('existingShippingImgs', JSON.stringify(finData.existingShippingUrls));
      formData.append('existingPaymentImgs', JSON.stringify(finData.existingPaymentUrls));
      formData.append('existingReceiptImgs', JSON.stringify(finData.existingReceiptUrls));
      formData.append('existingPurchaseReceiptImgs', JSON.stringify(finData.existingPurchaseReceiptUrls));
      formData.append('existingShippingImgsSnapshot', JSON.stringify(finData.originalShippingUrls));
      formData.append('existingPaymentImgsSnapshot', JSON.stringify(finData.originalPaymentUrls));
      formData.append('existingReceiptImgsSnapshot', JSON.stringify(finData.originalReceiptUrls));
      formData.append('existingPurchaseReceiptImgsSnapshot', JSON.stringify(finData.originalPurchaseReceiptUrls));

      finData.shippingFiles.forEach(file => formData.append('shippingImg', file));
      finData.paymentFiles.forEach(file => formData.append('paymentImg', file));
      finData.receiptFiles.forEach(file => formData.append('receiptImg', file));
      finData.purchaseReceiptFiles.forEach(file => formData.append('purchaseReceiptImg', file));

      await api.post(`/outbound/${encodeURIComponent(seqNo)}/financials`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      showToast('财务信息已更新', 'success');
      await loadData();
      setFinModalOpen(false);
      setFinTargetPO(null);
      setCountdownModalOpen(false);
    } catch (err: any) {
      showToast(err.message || '保存财务信息错误', 'err');
    } finally {
      setIsFinSaving(false);
    }
  };

  const handleRevokeFin = async () => {
    if (!finTargetPO) return;
    const seqNo = String(finTargetPO.orderSequenceNo || finTargetPO.id || '').trim();
    if (!seqNo) {
      showToast('缺少订单序号，无法撤回财务信息', 'err');
      return;
    }
    setIsFinSaving(true);
    try {
      await api.post(`/outbound/${encodeURIComponent(seqNo)}/financials/revoke`, {
        existingShippingImgsSnapshot: JSON.stringify(finTargetPO.shippingImgUrls || []),
        existingPaymentImgsSnapshot: JSON.stringify(finTargetPO.paymentImgUrls || []),
        existingReceiptImgsSnapshot: JSON.stringify(finTargetPO.receiptImgUrls || []),
        existingPurchaseReceiptImgsSnapshot: JSON.stringify(finTargetPO.purchaseReceiptImgUrls || [])
      });
      showToast('财务记录已撤回，出库修改权限已解锁', 'success');
      await loadData();
      setFinModalOpen(false);
      setFinTargetPO(null);
      setCountdownModalOpen(false);
    } catch (err: any) {
      showToast(err.message || '撤回财务信息错误', 'err');
    } finally {
      setIsFinSaving(false);
    }
  };

  const handleInitiateRevoke = () => {
    setCountdownAction('revoke');
    setCountdownMessage('警告：此操作将永久删除该单据已保存的财务及发票数据，并解锁出库价格修改权限。确认撤回？');
    setCountdownValue(3);
    setCountdownModalOpen(true);
  };

  const handleInitiateSave = () => {
    if (finData.isInvoiced) {
      setCountdownAction('save');
      setCountdownMessage('警告：由于勾选了“已开票”，保存后出库数据将被锁定且不可更改。确认保存？');
      setCountdownValue(3);
      setCountdownModalOpen(true);
    } else {
      handleSaveFin();
    }
  };

  const filteredOrders = outboundOrders.filter(po => 
    (po.orderNo || '').toLowerCase().includes(searchQuery.toLowerCase()) || 
    (po.productSku || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (po.productName || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(30);

  const totalPages = Math.ceil(filteredOrders.length / itemsPerPage);
  const paginatedOrders = filteredOrders.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const shipCalculationData = buildCalculationData(
    shipDetails.map(item => ({
      materialId: item.materialId,
      materialSku: item.sku,
      quantityNeeded: item.qty,
      price: item.inboundPrice,
      totalCost: item.totalCost
    })),
    shipDetails.map(item => ({ materialId: item.materialId, outboundPrice: item.outboundPrice }))
  );

  const totalInbound = shipCalculationData.reduce((sum, item) => {
    return sum.plus(item.inboundAmount);
  }, new BigNumber(0));

  const totalOutbound = shipCalculationData.reduce((sum, item) => {
    return sum.plus(item.amount);
  }, new BigNumber(0));

  const absoluteProfit = totalOutbound.minus(totalInbound);
  const profitMargin = totalInbound.gt(0) ? absoluteProfit.dividedBy(totalInbound).times(100) : new BigNumber(0);

  const printGrandTotal = printTargetPO?.items?.reduce((sum: BigNumber, item: any) => {
    return sum.plus(item.calculationData?.amount || 0);
  }, new BigNumber(0)) || new BigNumber(0);

  return (
    <div className="space-y-6 relative">
      {isLoading && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-white/60 dark:bg-slate-900/60 backdrop-blur-sm rounded-xl">
          <div className="flex flex-col items-center space-y-4 p-6 bg-white/80 dark:bg-slate-800/80 rounded-2xl shadow-xl ring-1 ring-slate-900/5 dark:ring-white/10 backdrop-blur-md">
            <Loader2 className="w-10 h-10 text-blue-600 dark:text-blue-400 animate-spin" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              数据加载中...
            </p>
          </div>
        </div>
      )}

      <style>
        {`
          @media print {
            body * { visibility: hidden; }
            #print-outbound-target, #print-outbound-target * {
              visibility: visible;
              color: #000 !important;
            }
            .print-outbound-page {
              position: absolute !important;
              inset: 0 auto auto 0 !important;
              width: 100% !important;
              overflow: visible !important;
            }
            #print-outbound-target {
              position: static; width: 100%;
              border: none !important; box-shadow: none !important;
              font-size: 10.5pt !important;
              line-height: 1.25 !important;
              page-break-inside: auto;
            }
            #print-outbound-target .print-outbound-header {
              padding-bottom: 4px !important;
              margin-bottom: 4px !important;
            }
            #print-outbound-target .print-outbound-header h1 {
              font-size: 18px !important;
              line-height: 1.1 !important;
            }
            #print-outbound-target .print-outbound-header p {
              margin-top: 1px !important;
            }
            #print-outbound-target .print-outbound-sequence {
              color: #dc2626 !important;
            }
            #print-outbound-target .print-outbound-meta {
              margin-bottom: 4px !important;
              font-size: 10.5pt !important;
            }
            #print-outbound-target .print-outbound-meta p {
              margin-bottom: 1px !important;
            }
            #print-outbound-target .print-outbound-table {
              table-layout: auto !important;
              font-size: 10.5pt !important;
            }
            #print-outbound-target .print-outbound-table th,
            #print-outbound-target .print-outbound-table td {
              padding: 1.2mm 1mm !important;
              line-height: 1.2 !important;
              font-size: 10.5pt !important;
            }
            #print-outbound-target .print-outbound-table .print-outbound-nowrap {
              width: 1%;
              white-space: nowrap;
            }
            #print-outbound-target .print-outbound-table thead {
              display: table-header-group;
            }
            #print-outbound-target .print-outbound-table tfoot {
              display: table-row-group;
            }
            #print-outbound-target .print-outbound-table tr {
              break-inside: avoid;
              page-break-inside: avoid;
            }
            #print-outbound-target .print-outbound-table tfoot,
            #print-outbound-target .print-outbound-signatures {
              break-inside: avoid;
              page-break-inside: avoid;
            }
            #print-outbound-target .print-outbound-signatures {
              margin-top: 8px !important;
              padding-top: 4px !important;
            }
          }
        `}
      </style>

      {message.text && (
        <div className={`fixed top-4 right-4 z-[9999] p-4 rounded-xl border shadow-lg backdrop-blur-md animate-bounce flex items-center gap-2 print:hidden ${
          message.type === 'success' 
            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400' 
            : 'bg-rose-500/10 border-rose-500/20 text-rose-600 dark:text-rose-400'
        }`}>
          <span>{message.type === 'success' ? '✅' : '⚠️'}</span>
          <span className="text-sm font-semibold">{message.text}</span>
        </div>
      )}

      {!printModalOpen && (
        <>
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
            <div>
              <h2 className="text-xl md:text-2xl font-bold tracking-tight text-slate-800 dark:text-white flex items-center gap-2">
                <Send className="h-6 w-6 text-indigo-500" />
                出库功能 (Outbound Shipping)
              </h2>
              <p className="text-xs md:text-sm text-slate-500 mt-1">处理发货出库，添加利润率计算，并生成安全出库单。</p>
            </div>
            
            <div className="relative w-full sm:max-w-xs">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                <Search className="h-4 w-4" />
              </span>
              <input
                type="text"
                placeholder="搜索单据编号或主SKU..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-900/50 py-2 pl-9 pr-4 text-xs md:text-sm focus:border-indigo-500 focus:outline-hidden"
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl bg-white/70 dark:bg-slate-900/60 border border-white/20 dark:border-slate-800/50 backdrop-blur-md shadow-sm">
            {filteredOrders.length === 0 && (
                <div className="py-16 text-center">
                  <ClipboardList className="mx-auto h-10 w-10 text-slate-300 mb-2" />
                  <p className="text-sm text-slate-500">尚无单据记录</p>
                </div>
            )}
            {filteredOrders.length > 0 && (
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-slate-100/80 dark:bg-slate-800/80 backdrop-blur-lg border-b border-slate-200/50 dark:border-slate-700/50">
                  <tr>
                    <th className="p-4 text-xs font-semibold text-slate-500">合单序号</th>
                    <th className="p-4 text-xs font-semibold text-slate-500">采购单号</th>
                    <th className="p-4 text-xs font-semibold text-slate-500">成品款式与SKU</th>
                    <th className="p-4 text-xs font-semibold text-slate-500 text-right">供给(双)</th>
                    <th className="p-4 text-xs font-semibold text-slate-500 text-center whitespace-nowrap">出库状态</th>
                    <th className="p-4 text-xs font-semibold text-slate-500 whitespace-nowrap">财务进度</th>
                    <th className="p-4 text-xs font-semibold text-slate-500 text-center whitespace-nowrap">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700/70">
                  {paginatedOrders.map((po) => {
                    const hasSavedOutbound = Array.isArray(po.markupData) && po.markupData.length > 0;
                    return (
                    <tr key={po.id} className="even:bg-slate-50 hover:bg-indigo-50/60 transition-colors">
                      <td className="p-4">
                        <span className="font-sans font-black text-indigo-600 text-sm bg-indigo-50 px-2 py-1 rounded-md inline-block">{po.orderSequenceNo || '无序号'}</span>
                      </td>
                      <td className="p-4">
                        <span className="font-mono text-xs font-bold text-slate-600 block break-all">{po.orderNo}</span>
                      </td>
                      <td className="p-4">
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-800 text-sm">{po.productSku}</span>
                          <span className="text-xs text-slate-500">{po.productName}</span>
                        </div>
                      </td>
                      <td className="p-4 text-right font-mono font-bold text-slate-800">{po.quantityPairs}</td>
                      <td className="p-4 text-center">
                        <div className="flex flex-col gap-1 items-center justify-center">
                          {hasSavedOutbound ? (
                            <span className="text-[10px] bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-sm font-bold border border-emerald-200 whitespace-nowrap">已出库</span>
                          ) : (
                            <span className="text-[10px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded-sm font-bold whitespace-nowrap">未出库</span>
                          )}
                          {po.isPrinted && (
                             <span className="text-[10px] bg-blue-100 text-blue-700 px-2 py-0.5 rounded-sm font-bold border border-blue-200 whitespace-nowrap">已打印</span>
                          )}
                        </div>
                      </td>
                      <td className="p-4 text-xs">
                        <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                          {financialImageFields.map(([label, field]) => {
                            const urls = po[field];
                            const count = Array.isArray(urls)
                              ? urls.filter(url => typeof url === 'string' && url.trim()).length
                              : 0;
                            return (
                              <div key={field} className="whitespace-nowrap text-slate-600">
                                {label} <span className={count ? 'font-semibold text-emerald-700' : 'text-slate-500'}>
                                  {count ? `已上传 ${count} 张` : '待上传'}
                                </span>
                              </div>
                            );
                          })}
                          <div className="col-span-2 flex items-baseline gap-2 text-slate-600">
                            <span className="whitespace-nowrap">
                              发票管理 <span className={po.isInvoiced ? 'font-semibold text-emerald-700' : 'text-slate-500'}>
                                {po.isInvoiced ? '已开票' : '待开票'}
                              </span>
                            </span>
                            {po.invoiceNo?.trim() && <span className="break-all font-mono">{po.invoiceNo.trim()}</span>}
                          </div>
                        </div>
                      </td>
                      <td className="p-4 text-center">
                        <div className="flex justify-center items-center gap-2">
                          <button 
                            onClick={() => handleOpenShipModal(po)}
                            disabled={po.isFinancialsLocked}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                              po.isFinancialsLocked 
                                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                : 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200'
                            }`}
                          >
                            出库
                          </button>
                          <button 
                            onClick={() => handleOpenPrintModal(po)}
                            disabled={!hasSavedOutbound}
                            className="bg-slate-100 text-slate-600 hover:bg-slate-200 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            查看出库单
                          </button>
                          <button
                            onClick={() => handleOpenFinModal(po)}
                            disabled={!hasSavedOutbound}
                            className="bg-amber-100 text-amber-700 hover:bg-amber-200 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            财务
                          </button>
                        </div>
                      </td>
                    </tr>
                  );})}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {/* Ship / Financial Statement Cloned Modal */}
      {shipModalOpen && shipTargetPO && (
         <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in print:hidden">
            <div className="relative bg-white dark:bg-slate-900 rounded-3xl shadow-xl w-full max-w-4xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[90vh]">
               {isSaving && (
                 <div className="absolute inset-0 bg-white/60 dark:bg-slate-900/60 backdrop-blur-sm z-50 flex flex-col items-center justify-center text-indigo-600 font-bold">
                   <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600 mb-2"></div>
                   正在保存中...
                 </div>
               )}
               <div className="p-6 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-900">
                  <div>
                    <h3 className="text-lg font-bold text-slate-800 dark:text-white flex items-center gap-2">
                       财务对账 - 出库利润核算单
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">单号: {shipTargetPO.orderNo} | {shipTargetPO.productName}</p>
                  </div>
                  <button onClick={() => setShipModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                     <XCircle className="h-6 w-6" />
                  </button>
               </div>
               
               <div className="p-6 overflow-y-auto flex-1 bg-white dark:bg-slate-950">
                  <p className="text-sm text-slate-600 dark:text-slate-400 mb-6 bg-blue-50 dark:bg-blue-900/20 p-4 rounded-xl border border-blue-100 dark:border-blue-800/30">
                     设置每项物料的出库<b>利润 (Profit)</b>。输入百分比 (如 10%) 或绝对数值 (如 15)。系统将自动基于基础材料单价加上利润推算出库价格。
                  </p>
                  
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-4 bg-slate-100/50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700/50">
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">批量设置利润</label>
                      <input 
                        type="text" 
                        placeholder="如: 10% 或 15" 
                        value={bulkProfitInput}
                        onChange={e => setBulkProfitInput(e.target.value)}
                        className="rounded-lg border border-slate-300 p-1.5 text-sm font-mono font-bold text-slate-800 focus:border-indigo-500 focus:outline-hidden w-32"
                      />
                      <button 
                        onClick={() => {
                          const newDetails = shipDetails.map(item => {
                            let outP = new BigNumber(item.inboundPrice);
                            if (bulkProfitInput.includes('%')) {
                              const pctStr = bulkProfitInput.replace('%', '');
                              const pct = new BigNumber(pctStr).isNaN() ? new BigNumber(0) : new BigNumber(pctStr).dividedBy(100);
                              outP = outP.times(new BigNumber(1).plus(pct));
                            } else {
                              const add = new BigNumber(bulkProfitInput);
                              outP = outP.plus(add.isNaN() ? 0 : add);
                            }
                            return { ...item, profitInput: bulkProfitInput, outboundPrice: outP.toNumber() };
                          });
                          setShipDetails(newDetails);
                        }}
                        className="bg-indigo-100 text-indigo-700 hover:bg-indigo-200 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors"
                      >
                        一键应用
                      </button>
                    </div>
                  </div>

                  <div className="space-y-4">
                     {shipDetails.map((item, idx) => (
                        <div key={item.id} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center bg-slate-50 dark:bg-slate-900 p-4 rounded-xl border border-slate-100 dark:border-slate-800">
                           <div className="md:col-span-3 flex flex-col">
                              <span className="text-xs font-bold font-mono text-slate-500">{item.sku}</span>
                              <span className="text-sm font-semibold text-slate-800 mt-0.5 break-words line-clamp-1">{item.name}</span>
                           </div>
                           
                           <div className="md:col-span-3 flex flex-col">
                              <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400 mb-1">入库单价 (Inbound)</span>
                              <span className="text-sm font-mono text-slate-500">¥{item.inboundPrice.toFixed(4)}</span>
                           </div>

                           <div className="md:col-span-3 flex flex-col">
                              <label className="text-[10px] uppercase font-bold tracking-widest text-indigo-500 mb-1">利润 (加价幅度)</label>
                              <input 
                                type="text"
                                value={item.profitInput}
                                onChange={(e) => {
                                   const newDetails = [...shipDetails];
                                   const val = e.target.value;
                                   newDetails[idx].profitInput = val;
                                   
                                   let outP = new BigNumber(item.inboundPrice);
                                   if (val.includes('%')) {
                                     const pctStr = val.replace('%', '');
                                     const pct = new BigNumber(pctStr).isNaN() ? new BigNumber(0) : new BigNumber(pctStr).dividedBy(100);
                                     outP = outP.times(new BigNumber(1).plus(pct));
                                   } else {
                                     const add = new BigNumber(val);
                                     outP = outP.plus(add.isNaN() ? 0 : add);
                                   }
                                   newDetails[idx].outboundPrice = outP.toNumber();
                                   setShipDetails(newDetails);
                                }}
                                className="w-full rounded-lg border border-slate-300 p-2 text-sm font-mono font-bold text-slate-800 focus:border-indigo-500 focus:outline-hidden"
                              />
                           </div>

                           <div className="md:col-span-3 flex flex-col items-end">
                              <span className="text-[10px] uppercase font-bold tracking-widest text-emerald-600 mb-1">出库单价 (Outbound)</span>
                              <span className="text-lg font-mono font-black text-emerald-700">¥{item.outboundPrice.toFixed(4)}</span>
                           </div>
                        </div>
                     ))}
                  </div>
               </div>
               
               <div className="p-4 sm:p-6 bg-slate-100 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 shrink-0">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-4">
                     <div className="bg-white dark:bg-slate-950 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                        <p className="text-[10px] uppercase font-bold text-slate-500 mb-1">总入库成本 (Inbound)</p>
                        <p className="text-sm font-mono font-bold text-slate-700">¥{totalInbound.toFixed(4)}</p>
                     </div>
                     <div className="bg-white dark:bg-slate-950 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                        <p className="text-[10px] uppercase font-bold text-emerald-600 mb-1">总出库金额 (Outbound)</p>
                        <p className="text-sm font-mono font-bold text-emerald-700">¥{totalOutbound.toFixed(4)}</p>
                     </div>
                     <div className="bg-indigo-50 dark:bg-indigo-900/20 p-3 rounded-lg border border-indigo-100 dark:border-indigo-800/30">
                        <p className="text-[10px] uppercase font-bold text-indigo-600 mb-1">绝对利润额 (Profit)</p>
                        <p className="text-sm font-mono font-bold text-indigo-700">¥{absoluteProfit.toFixed(4)}</p>
                     </div>
                     <div className="bg-blue-50 dark:bg-blue-900/20 p-3 rounded-lg border border-blue-100 dark:border-blue-800/30">
                        <p className="text-[10px] uppercase font-bold text-blue-600 mb-1">总利润率 (Margin)</p>
                        <p className="text-sm font-mono font-bold text-blue-700">{profitMargin.toFixed(2)}%</p>
                     </div>
                  </div>
                  <div className="flex justify-end gap-3">
                    <button 
                      onClick={() => setShipModalOpen(false)}
                      className="px-6 py-2 rounded-xl text-sm font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50"
                    >
                      取消
                    </button>
                    <button 
                      onClick={handleSaveOutbound}
                      disabled={isSaving}
                      className="px-6 py-2 rounded-xl text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-500 shadow-md shadow-indigo-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      保存出库单
                    </button>
                  </div>
               </div>
            </div>
         </div>
      )}

      {/* Financials Modal */}
      {finModalOpen && finTargetPO && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in print:hidden">
          <div className="relative bg-white dark:bg-slate-900 rounded-3xl shadow-xl w-full max-w-4xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[90vh]">
            {isFinSaving && (
              <div className="absolute inset-0 bg-white/60 dark:bg-slate-900/60 backdrop-blur-sm z-50 flex flex-col items-center justify-center text-indigo-600 font-bold text-lg">
                <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600 mb-3"></div>
                正在上传并保存财务档案...
              </div>
            )}
            <div className="p-6 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-900 shrink-0">
              <div>
                <h3 className="text-lg font-bold text-slate-800 dark:text-white flex items-center gap-2">
                  财务结算与票据管理
                </h3>
                <p className="text-xs text-slate-500 mt-1">单号: {finTargetPO.orderNo} | {finTargetPO.productName}</p>
              </div>
              <button onClick={() => setFinModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <XCircle className="h-6 w-6" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1 space-y-6">
              {/* Section A: Metrics */}
              <div className="bg-slate-50 dark:bg-slate-800/50 p-5 rounded-2xl border border-slate-200 dark:border-slate-700">
                <div className="mb-4 pb-4 border-b border-slate-200 dark:border-slate-700 flex justify-between items-center">
                  <h4 className="font-bold text-slate-700 dark:text-slate-300">出库概况</h4>
                  <span className="text-sm font-mono bg-white dark:bg-slate-900 px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm">
                    出库日期: <span className="font-bold text-indigo-600">{finTargetPO.outboundDate || '尚未打印出库单'}</span>
                  </span>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div>
                    <p className="text-[10px] uppercase font-bold text-slate-500 mb-1">总入库成本</p>
                    <p className="text-lg font-mono font-bold text-slate-700">¥{finMetrics.in.toFixed(4)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase font-bold text-slate-500 mb-1">总出库金额</p>
                    <p className="text-lg font-mono font-bold text-slate-700">¥{finMetrics.out.toFixed(4)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase font-bold text-indigo-500 mb-1">绝对利润额</p>
                    <p className="text-lg font-mono font-bold text-indigo-600">¥{finMetrics.profit.toFixed(4)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase font-bold text-blue-500 mb-1">总利润率</p>
                    <p className="text-lg font-mono font-bold text-blue-600">{finMetrics.margin.toFixed(2)}%</p>
                  </div>
                </div>
              </div>

              {/* Section B, C, D in Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
                
                {/* Shipping */}
                <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
                  <h4 className="font-bold text-slate-700 dark:text-slate-300 mb-4 text-sm">发货图 (含时间与地点)</h4>
                  <div className="flex gap-2 flex-wrap mb-4">
                    {finData.existingShippingUrls.map((url, i) => (
                      <div key={`ex-${i}`} className="relative h-20 w-20 rounded-lg overflow-hidden border border-slate-200 bg-slate-50 flex items-center justify-center group shrink-0">
                        <img src={url} alt="Shipping" className="w-full h-full object-cover cursor-zoom-in" onClick={() => setZoomImgUrl(url)} />
                        {!finTargetPO.isFinancialsLocked && (
                           <button onClick={() => setFinData(p => ({...p, existingShippingUrls: p.existingShippingUrls.filter((_, idx) => idx !== i)}))} className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition shadow"><XCircle className="h-4 w-4" /></button>
                        )}
                      </div>
                    ))}
                    {finData.shippingFiles.map((file, i) => (
                      <div key={`new-${i}`} className="relative h-20 w-20 rounded-lg overflow-hidden border border-slate-200 bg-slate-50 flex items-center justify-center group shrink-0">
                        <img src={URL.createObjectURL(file)} alt="Preview" className="w-full h-full object-cover cursor-zoom-in" onClick={() => setZoomImgUrl(URL.createObjectURL(file))} />
                        {!finTargetPO.isFinancialsLocked && (
                           <button onClick={() => setFinData(p => ({...p, shippingFiles: p.shippingFiles.filter((_, idx) => idx !== i)}))} className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition shadow"><XCircle className="h-4 w-4" /></button>
                        )}
                      </div>
                    ))}
                  </div>
                  <input 
                    type="file" 
                    accept="image/*"
                    multiple
                    disabled={finTargetPO.isFinancialsLocked || (finData.existingShippingUrls.length + finData.shippingFiles.length >= 3)}
                    onChange={e => {
                      const files = Array.from(e.target.files || []);
                      if (files.length) {
                        const maxAllowed = 3 - (finData.existingShippingUrls.length + finData.shippingFiles.length);
                        const toAdd = files.slice(0, maxAllowed);
                        if (toAdd.length) {
                          setFinData(prev => ({ ...prev, shippingFiles: [...prev.shippingFiles, ...toAdd] }));
                        }
                      }
                      e.target.value = '';
                    }}
                    className="block w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                  <p className="text-[10px] text-slate-400 mt-2">最多上传 3 张图片</p>
                </div>

                {/* Purchase Receipt */}
                <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
                  <h4 className="font-bold text-slate-700 dark:text-slate-300 mb-4 text-sm">采购收据图片</h4>
                  <div className="flex gap-2 flex-wrap mb-4">
                    {finData.existingPurchaseReceiptUrls.map((url, i) => (
                      <div key={`purchase-receipt-ex-${i}`} className="relative h-20 w-20 rounded-lg overflow-hidden border border-slate-200 bg-slate-50 flex items-center justify-center group shrink-0">
                        <img src={url} alt="Purchase receipt" className="w-full h-full object-cover cursor-zoom-in" onClick={() => setZoomImgUrl(url)} />
                        {!finTargetPO.isFinancialsLocked && (
                          <button onClick={() => setFinData(p => ({ ...p, existingPurchaseReceiptUrls: p.existingPurchaseReceiptUrls.filter((_, idx) => idx !== i) }))} className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition shadow"><XCircle className="h-4 w-4" /></button>
                        )}
                      </div>
                    ))}
                    {finData.purchaseReceiptFiles.map((file, i) => (
                      <div key={`purchase-receipt-new-${i}`} className="relative h-20 w-20 rounded-lg overflow-hidden border border-slate-200 bg-slate-50 flex items-center justify-center group shrink-0">
                        <img src={URL.createObjectURL(file)} alt="Purchase receipt preview" className="w-full h-full object-cover cursor-zoom-in" onClick={() => setZoomImgUrl(URL.createObjectURL(file))} />
                        {!finTargetPO.isFinancialsLocked && (
                          <button onClick={() => setFinData(p => ({ ...p, purchaseReceiptFiles: p.purchaseReceiptFiles.filter((_, idx) => idx !== i) }))} className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition shadow"><XCircle className="h-4 w-4" /></button>
                        )}
                      </div>
                    ))}
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={finTargetPO.isFinancialsLocked || (finData.existingPurchaseReceiptUrls.length + finData.purchaseReceiptFiles.length >= 10)}
                    onChange={e => {
                      const files = Array.from(e.target.files || []);
                      if (files.length) {
                        const maxAllowed = 10 - (finData.existingPurchaseReceiptUrls.length + finData.purchaseReceiptFiles.length);
                        const toAdd = files.slice(0, maxAllowed);
                        if (toAdd.length) {
                          setFinData(prev => ({ ...prev, purchaseReceiptFiles: [...prev.purchaseReceiptFiles, ...toAdd] }));
                        }
                      }
                      e.target.value = '';
                    }}
                    className="block w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-amber-50 file:text-amber-700 hover:file:bg-amber-100 disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                  <p className="text-[10px] text-slate-400 mt-2">最多保留 10 张图片</p>
                </div>

                {/* Receipt (Existing) */}
                <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
                  <h4 className="font-bold text-slate-700 dark:text-slate-300 mb-4 text-sm">入库单签字</h4>
                  <div className="flex gap-2 flex-wrap mb-4">
                    {finData.existingReceiptUrls.map((url, i) => (
                      <div key={`ex-${i}`} className="relative h-20 w-20 rounded-lg overflow-hidden border border-slate-200 bg-slate-50 flex items-center justify-center group shrink-0">
                        <img src={url} alt="Receipt" className="w-full h-full object-cover cursor-zoom-in" onClick={() => setZoomImgUrl(url)} />
                        {!finTargetPO.isFinancialsLocked && (
                           <button onClick={() => setFinData(p => ({...p, existingReceiptUrls: p.existingReceiptUrls.filter((_, idx) => idx !== i)}))} className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition shadow"><XCircle className="h-4 w-4" /></button>
                        )}
                      </div>
                    ))}
                    {finData.receiptFiles.map((file, i) => (
                      <div key={`new-${i}`} className="relative h-20 w-20 rounded-lg overflow-hidden border border-slate-200 bg-slate-50 flex items-center justify-center group shrink-0">
                        <img src={URL.createObjectURL(file)} alt="Preview" className="w-full h-full object-cover cursor-zoom-in" onClick={() => setZoomImgUrl(URL.createObjectURL(file))} />
                        {!finTargetPO.isFinancialsLocked && (
                           <button onClick={() => setFinData(p => ({...p, receiptFiles: p.receiptFiles.filter((_, idx) => idx !== i)}))} className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition shadow"><XCircle className="h-4 w-4" /></button>
                        )}
                      </div>
                    ))}
                  </div>
                  <input 
                    type="file" 
                    accept="image/*"
                    multiple
                    disabled={finTargetPO.isFinancialsLocked || (finData.existingReceiptUrls.length + finData.receiptFiles.length >= 3)}
                    onChange={e => {
                      const files = Array.from(e.target.files || []);
                      if (files.length) {
                        const maxAllowed = 3 - (finData.existingReceiptUrls.length + finData.receiptFiles.length);
                        const toAdd = files.slice(0, maxAllowed);
                        if (toAdd.length) {
                          setFinData(prev => ({ ...prev, receiptFiles: [...prev.receiptFiles, ...toAdd] }));
                        }
                      }
                      e.target.value = '';
                    }}
                    className="block w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                  <p className="text-[10px] text-slate-400 mt-2">最多上传 3 张图片</p>
                </div>

                {/* Payment */}
                <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col">
                  <h4 className="font-bold text-slate-700 dark:text-slate-300 mb-4 text-sm">支付凭证</h4>
                  <div className="flex gap-2 flex-wrap mb-4">
                    {finData.existingPaymentUrls.map((url, i) => (
                      <div key={`ex-${i}`} className="relative h-20 w-20 rounded-lg overflow-hidden border border-slate-200 bg-slate-50 flex items-center justify-center group shrink-0">
                        <img src={url} alt="Payment" className="w-full h-full object-cover cursor-zoom-in" onClick={() => setZoomImgUrl(url)} />
                        {!finTargetPO.isFinancialsLocked && (
                           <button onClick={() => setFinData(p => ({...p, existingPaymentUrls: p.existingPaymentUrls.filter((_, idx) => idx !== i)}))} className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition shadow"><XCircle className="h-4 w-4" /></button>
                        )}
                      </div>
                    ))}
                    {finData.paymentFiles.map((file, i) => (
                      <div key={`new-${i}`} className="relative h-20 w-20 rounded-lg overflow-hidden border border-slate-200 bg-slate-50 flex items-center justify-center group shrink-0">
                        <img src={URL.createObjectURL(file)} alt="Preview" className="w-full h-full object-cover cursor-zoom-in" onClick={() => setZoomImgUrl(URL.createObjectURL(file))} />
                        {!finTargetPO.isFinancialsLocked && (
                           <button onClick={() => setFinData(p => ({...p, paymentFiles: p.paymentFiles.filter((_, idx) => idx !== i)}))} className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition shadow"><XCircle className="h-4 w-4" /></button>
                        )}
                      </div>
                    ))}
                  </div>
                  <input 
                    type="file" 
                    accept="image/*"
                    multiple
                    disabled={finTargetPO.isFinancialsLocked || (finData.existingPaymentUrls.length + finData.paymentFiles.length >= 3)}
                    onChange={e => {
                      const files = Array.from(e.target.files || []);
                      if (files.length) {
                        const maxAllowed = 3 - (finData.existingPaymentUrls.length + finData.paymentFiles.length);
                        const toAdd = files.slice(0, maxAllowed);
                        if (toAdd.length) {
                          setFinData(prev => ({ ...prev, paymentFiles: [...prev.paymentFiles, ...toAdd] }));
                        }
                      }
                      e.target.value = '';
                    }}
                    className="block w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100 mb-6 disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                  <p className="text-[10px] text-slate-400 mt-2 mb-4 -translate-y-4">最多上传 3 张图片</p>
                  
                  <div className="mt-auto pt-4 border-t border-slate-200">
                    <label className={`flex items-center gap-3 ${finTargetPO.isFinancialsLocked ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'}`}>
                      <input 
                        type="checkbox" 
                        checked={finData.isPaid}
                        disabled={finTargetPO.isFinancialsLocked}
                        onChange={e => setFinData(prev => ({ ...prev, isPaid: e.target.checked }))}
                        className="w-5 h-5 rounded text-emerald-600 focus:ring-emerald-500 disabled:cursor-not-allowed"
                      />
                      <span className="text-sm font-bold text-emerald-700">款项已结清 (Is Paid)</span>
                    </label>
                  </div>
                </div>

              </div>

              {/* Invoice standalone block */}
              <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-4 max-w-lg mx-auto w-full">
                <div className="flex items-center justify-between gap-3">
                  <h4 className="font-bold text-slate-700 dark:text-slate-300 text-sm">发票管理</h4>
                  <button
                    type="button"
                    onClick={handleExportInvoiceItems}
                    disabled={isFinSaving}
                    className="flex items-center gap-1.5 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    导出发票项目表
                  </button>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">发票号 (Invoice No.)</label>
                  <input 
                    type="text" 
                    value={finData.invoiceNo}
                    disabled={finTargetPO.isFinancialsLocked}
                    onChange={e => setFinData(prev => ({ ...prev, invoiceNo: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 p-2.5 text-sm focus:border-indigo-500 focus:outline-hidden disabled:bg-slate-100 disabled:text-slate-500"
                    placeholder="请输入发票号码..."
                  />
                </div>
                <label className={`flex items-center gap-3 ${finTargetPO.isFinancialsLocked ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'}`}>
                  <input 
                    type="checkbox" 
                    checked={finData.isInvoiced}
                    disabled={finTargetPO.isFinancialsLocked}
                    onChange={e => setFinData(prev => ({ ...prev, isInvoiced: e.target.checked }))}
                    className="w-5 h-5 rounded text-indigo-600 focus:ring-indigo-500 disabled:cursor-not-allowed"
                  />
                  <span className="text-sm font-bold text-slate-700">已开票 (Is Invoiced) - <span className="text-amber-500 font-bold">勾选此项将触发档案锁定</span></span>
                </label>
              </div>
            </div>
            
            <div className="p-4 sm:p-6 bg-slate-100 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 shrink-0 flex justify-end gap-3">
              <button 
                onClick={() => setFinModalOpen(false)}
                disabled={isFinSaving}
                className="px-6 py-2 rounded-xl text-sm font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                取消
              </button>
              {finTargetPO.isFinancialsLocked ? (
                <button 
                  onClick={handleInitiateRevoke}
                  disabled={isFinSaving}
                  className="px-6 py-2 rounded-xl text-sm font-bold text-white bg-red-500 hover:bg-red-600 shadow-md shadow-red-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  修改撤回
                </button>
              ) : (
                <button 
                  onClick={handleInitiateSave}
                  disabled={isFinSaving}
                  className="px-6 py-2 rounded-xl text-sm font-bold text-white bg-amber-500 hover:bg-amber-600 shadow-md shadow-amber-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  保存财务档案
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Print / View Modal */}
      {printModalOpen && printTargetPO && (
        <div className="print-outbound-page animate-fade-in bg-white border border-slate-200 rounded-2xl p-4 sm:p-8 overflow-hidden print:p-0 print:border-none">
            
            <div className="flex justify-between items-center mb-6 border-b border-slate-200 pb-4 print:hidden">
              <button 
                onClick={() => setPrintModalOpen(false)}
                className="flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-800 transition-colors"
              >
                <ArrowLeft className="h-4 w-4" />
                折返回绝打印
              </button>
              <button
                onClick={handleTriggerPrint}
                className="rounded-xl bg-sky-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-sky-500 shadow-lg shadow-sky-600/30 flex items-center gap-2 cursor-pointer transition"
              >
                <Printer className="h-4 w-4" />
                确认打印安全出库单
              </button>
            </div>

            <div 
              id="print-outbound-target" 
              className="bg-white p-4 print:p-0 border border-slate-300 text-slate-900 rounded-lg shadow-sm font-sans mx-auto max-w-4xl print:max-w-none print:w-full"
            >
               <div className="print-outbound-header w-full border-b-2 border-slate-900 pb-4 mb-4 text-center">
                 <h1 className="text-2xl font-black tracking-widest uppercase">商品出库单 (OUTBOUND SLIP)</h1>
                 <p className="text-sm font-mono mt-1 font-bold tracking-widest">单号: {printTargetPO.orderNo}</p>
                 <p className="print-outbound-sequence text-sm font-mono mt-1 font-bold tracking-widest text-red-600">合单序号: {printTargetPO.orderSequenceNo}</p>
               </div>

               <div className="print-outbound-meta w-full mb-6 grid grid-cols-2 text-sm">
                 <div>
                   <p className="mb-1"><b>款式名称:</b> {printTargetPO.productName}</p>
                   <p className="mb-1"><b>主物料SKU:</b> {printTargetPO.productSku}</p>
                 </div>
                 <div className="text-right">
                   <p className="mb-1"><b>出库数量:</b> <span className="font-bold text-lg">{printTargetPO.quantityPairs}</span> 双</p>
                   <p className="mb-1"><b>日期:</b> {new Date().toLocaleDateString('zh-CN')}</p>
                 </div>
               </div>

               <div className="w-full">
                <table className="print-outbound-table w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="border-y-2 border-slate-900 bg-slate-50 font-bold">
                      <th className="p-2 border border-slate-300">物料SKU</th>
                      <th className="p-2 border border-slate-300">名称规格</th>
                      <th className="print-outbound-nowrap p-2 border border-slate-300 text-right">出库量</th>
                      <th className="print-outbound-nowrap p-2 border border-slate-300 text-right">出库价格(¥)</th>
                      <th className="print-outbound-nowrap p-2 border border-slate-300 text-right">单项合计(¥)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-300">
                      {printTargetPO.items.map((item: any) => (
                         <tr key={item.id} className="font-sans break-inside-avoid">
                            <td className="p-2 border border-slate-200 font-mono font-bold">{item.materialSku}</td>
                            <td className="p-2 border border-slate-200">{item.materialName}</td>
                            <td className="print-outbound-nowrap p-2 border border-slate-200 text-right font-mono font-bold">
                              {Number(item.calculationData?.quantity ?? item.quantityNeeded ?? 0).toFixed(4)} {item.unit}
                            </td>
                            {/* CRITICAL MASKING: ONLY SHOW OUTBOUND PRICE */}
                            <td className="print-outbound-nowrap p-2 border border-slate-200 text-right font-mono font-bold text-lg">
                              ¥{Number(item.calculationData?.unitPrice ?? item.outboundPrice ?? 0).toFixed(4)}
                            </td>
                            <td className="print-outbound-nowrap p-2 border border-slate-200 text-right font-mono font-bold text-lg text-slate-800">
                              ¥{Number(item.calculationData?.amount ?? 0).toFixed(4)}
                            </td>
                         </tr>
                      ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-100 font-bold text-lg">
                      <td colSpan={4} className="p-3 border border-slate-300 text-right uppercase tracking-widest text-slate-700">
                        合计付款总金额 (Grand Total):
                      </td>
                      <td className="p-3 border border-slate-300 text-right font-mono font-black text-xl text-slate-900">
                        ¥{printGrandTotal.toFixed(4)}
                      </td>
                    </tr>
                  </tfoot>
              </table>
              </div>
              
              <div className="print-outbound-signatures mt-8 flex justify-between text-xs text-slate-500 font-sans border-t border-slate-300 pt-4 break-inside-avoid">
                 <p>核准人 (Sign): _________________</p>
                 <p>收货人 (Sign): _________________</p>
              </div>
            </div>
        </div>
      )}

      <ConfirmModal
        isOpen={confirmPrintModal.isOpen}
        title="保存成功"
        message="已经完成出库单保存，是否立即跳转查看出库单据以供打印？"
        confirmText="查看出库单"
        cancelText="留在本页"
        onConfirm={() => {
          setShipModalOpen(false);
          setShipTargetPO(null);
          handleOpenPrintModal(confirmPrintModal.poToPrint);
          setConfirmPrintModal({ isOpen: false, poToPrint: null });
        }}
        onCancel={() => {
          setShipModalOpen(false);
          setShipTargetPO(null);
          setConfirmPrintModal({ isOpen: false, poToPrint: null });
        }}
      />

      {countdownModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-fade-in print:hidden">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-md border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className={`p-6 border-b ${countdownAction === 'revoke' ? 'border-red-100 bg-red-50 dark:bg-red-900/20' : 'border-amber-100 bg-amber-50 dark:bg-amber-900/20'}`}>
              <h3 className={`text-xl font-black ${countdownAction === 'revoke' ? 'text-red-600' : 'text-amber-600'} flex items-center gap-2`}>
                ⚠️ 安全确认
              </h3>
            </div>
            <div className="p-6">
              <p className="text-slate-700 dark:text-slate-300 font-bold leading-relaxed">{countdownMessage}</p>
            </div>
            <div className="p-4 bg-slate-50 dark:bg-slate-950 flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
              <button 
                onClick={() => setCountdownModalOpen(false)}
                className="px-5 py-2 rounded-xl text-sm font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-100"
              >
                取消操作
              </button>
              <button 
                disabled={countdownValue > 0}
                onClick={() => {
                  if (countdownAction === 'save') handleSaveFin();
                  if (countdownAction === 'revoke') handleRevokeFin();
                }}
                className={`px-5 py-2 rounded-xl text-sm font-bold text-white shadow-md transition-all ${
                  countdownValue > 0 
                    ? 'bg-slate-400 cursor-not-allowed opacity-80' 
                    : countdownAction === 'revoke' 
                      ? 'bg-red-600 hover:bg-red-500 shadow-red-500/30' 
                      : 'bg-amber-500 hover:bg-amber-400 shadow-amber-500/30'
                }`}
              >
                {countdownValue > 0 ? `确认执行 (${countdownValue}s)` : '确认执行'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Image Zoom Modal */}
      {zoomImgUrl && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/90 backdrop-blur-md p-4 print:hidden cursor-zoom-out" onClick={() => setZoomImgUrl(null)}>
          <button 
            className="absolute top-6 right-6 text-white/50 hover:text-white transition-colors"
            onClick={(e) => { e.stopPropagation(); setZoomImgUrl(null); }}
          >
            <XCircle className="h-10 w-10" />
          </button>
          <img src={zoomImgUrl} alt="Zoomed" className="max-w-full max-h-[90vh] object-contain shadow-2xl rounded-lg" onClick={(e) => e.stopPropagation()} />
        </div>
      )}
    </div>
  );
}
