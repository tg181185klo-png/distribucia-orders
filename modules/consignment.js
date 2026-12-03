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

function roundMoney(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

export function settleAmount(sale, money, date) {
  const openTotal = roundMoney(orderOpenAmount(sale));
  let left = Math.min(openTotal, roundMoney(money));
  let takenQty = 0;
  let takenAmount = 0;
  const items = (sale.items || []).map((item) => ({ ...item }));
  items.forEach((item) => {
    if (left <= 0) return;
    const openMoney = itemOpenAmount(item);
    if (openMoney <= 0) return;
    const pay = Math.min(openMoney, left);
    const qty = Number(item.quantity) || 0;
    const total = Number(item.total) || qty * Number(item.unitPrice || 0);
    const unit = qty > 0 ? total / qty : 0;
    const takeQty = unit > 0 ? pay / unit : 0;
    item.settledQty = Math.round(((Number(item.settledQty) || 0) + takeQty) * 1000) / 1000;
    takenQty += takeQty;
    takenAmount += pay;
    left = roundMoney(left - pay);
  });
  const receipts = Array.isArray(sale.consignmentReceipts) ? sale.consignmentReceipts.map((entry) => ({ ...entry })) : [];
  if (takenAmount > 0 && date) {
    receipts.push({
      date: String(date).slice(0, 10),
      quantity: Math.round(takenQty * 1000) / 1000,
      amount: roundMoney(takenAmount)
    });
  }
  const stillOpen = roundMoney(items.reduce((sum, item) => sum + itemOpenAmount(item), 0)) > 0.009;
  return {
    ...sale,
    items,
    consignment: true,
    consignmentReceipts: receipts,
    consignmentSettled: !stillOpen,
    updatedAt: new Date().toISOString()
  };
}
