const MONTHS = [
  ['იანვარ', 1],
  ['თებერვალ', 2],
  ['მარტ', 3],
  ['აპრილ', 4],
  ['მაის', 5],
  ['ივნის', 6],
  ['ივლის', 7],
  ['აგვისტ', 8],
  ['სექტემბერ', 9],
  ['ოქტომბერ', 10],
  ['ნოემბერ', 11],
  ['დეკემბერ', 12]
];

const STOP = new Set(
  'ნავაჭრი ნავაჭრია ნავაჭრი იყო ჯამი ჯამურად თანხა თანხაა რამდენი რამდენ რა როდის ვინ რომელ რომელიც დღეს გუშინ გუშინწინ თვე თვეში კვირა კვირაში შეკვეთა შეკვეთები შეკვეთაა კონსიგნაცია კონსიგნაციაზე პროდუქტი პროდუქტზე პროდუქტები პროდუქტების კოდი კოდზე კოდის კოდები მაღაზია მომხმარებელი სახელი გასტუმრება გასტუმრებული ვადა ვადაგადაცილებული ღია სულ მთლიანად ყველა ყველაზე ტოპ ბოლო დან მდე ამ გასულ არის იყო მაქვს მქონდა აქვს აქვთ ლარი ლარიაში ცალი ც ჩაჯდა ჩანს მითხარი მიპასუხე გაიყიდა გაყიდა გაყიდული გაყიდულა გაყიდვა გაყიდვები ქუთაისი ქუთაისში ქუთაისის ლილო ლილოზე ლილოში დიღომი დიღომში დიღმის ფილიალი ფილიალში ფინანსები ფინანსების სამივე შემოსავალი ხარჯი'.split(
    /\s+/
  )
);

