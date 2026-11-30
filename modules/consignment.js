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

export function settleQuantity(sale, quantity) {
  let left = Math.round((Number(quantity) || 0) * 1000) / 1000;
  const items = (sale.items || []).map((item) => ({ ...item }));
  items.forEach((item) => {
    if (left <= 0) return;
    const open = openUnits(item);
    const take = Math.min(open, left);
    item.settledQty = Math.round(((Number(item.settledQty) || 0) + take) * 1000) / 1000;
    left = Math.round((left - take) * 1000) / 1000;
  });
  const stillOpen = items.some((item) => openUnits(item) > 0);
  return {
    ...sale,
    items,
    consignment: true,
    consignmentSettled: !stillOpen,
    updatedAt: new Date().toISOString()
  };
}
