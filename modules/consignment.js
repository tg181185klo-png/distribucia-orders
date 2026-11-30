export function openUnits(item) {
  const qty = Number(item?.quantity) || 0;
  const settled = Math.min(qty, Math.max(0, Number(item?.settledQty) || 0));
  return Math.max(0, Math.round((qty - settled) * 1000) / 1000);
}

export function itemOpenAmount(item) {
  const qty = Number(item?.quantity) || 0;
  const open = openUnits(item);
  const total = Number(item?.total) || qty * Number(item?.unitPrice || 0);
  if (qty <= 0 || open <= 0) return 0;
  return (open / qty) * total;
}

export function orderOpenUnits(sale) {
  return (sale?.items || []).reduce((sum, item) => sum + openUnits(item), 0);
}

export function orderOpenAmount(sale) {
  return (sale?.items || []).reduce((sum, item) => sum + itemOpenAmount(item), 0);
}

export function isOpenConsignment(sale) {
  return Boolean(sale?.consignment) && !sale?.consignmentSettled && sale?.deleted !== true;
}

export function settleQuantity(sale, quantity, date) {
  let left = Math.round((Number(quantity) || 0) * 1000) / 1000;
  let taken = 0;
  let amount = 0;
  const items = (sale.items || []).map((item) => ({ ...item }));
  items.forEach((item) => {
    if (left <= 0) return;
    const open = openUnits(item);
    const take = Math.min(open, left);
    if (take <= 0) return;
    const qty = Number(item.quantity) || 0;
    const total = Number(item.total) || qty * Number(item.unitPrice || 0);
    amount += qty > 0 ? (take / qty) * total : 0;
    taken += take;
    item.settledQty = Math.round(((Number(item.settledQty) || 0) + take) * 1000) / 1000;
    left = Math.round((left - take) * 1000) / 1000;
  });
  const receipts = Array.isArray(sale.consignmentReceipts) ? sale.consignmentReceipts.map((entry) => ({ ...entry })) : [];
  if (taken > 0 && date) {
    receipts.push({
      date: String(date).slice(0, 10),
      quantity: Math.round(taken * 1000) / 1000,
      amount: Math.round(amount * 100) / 100
    });
  }
  const stillOpen = items.some((item) => openUnits(item) > 0);
  return {
    ...sale,
    items,
    consignment: true,
    consignmentReceipts: receipts,
    consignmentSettled: !stillOpen,
    updatedAt: new Date().toISOString()
  };
}