function roundMoney(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

function money(value) {
  return `${roundMoney(value).toFixed(2)} ლ`;
}

function addDays(isoDate, days) {
  const date = new Date(`${isoDate}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function monthEnd(year, month) {
  return new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
}

function active(orders) {
  return (orders || []).filter((sale) => sale && sale.deleted !== true && sale.saleDate);
}

function countsOnSaleDay(sale) {
  if (sale.consignment && ((sale.consignmentReceipts || []).length || !sale.consignmentSettled)) return 0;
  return Number(sale.totalAmount) || 0;
}

function openAmount(sale) {
  if (!sale.consignment || sale.consignmentSettled) return 0;
  return (sale.items || []).reduce((sum, item) => {
    const qty = Number(item.quantity) || 0;
    const settled = Math.min(qty, Math.max(0, Number(item.settledQty) || 0));
    const open = Math.max(0, qty - settled);
    const total = Number(item.total) || qty * Number(item.unitPrice || 0);
    if (qty <= 0 || open <= 0) return sum;
    return sum + (open / qty) * total;
  }, 0);
}

function inRange(day, from, to) {
  return Boolean(day) && day >= from && day <= to;
}

function explicitDates(text, today) {
  const year = Number(today.slice(0, 4));
  const found = [];
  const add = (value) => {
    if (/^20\d{2}-\d{2}-\d{2}$/.test(value)) found.push(value);
  };
  for (const match of text.matchAll(/\b(20\d{2})-(\d{2})-(\d{2})\b/g)) {
    add(`${match[1]}-${match[2]}-${match[3]}`);
  }
  for (const match of text.matchAll(/\b(\d{1,2})[./](\d{1,2})[./](20\d{2})\b/g)) {
    add(`${match[3]}-${String(match[2]).padStart(2, '0')}-${String(match[1]).padStart(2, '0')}`);
  }
  for (const match of text.matchAll(/(\d{1,2})\s*([ა-ჰ]+)\w*\s*(20\d{2})?/g)) {
    const month = MONTHS.find(([name]) => match[2].startsWith(name));
    if (!month) continue;
    add(`${match[3] || year}-${String(month[1]).padStart(2, '0')}-${String(match[1]).padStart(2, '0')}`);
  }
  return [...new Set(found)].sort();
}

export function parseRange(question, today) {
  const text = String(question || '').toLowerCase();
  const dates = explicitDates(text, today);
  if (dates.length >= 2) return { from: dates[0], to: dates[dates.length - 1], label: `${dates[0]} — ${dates[dates.length - 1]}` };
  if (dates.length === 1) return { from: dates[0], to: dates[0], label: dates[0] };
  if (text.includes('გუშინწინ')) {
    const day = addDays(today, -2);
    return { from: day, to: day, label: day };
  }
  if (text.includes('გუშინ')) {
    const day = addDays(today, -1);
    return { from: day, to: day, label: day };
  }
  if (text.includes('ამ კვირ')) {
    const date = new Date(`${today}T12:00:00Z`);
    const weekday = date.getUTCDay();
    const monday = addDays(today, weekday === 0 ? -6 : 1 - weekday);
    return { from: monday, to: today, label: `${monday} — ${today}` };
  }
  if (text.includes('გასულ თვ')) {
    const [year, month] = today.split('-').map(Number);
    const prevMonth = month === 1 ? 12 : month - 1;
    const prevYear = month === 1 ? year - 1 : year;
    const from = `${prevYear}-${String(prevMonth).padStart(2, '0')}-01`;
    return { from, to: monthEnd(prevYear, prevMonth), label: 'გასული თვე' };
  }
  if (text.includes('ამ თვ')) {
    return { from: `${today.slice(0, 7)}-01`, to: today, label: 'ეს თვე' };
  }
  if (/სულ|ჯამურად|მთლიანად|ყველა დღ/.test(text)) {
    return { from: '2000-01-01', to: '2999-12-31', label: 'მთელი პერიოდი' };
  }
  if (text.includes('დღეს')) return { from: today, to: today, label: today };
  return null;
}

function rangeOrToday(question, today, intent) {
  const parsed = parseRange(question, today);
  if (parsed) return parsed;
  if (intent === 'turnover') return { from: today, to: today, label: today };
  return { from: '2000-01-01', to: '2999-12-31', label: 'მთელი პერიოდი' };
}

function salesIn(orders, from, to) {
  return active(orders).filter((sale) => inRange(sale.saleDate, from, to));
}

function turnover(orders, from, to) {
  let total = 0;
  let receipt = 0;
  const sales = salesIn(orders, from, to);
  sales.forEach((sale) => {
    total += countsOnSaleDay(sale);
  });
  active(orders).forEach((sale) => {
    (sale.consignmentReceipts || []).forEach((entry) => {
      if (inRange(entry.date, from, to)) receipt += Number(entry.amount) || 0;
    });
  });
  const consignment = sales.filter((sale) => sale.consignment && !sale.consignmentSettled);
  const owed = consignment.reduce((sum, sale) => sum + openAmount(sale), 0);
  return {
    total: roundMoney(total + receipt),
    orders: sales.length,
    receipt: roundMoney(receipt),
    consignmentCount: consignment.length,
    owed: roundMoney(owed)
  };
}

function leftoverWords(question) {
  return String(question || '')
    .toLowerCase()
    .replace(/[0-9./-]+/g, ' ')
    .replace(/[^\u10a0-\u10ff\s]/g, ' ')
    .split(/\s+/)
    .map((word) => word.trim())
    .filter((word) => word.length >= 3 && !STOP.has(word));
}

function findCustomers(orders, words) {
  if (!words.length) return [];
  const names = new Map();
  active(orders).forEach((sale) => {
    const name = String(sale.storeName || '').trim();
    if (!name) return;
    const hay = name.toLowerCase();
    if (words.every((word) => hay.includes(word))) names.set(name, true);
  });
  return [...names.keys()];
}

function findProducts(orders, question, words) {
  const code = String(question || '').match(/\d+\s*\/\s*[0-9a-zა-ჰ]+/i);
  const compact = code ? code[0].replace(/\s+/g, '').toLowerCase() : '';
  const map = new Map();
  active(orders).forEach((sale) => {
    (sale.items || []).forEach((item) => {
      const itemCode = String(item.code || '').toLowerCase();
      const itemName = String(item.name || '').toLowerCase();
      const codeHit = compact && itemCode === compact;
      const wordHit = words.length && words.every((word) => itemName.includes(word) || itemCode.includes(word));
      if (!codeHit && !wordHit) return;
      const key = item.code || item.name;
      const current = map.get(key) || { code: item.code || '', name: item.name || '', quantity: 0, total: 0 };
      current.quantity += Number(item.quantity) || 0;
      current.total += Number(item.total) || 0;
      map.set(key, current);
    });
  });
  return [...map.values()].sort((a, b) => b.total - a.total);
}

function customerSummary(orders, name, from, to) {
  const sales = salesIn(orders, from, to).filter((sale) => sale.storeName === name);
  const total = sales.reduce((sum, sale) => sum + (Number(sale.totalAmount) || 0), 0);
  const owed = sales.reduce((sum, sale) => sum + openAmount(sale), 0);
  return { name, orders: sales.length, total: roundMoney(total), owed: roundMoney(owed) };
}

function topCustomers(orders, from, to) {
  const map = new Map();
  salesIn(orders, from, to).forEach((sale) => {
    const name = sale.storeName || 'უცნობი';
    const current = map.get(name) || { name, total: 0, orders: 0 };
    current.total += Number(sale.totalAmount) || 0;
    current.orders += 1;
    map.set(name, current);
  });
  return [...map.values()].sort((a, b) => b.total - a.total).slice(0, 5);
}

function openConsignments(orders, today, onlyOverdue) {
  return active(orders)
    .filter((sale) => sale.consignment && !sale.consignmentSettled)
    .filter((sale) => !onlyOverdue || (sale.consignmentDue && sale.consignmentDue < today))
    .map((sale) => ({
      name: sale.storeName || 'უცნობი',
      due: sale.consignmentDue || '',
      owed: roundMoney(openAmount(sale)),
      date: sale.saleDate
    }))
    .filter((row) => row.owed > 0)
    .sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
}

function formatList(rows, line, limit) {
  const max = limit || rows.length;
  const shown = rows.slice(0, max).map(line);
  const extra = rows.length > max ? `\nდა კიდევ ${rows.length - max}.` : '';
  return shown.join('\n') + extra;
}

function normCode(value) {
  return String(value || '').toLowerCase().replace(/\s+/g, '');
}

function codeNeedles(question) {
  const text = String(question || '');
  const found = [];
  for (const match of text.matchAll(/\d+(?:\s*\/\s*[0-9a-zა-ჰ]+)+/gi)) {
    found.push(normCode(match[0]));
  }
  const lower = text.toLowerCase();
  const codeLookup = found.length > 0 || /კოდ/.test(lower) || /^\s*\d{1,4}\s*$/.test(lower.trim());
  if (codeLookup) {
    let bare = lower.replace(/\d+(?:\s*\/\s*[0-9a-zა-ჰ]+)+/gi, ' ');
    bare = bare.replace(/\b20\d{2}-\d{2}-\d{2}\b/g, ' ');
    bare = bare.replace(/\b\d{1,2}[./]\d{1,2}(?:[./]20\d{2})?\b/g, ' ');
    bare = bare.replace(/\d{1,2}\s*(?:იანვარ|თებერვალ|მარტ|აპრილ|მაის|ივნის|ივლის|აგვისტ|სექტემბერ|ოქტომბერ|ნოემბერ|დეკემბერ)[ა-ჰ]*/g, ' ');
    for (const match of bare.matchAll(/\b(\d{1,4})\b/g)) found.push(match[1]);
  }
  return [...new Set(found)];
}

function codeHit(code, needle) {
  if (code === needle) return true;
  if (!needle || !code.startsWith(needle)) return false;
  const next = code[needle.length];
  if (!next || next === '/') return true;
  return false;
}

function phoneNeedle(question) {
  const digits = String(question || '').replace(/\D/g, '');
  return digits.length >= 5 ? digits : '';
}

function customerDirectory(orders) {
  const map = new Map();
  active(orders).forEach((sale) => {
    const name = String(sale.storeName || '').trim() || 'უცნობი';
    const current = map.get(name) || { name, phones: new Set(), addresses: new Set(), sales: [] };
    if (sale.storePhone) current.phones.add(String(sale.storePhone).trim());
    if (sale.storeAddress) current.addresses.add(String(sale.storeAddress).trim());
    current.sales.push(sale);
    map.set(name, current);
  });
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'ka'));
}

function customerMatches(record, words, digits) {
  const hay = `${record.name} ${[...record.phones].join(' ')} ${[...record.addresses].join(' ')}`.toLowerCase();
  const phones = [...record.phones].join('').replace(/\D/g, '');
  if (digits && phones.includes(digits)) return true;
  if (!words.length) return false;
  return words.every((word) => hay.includes(word));
}

function customerCard(record, showAllOrders) {
  const sales = record.sales.slice().sort((a, b) => String(b.saleDate).localeCompare(String(a.saleDate)));
  const total = roundMoney(sales.reduce((sum, sale) => sum + (Number(sale.totalAmount) || 0), 0));
  const owed = roundMoney(sales.reduce((sum, sale) => sum + openAmount(sale), 0));
  const phones = [...record.phones].filter(Boolean).join(', ') || 'არ არის';
  const addresses = [...record.addresses].filter(Boolean).join(', ') || 'არ არის';
  const limit = showAllOrders ? sales.length : 6;
  const ordersText = formatList(sales, (sale) => {
    const items = (sale.items || [])
      .map((item) => `${item.code || ''} ${item.name || ''} ${item.quantity || 0} ც × ${money(item.unitPrice)}`)
      .join('; ');
    const mark = sale.consignment && !sale.consignmentSettled ? `, კონსიგნაცია ${sale.consignmentDue || ''}, დარჩა ${money(openAmount(sale))}` : '';
    return `${sale.saleDate} — ${money(sale.totalAmount)}${mark}${items ? ` — ${items}` : ''}`;
  }, limit);
  return `${record.name}\nტელეფონი: ${phones}\nმისამართი: ${addresses}\nშეკვეთა ${sales.length}, ჯამი ${money(total)}${owed ? `, კონსიგნაციაზე დარჩა ${money(owed)}` : ''}\n${ordersText}`;
}

function allKnownProducts(products, orders) {
  const byCode = new Map();
  (products || []).forEach((product) => {
    const key = normCode(product.code);
    if (key) byCode.set(key, product);
  });
  active(orders).forEach((sale) => {
    (sale.items || []).forEach((item) => {
      const key = normCode(item.code);
      if (!key || byCode.has(key)) return;
      byCode.set(key, { code: item.code, name: item.name || '', price: Number(item.unitPrice) || 0 });
    });
  });
  return [...byCode.values()].sort((a, b) => String(a.code).localeCompare(String(b.code), 'en', { numeric: true }));
}

function catalogMatches(products, orders, question, words) {
  const needles = codeNeedles(question);
  return allKnownProducts(products, orders).filter((product) => {
    const code = normCode(product.code);
    const name = String(product.name || '').toLowerCase();
    if (needles.some((needle) => codeHit(code, needle))) return true;
    if (!needles.length && words.length && words.every((word) => name.includes(word) || code.includes(word))) return true;
    return false;
  });
}

function soldProducts(orders, from, to) {
  const map = new Map();
  salesIn(orders, from, to).forEach((sale) => {
    (sale.items || []).forEach((item) => {
      const key = normCode(item.code) || String(item.name || '').trim().toLowerCase();
      if (!key) return;
      const current = map.get(key) || { code: item.code || '', name: item.name || '', quantity: 0, total: 0 };
      current.quantity += Number(item.quantity) || 0;
      current.total += Number(item.total) || 0;
      if (!current.name && item.name) current.name = item.name;
      map.set(key, current);
    });
  });
  return [...map.values()]
    .filter((item) => item.quantity > 0)
    .sort((a, b) => String(a.code).localeCompare(String(b.code), 'en', { numeric: true }));
}

function productStats(orders, code, from, to) {
  let quantity = 0;
  let total = 0;
  let last = '';
  const buyers = new Set();
  const source = from ? salesIn(orders, from, to) : active(orders);
  source.forEach((sale) => {
    (sale.items || []).forEach((item) => {
      if (normCode(item.code) !== normCode(code)) return;
      quantity += Number(item.quantity) || 0;
      total += Number(item.total) || 0;
      if (sale.saleDate > last) last = sale.saleDate;
      if (sale.storeName) buyers.add(sale.storeName);
    });
  });
  return { quantity, total: roundMoney(total), last, buyers: buyers.size };
}

function productCard(product, orders, range) {
  const stats = productStats(orders, product.code, range?.from, range?.to);
  const sold = stats.quantity
    ? `გაყიდული ${stats.quantity} ც, ${money(stats.total)}, ${stats.buyers} მომხმარებელთან, ბოლოს ${stats.last}`
    : 'ჯერ არ გაყიდულა';
  return `${product.code} — ${product.name}\nკატალოგის ფასი ${money(product.price)}. ${sold}.`;
}

const FINANCE_BRANCHES = ['ქუთაისი', 'ლილო', 'დიღომი'];

function askedFinanceBranches(text) {
  const found = [];
  if (text.includes('ქუთაის')) found.push('ქუთაისი');
  if (text.includes('ლილო')) found.push('ლილო');
  if (text.includes('დიღომ')) found.push('დიღომი');
  if (!found.length && /ფილიალ|ფინანს|სამივე/.test(text)) return FINANCE_BRANCHES.slice();
  return found;
}

export function needsFinanceStore(question) {
  return askedFinanceBranches(String(question || '').toLowerCase()).length > 0;
}

function isRealFinanceProduct(sale) {
  const code = String(sale.code || '').trim();
  if (!code || code === '—' || code === '-') return false;
  if (sale.name === 'დღის შემოსავალი') return false;
  return true;
}

function financeRows(finance, branch, from, to) {
  const sales = (finance?.sales || []).filter((sale) => sale.branch === branch && inRange(sale.date, from, to));
  const expenses = (finance?.expenses || []).filter((row) => row.branch === branch && inRange(row.date, from, to));
  return { sales, expenses };
}

function financeProducts(finance, branch) {
  const map = new Map();
  (finance?.sales || []).forEach((sale) => {
    if (sale.branch !== branch || !isRealFinanceProduct(sale)) return;
    const key = normCode(sale.code);
    if (!map.has(key)) map.set(key, { code: sale.code, name: sale.name || '' });
  });
  const stock = finance?.inventory?.[branch] || {};
  Object.keys(stock).forEach((code) => {
    const key = normCode(code);
    if (!key || map.has(key)) return;
    map.set(key, { code, name: '' });
  });
  return [...map.values()].sort((a, b) => String(a.code).localeCompare(String(b.code), 'en', { numeric: true }));
}

function financeSold(sales) {
  const map = new Map();
  sales.filter(isRealFinanceProduct).forEach((sale) => {
    const key = normCode(sale.code) || sale.name.toLowerCase();
    const current = map.get(key) || { code: sale.code, name: sale.name, quantity: 0, total: 0 };
    current.quantity += sale.quantity;
    current.total += sale.amount;
    if (!current.name && sale.name) current.name = sale.name;
    map.set(key, current);
  });
  return [...map.values()]
    .filter((item) => item.quantity !== 0 || item.total !== 0)
    .sort((a, b) => String(a.code).localeCompare(String(b.code), 'en', { numeric: true }));
}

function financeProductMatches(finance, branch, question, words) {
  const needles = codeNeedles(question);
  return financeProducts(finance, branch).filter((product) => {
    const code = normCode(product.code);
    const name = String(product.name || '').toLowerCase();
    if (needles.some((needle) => codeHit(code, needle))) return true;
    if (!needles.length && words.length && words.every((word) => name.includes(word) || code.includes(word))) return true;
    return false;
  });
}

function financeStock(finance, branch, code) {
  const stock = finance?.inventory?.[branch] || {};
  const key = Object.keys(stock).find((item) => normCode(item) === normCode(code));
  return key ? Number(stock[key]) || 0 : null;
}

function answerFinanceBranch(finance, lower, today, branch) {
  const words = leftoverWords(lower);
  const wantsAll = /ყველა|სია|სრული/.test(lower);
  const head = `${branch} (ფინანსების ბაზა)`;

  if (/ნაშთ|მარაგ|საწყობ/.test(lower)) {
    const stock = finance.inventory?.[branch] || {};
    const rows = Object.entries(stock).sort((a, b) => String(a[0]).localeCompare(String(b[0]), 'en', { numeric: true }));
    if (!rows.length) return `${head}: ნაშთი ბაზაში არ წერია.`;
    return `${head}, ნაშთი ${rows.length} კოდი:\n${formatList(rows, ([code, qty]) => `${code} — ${qty} ც`, rows.length)}`;
  }

  if (/ხარჯ/.test(lower)) {
    const range = parseRange(lower, today) || { from: today, to: today, label: today };
    const { expenses } = financeRows(finance, branch, range.from, range.to);
    if (!expenses.length) return `${head}, ${range.label}: ხარჯი არ არის.`;
    const map = new Map();
    let operating = 0;
    let card = 0;
    expenses.forEach((row) => {
      const current = map.get(row.category) || 0;
      map.set(row.category, current + row.amount);
      if (row.method === 'ბარათი') card += row.amount;
      else operating += row.amount;
    });
    const rows = [...map.entries()].sort((a, b) => b[1] - a[1]);
    return `${head}, ${range.label}: საოპერაციო ხარჯი ${money(operating)}${card ? `, ბარათით ${money(card)}` : ''}.\n${formatList(rows, ([name, amount]) => `${name} — ${money(amount)}`, rows.length)}`;
  }

  if (/კონსიგნ|ბე/.test(lower)) {
    const open = (finance.sales || []).filter((sale) => {
      if (sale.branch !== branch) return false;
      const credit = sale.method === 'კონსიგნაცია' || String(sale.status).includes('ბე');
      return credit && sale.amount - sale.paid > 0.009;
    });
    const owed = roundMoney(open.reduce((sum, sale) => sum + (sale.amount - sale.paid), 0));
    if (!open.length) return `${head}: ღია კონსიგნაცია ან ბე არ არის.`;
    const map = new Map();
    open.forEach((sale) => {
      const key = sale.buyer || 'მყიდველი არ წერია';
      const current = map.get(key) || { name: key, owed: 0 };
      current.owed += sale.amount - sale.paid;
      map.set(key, current);
    });
    const rows = [...map.values()].sort((a, b) => b.owed - a.owed);
    return `${head}: ღია კონსიგნაცია/ბე ${money(owed)}.\n${formatList(rows, (row) => `${row.name} — ${money(row.owed)}`, rows.length)}`;
  }

  if (wantsAll && /პროდუქტ|კოდ|კატალოგ/.test(lower) && !/გაიყიდ|გაყიდ/.test(lower)) {
    const rows = financeProducts(finance, branch);
    if (!rows.length) return `${head}: პროდუქტი ბაზაში არ ჩანს.`;
    return `${head}, ${rows.length} პროდუქტი:\n${formatList(rows, (item) => {
      const stock = financeStock(finance, branch, item.code);
      return `${item.code}${item.name ? ` — ${item.name}` : ''}${stock === null ? '' : ` — ნაშთი ${stock} ც`}`;
    }, rows.length)}`;
  }

  if (/გაიყიდ|გაყიდ/.test(lower) && /პროდუქტ|კოდ|რა|რომელ/.test(lower) && !codeNeedles(lower).length) {
    const range = parseRange(lower, today) || { from: '2000-01-01', to: '2999-12-31', label: 'მთელი პერიოდი' };
    const { sales } = financeRows(finance, branch, range.from, range.to);
    const rows = financeSold(sales);
    if (!rows.length) return `${head}, ${range.label}: პროდუქტი არ გაყიდულა.`;
    const quantity = rows.reduce((sum, item) => sum + item.quantity, 0);
    const total = roundMoney(rows.reduce((sum, item) => sum + item.total, 0));
    return `${head}, ${range.label}: გაიყიდა ${rows.length} სახეობა, ${quantity} ც, ${money(total)}.\n${formatList(rows, (item) => `${item.code} — ${item.name} — ${item.quantity} ც, ${money(item.total)}`, rows.length)}`;
  }

  const foundProducts = financeProductMatches(finance, branch, lower, words);
  const digits = phoneNeedle(lower);
  const productIntent = /პროდუქტ|კოდ|კატალოგ/.test(lower) || codeNeedles(lower).length > 0;
  if (foundProducts.length && productIntent) {
    const range = parseRange(lower, today);
    const { sales } = range ? financeRows(finance, branch, range.from, range.to) : { sales: (finance.sales || []).filter((sale) => sale.branch === branch) };
    return formatList(foundProducts, (product) => {
      const rows = sales.filter((sale) => isRealFinanceProduct(sale) && normCode(sale.code) === normCode(product.code));
      const quantity = rows.reduce((sum, sale) => sum + sale.quantity, 0);
      const total = roundMoney(rows.reduce((sum, sale) => sum + sale.amount, 0));
      const stock = financeStock(finance, branch, product.code);
      const sold = quantity ? `გაყიდული ${quantity} ც, ${money(total)}` : 'ამ პერიოდში არ გაყიდულა';
      return `${head}\n${product.code}${product.name ? ` — ${product.name}` : ''}\n${sold}.${stock === null ? '' : ` ნაშთი ${stock} ც.`}`;
    }, foundProducts.length);
  }
  if (productIntent) return `${head}: ასეთი კოდი ან დასახელება ამ ფილიალის ბაზაში არ არის.`;

  if (/მომხმარ|მყიდველ|კლიენტ|ტელეფონ/.test(lower) || digits) {
    const directory = new Map();
    (finance.customers || []).forEach((row) => {
      if (row.branch !== branch) return;
      const current = directory.get(row.name) || { name: row.name, phones: new Set(), total: 0, count: 0 };
      if (row.phone) current.phones.add(row.phone);
      directory.set(row.name, current);
    });
    (finance.sales || []).forEach((sale) => {
      if (sale.branch !== branch || !sale.buyer) return;
      const current = directory.get(sale.buyer) || { name: sale.buyer, phones: new Set(), total: 0, count: 0 };
      current.total += sale.amount;
      current.count += 1;
      directory.set(sale.buyer, current);
    });
    let rows = [...directory.values()];
    if (words.length || digits) {
      rows = rows.filter((row) => {
        const hay = `${row.name} ${[...row.phones].join(' ')}`.toLowerCase();
        const phones = [...row.phones].join('').replace(/\D/g, '');
        if (digits && phones.includes(digits)) return true;
        return words.length > 0 && words.every((word) => hay.includes(word));
      });
    }
    if (!rows.length) return `${head}: ასეთი მომხმარებელი ბაზაში ვერ ვიპოვე.`;
    rows.sort((a, b) => a.name.localeCompare(b.name, 'ka'));
    return `${head}, ${rows.length} მომხმარებელი:\n${formatList(rows, (row) => {
      const phone = [...row.phones][0] || '';
      return `${row.name}${phone ? ` — ${phone}` : ''} — ${row.count} გაყიდვა, ${money(row.total)}`;
    }, rows.length)}`;
  }

  const range = parseRange(lower, today) || { from: today, to: today, label: today };
  const { sales, expenses } = financeRows(finance, branch, range.from, range.to);
  if (!sales.length && !expenses.length) return `${head}, ${range.label}: ჩანაწერი არ არის.`;
  const revenue = roundMoney(sales.reduce((sum, sale) => sum + sale.amount, 0));
  const credit = roundMoney(
    sales.reduce((sum, sale) => {
      const isCredit = sale.method === 'კონსიგნაცია' || String(sale.status).includes('ბე');
      return sum + (isCredit ? Math.max(0, sale.amount - sale.paid) : 0);
    }, 0)
  );
  const operating = roundMoney(expenses.reduce((sum, row) => sum + (row.method === 'ბარათი' ? 0 : row.amount), 0));
  const parts = [`${head}, ${range.label}: შემოსავალი ${money(revenue)}.`, `გაყიდვის ხაზი ${sales.length}.`];
  if (credit) parts.push(`ღია კონსიგნაცია/ბე ${money(credit)}.`);
  if (operating) parts.push(`საოპერაციო ხარჯი ${money(operating)}.`);
  return parts.join(' ');
}

function answerFinance(finance, lower, today, branches) {
  if (!finance) return 'ფინანსების ბაზა (ქუთაისი, ლილო, დიღომი) ვერ წავიკითხე. დისტრიბუციის ბაზა ცალკეა და ამ ფილიალებს არ შეიცავს.';
  return branches.map((branch) => answerFinanceBranch(finance, lower, today, branch)).join('\n\n');
}

function answerDistribution(orders, question, today, products) {
  const text = String(question || '').trim();
  const lower = text.toLowerCase();
  if (!text) return 'დაწერე კითხვა. მაგალითად: დღეს რამდენი ნავაჭრია?';

  if (/ბორტ|ნაშთ/.test(lower) && !/კონსიგნ/.test(lower)) {
    return 'ბორტის ნაშთი მხოლოდ ამ ტელეფონზე ინახება და საერთო ბაზაში არ იწერება, ამიტომ აქედან ზუსტ რაოდენობას ვერ გეტყვი.';
  }

  const words = leftoverWords(lower);
  const catalog = Array.isArray(products) ? products : [];
  const wantsAll = /ყველა|სია|სრული/.test(lower);

  if (/კონსიგნ/.test(lower)) {
    const onlyOverdue = /ვადა/.test(lower);
    const rows = openConsignments(orders, today, onlyOverdue);
    const owed = roundMoney(rows.reduce((sum, row) => sum + row.owed, 0));
    if (!rows.length) return onlyOverdue ? 'ვადაგადაცილებული კონსიგნაცია არ არის.' : 'ღია კონსიგნაცია არ არის.';
    const title = onlyOverdue ? 'ვადაგადაცილებული კონსიგნაცია' : 'ღია კონსიგნაცია';
    return `${title}: ${rows.length}, გადასახდელი ${money(owed)}.\n${formatList(rows, (row) => `${row.name} — ${money(row.owed)}${row.due ? ` — ${row.due}` : ''}`)}`;
  }

  if (/ტოპ|ყველაზე/.test(lower)) {
    const range = rangeOrToday(lower, today, 'turnover');
    if (/პროდუქტ/.test(lower)) {
      const products = findProducts(salesIn(orders, range.from, range.to), lower, words.filter((word) => word !== 'პროდუქტი'));
      const ranked = products.slice(0, 5);
      if (!ranked.length) return `${range.label}: პროდუქტი ვერ მოიძებნა.`;
      return `${range.label}, პროდუქტები თანხით:\n${ranked.map((item) => `${item.code} ${item.name} — ${item.quantity} ც, ${money(item.total)}`).join('\n')}`;
    }
    const rows = topCustomers(orders, range.from, range.to);
    if (!rows.length) return `${range.label}: შეკვეთა არ არის.`;
    return `${range.label}, ყველაზე დიდი ჯამები:\n${rows.map((row) => `${row.name} — ${money(row.total)}, ${row.orders} შეკვეთა`).join('\n')}`;
  }

  if (wantsAll && /პროდუქტ|კოდ|კატალოგ/.test(lower) && !/გაიყიდ|გაყიდ/.test(lower)) {
    const rows = allKnownProducts(catalog, orders);
    if (!rows.length) return 'პროდუქტების კატალოგი ცარიელია.';
    return `კატალოგში ${rows.length} პროდუქტია:\n${formatList(rows, (item) => `${item.code} — ${item.name} — ${money(item.price)}`, rows.length)}`;
  }

  if (/გაიყიდ|გაყიდ/.test(lower) && /პროდუქტ|კოდ|რა|რომელ/.test(lower) && !codeNeedles(lower).length) {
    const range = parseRange(lower, today) || { from: '2000-01-01', to: '2999-12-31', label: 'მთელი პერიოდი' };
    const rows = soldProducts(orders, range.from, range.to);
    if (!rows.length) return `${range.label}: პროდუქტი არ გაყიდულა.`;
    const quantity = rows.reduce((sum, item) => sum + item.quantity, 0);
    const total = roundMoney(rows.reduce((sum, item) => sum + item.total, 0));
    return `${range.label}: გაიყიდა ${rows.length} სახეობა, ${quantity} ც, ${money(total)}.\n${formatList(rows, (item) => `${item.code} — ${item.name} — ${item.quantity} ც, ${money(item.total)}`, rows.length)}`;
  }

  if (wantsAll && /მომხმარ|მაღაზ|სახელ|კლიენტ/.test(lower)) {
    const rows = customerDirectory(orders);
    if (!rows.length) return 'მომხმარებელი ბაზაში არ არის.';
    return `ბაზაში ${rows.length} მომხმარებელია:\n${formatList(rows, (row) => {
      const phone = [...row.phones][0] || '';
      const address = [...row.addresses][0] || '';
      return `${row.name}${phone ? ` — ${phone}` : ''}${address ? ` — ${address}` : ''} — ${row.sales.length} შეკვეთა`;
    }, rows.length)}`;
  }

  const foundProducts = catalogMatches(catalog, orders, lower, words);
  const digits = phoneNeedle(text);
  const foundCustomers = customerDirectory(orders).filter((record) => customerMatches(record, words, digits));
  const productIntent = /პროდუქტ|კოდ|კატალოგ/.test(lower) || codeNeedles(lower).length > 0;
  const customerIntent = /ვინ|მომხმარ|მაღაზ|სახელ|კლიენტ|ტელეფონ|მისამართ/.test(lower) || Boolean(digits);
  const sections = [];

  if (foundProducts.length && (productIntent || !customerIntent)) {
    const range = parseRange(lower, today);
    sections.push(formatList(foundProducts, (item) => productCard(item, orders, range), foundProducts.length));
  }
  if (foundCustomers.length && (customerIntent || !productIntent || digits)) {
    sections.push(formatList(foundCustomers, (record) => customerCard(record, wantsAll), wantsAll ? foundCustomers.length : 8));
  }
  if (sections.length) return sections.join('\n\n');
  if (productIntent) return 'ასეთი კოდი ან დასახელება არც კატალოგშია და არც შეკვეთებში.';
  if (customerIntent) return 'ასეთი მომხმარებელი, ტელეფონი ან მისამართი ბაზაში ვერ ვიპოვე.';

  if (/ბოლო/.test(lower)) {
    const latest = active(orders).slice().sort((a, b) => String(b.saleDate).localeCompare(String(a.saleDate)))[0];
    if (!latest) return 'შეკვეთა ჯერ არ არის.';
    return `ბოლო შეკვეთის დღეა ${latest.saleDate}. იმ დღეს ${salesIn(orders, latest.saleDate, latest.saleDate).length} შეკვეთაა.`;
  }

  const canTurnover = /ნავაჭ|ჯამ|თანხ|შეკვეთ|დღეს|გუშინ|თვე|კვირა|იანვარ|თებერვ|მარტ|აპრილ|მაის|ივნის|ივლის|აგვისტ|სექტემბ|ოქტომბ|ნოემბ|დეკემბ|\d{1,2}[./]\d{1,2}|20\d{2}/.test(lower);
  if (!canTurnover) {
    return 'ამ კითხვაზე ზუსტ პასუხს ვერ გავცემ. შემიძლია: ნავაჭრი დღით ან პერიოდით, შეკვეთების რაოდენობა, კონსიგნაცია, მომხმარებელი, პროდუქტი და ტოპი.';
  }
  const range = rangeOrToday(lower, today, 'turnover');
  const report = turnover(orders, range.from, range.to);
  if (!report.orders && !report.receipt) return `${range.label}: შეკვეთა არ არის და გასტუმრებული კონსიგნაციაც არ ჩაჯდა.`;
  const parts = [`${range.label}: ნავაჭრი ${money(report.total)}.`, `შეკვეთა ${report.orders}.`];
  if (report.receipt) parts.push(`აქედან კონსიგნაციის გასტუმრება ${money(report.receipt)}.`);
  if (report.consignmentCount) {
    parts.push(`ღია კონსიგნაცია ${report.consignmentCount}, გადასახდელი ${money(report.owed)} — ეს ნავაჭრში არ შედის.`);
  }
  return parts.join(' ');
}

export function answerQuestion(orders, question, today, products, finance) {
  const lower = String(question || '').toLowerCase();
  const branches = askedFinanceBranches(lower);
  if (!branches.length) return answerDistribution(orders, question, today, products);
  const financeText = answerFinance(finance, lower, today, branches);
  if (!/დისტრიბუც/.test(lower)) return financeText;
  return `${financeText}\n\nდისტრიბუცია (ცალკე ბაზა):\n${answerDistribution(orders, question, today, products)}`;
}
