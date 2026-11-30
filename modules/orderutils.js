export function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getLocalTimeString(date = new Date()) {
  return date.toLocaleTimeString('ka-GE', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}

export function formatDate(value) {
  if (!value) return '—';
  const [year, month, day] = value.split('-');
  return `${day}.${month}.${year}`;
}

export function formatDateTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString('ka-GE');
}

export function toCurrency(value) {
  return `${Number(value || 0).toLocaleString('ka-GE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })} ლ`;
}

export function calculateSubtotal(quantity, price) {
  return Number(quantity || 0) * Number(price || 0);
}

export function getSortedSales(sales) {
  return [...sales].sort((a, b) => {
    const dateCompare = b.saleDate.localeCompare(a.saleDate);
    if (dateCompare !== 0) return dateCompare;
    return new Date(b.createdAt) - new Date(a.createdAt);
  });
}

export function buildSaleOrder(preview) {
  let items = [];

  if (Array.isArray(preview.items) && preview.items.length) {
    items = preview.items.map((item) => ({
      code: item.code,
      name: item.name,
      quantity: Number(item.quantity || 0),
      unitPrice: Number(item.unitPrice || 0),
      catalogPrice: Number(item.catalogPrice ?? item.unitPrice ?? 0),
      priceModified: Boolean(item.priceModified),
      settledQty: Math.min(Number(item.quantity || 0), Math.max(0, Number(item.settledQty || 0))),
      total: Number(item.total || Number(item.quantity || 0) * Number(item.unitPrice || 0))
    }));
  }

  const totalAmount = items.reduce((sum, item) => sum + Number(item.total || 0), 0);

  const now = new Date().toISOString();

  return {
    id: preview.id || crypto.randomUUID(),
    storeName: (preview.storeName || '').trim(),
    storePhone: preview.storePhone || '',
    storeAddress: preview.storeAddress || '',
    saleDate: preview.saleDate,
    saleTime: preview.saleTime,
    status: preview.status || 'მიღებულია',
    notes: (preview.notes || '').trim(),
    consignment: Boolean(preview.consignment),
    consignmentDue: preview.consignment ? String(preview.consignmentDue || '') : '',
    consignmentSettled: Boolean(preview.consignment) && Boolean(preview.consignmentSettled),
    consignmentReceipts: preview.consignment
      ? (Array.isArray(preview.consignmentReceipts) ? preview.consignmentReceipts : [])
      : [],
    items,
    totalAmount,
    createdAt: preview.createdAt || now,
    updatedAt: preview.updatedAt || now
  };
}

function countsOnSaleDay(sale) {
  if (!sale || sale.deleted) return 0;
  if (sale.consignment && ((sale.consignmentReceipts || []).length || !sale.consignmentSettled)) return 0;
  return Number(sale.totalAmount) || 0;
}

export function receiptTotal(rows, selectedDate) {
  let total = 0;
  (rows || []).forEach((sale) => {
    (sale.consignmentReceipts || []).forEach((receipt) => {
      if (String(receipt?.date || '').slice(0, 10) === selectedDate) {
        total += Number(receipt.amount) || 0;
      }
    });
  });
  return Math.round(total * 100) / 100;
}

export function getDailyReport(sales, selectedDate, receiptRows) {
  const filtered = sales.filter((sale) => sale.saleDate === selectedDate);
  const settledConsignment = receiptTotal(receiptRows, selectedDate);

  const byStore = filtered.reduce((map, sale) => {
    const current = map.get(sale.storeName) || {
      storeName: sale.storeName,
      salesCount: 0,
      units: 0,
      total: 0
    };

    current.salesCount += 1;
    current.units += sale.items.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
    current.total += countsOnSaleDay(sale);
    map.set(sale.storeName, current);
    return map;
  }, new Map());

  const salesTotal = filtered.reduce((sum, sale) => sum + countsOnSaleDay(sale), 0);

  return {
    selectedDate,
    total: Math.round((salesTotal + settledConsignment) * 100) / 100,
    settledConsignment,
    stores: [...byStore.values()].sort((a, b) => b.total - a.total)
  };
}
