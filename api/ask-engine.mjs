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
  'ნავაჭრი ნავაჭრია ნავაჭრი იყო ჯამი ჯამურად თანხა თანხაა რამდენი რამდენ რა როდის ვინ რომელ რომელიც დღეს გუშინ გუშინწინ თვე თვეში კვირა კვირაში შეკვეთა შეკვეთები შეკვეთაა კონსიგნაცია კონსიგნაციაზე პროდუქტი პროდუქტზე მაღაზია მომხმარებელი სახელი გასტუმრება გასტუმრებული ვადა ვადაგადაცილებული ღია სულ მთლიანად ყველა ყველაზე ტოპ ბოლო დან მდე ამ გასულ არის იყო მაქვს მქონდა აქვს აქვთ ლარი ლარიაში ცალი ც ჩაჯდა ჩანს მითხარი მიპასუხე'.split(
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

function formatList(rows, line) {
  const shown = rows.slice(0, 8).map(line);
  const extra = rows.length > 8 ? `\nდა კიდევ ${rows.length - 8}.` : '';
  return shown.join('\n') + extra;
}

export function answerQuestion(orders, question, today) {
  const text = String(question || '').trim();
  const lower = text.toLowerCase();
  if (!text) return 'დაწერე კითხვა. მაგალითად: დღეს რამდენი ნავაჭრია?';

  if (/ბორტ|ნაშთ/.test(lower) && !/კონსიგნ/.test(lower)) {
    return 'ბორტის ნაშთი მხოლოდ ამ ტელეფონზე ინახება და საერთო ბაზაში არ იწერება, ამიტომ აქედან ზუსტ რაოდენობას ვერ გეტყვი.';
  }

  const words = leftoverWords(lower);
  const productAsked = /პროდუქტ|კოდ/.test(lower) || /\d+\s*\//.test(lower);
  const customerAsked = /ვინ|მომხმარ|მაღაზ|სახელ/.test(lower) || (!productAsked && words.length > 0 && !/ნავაჭ|ჯამ|თანხ|შეკვეთ|კონსიგნ|ტოპ|ყველაზე|ბოლო/.test(lower));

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

  if (productAsked) {
    const range = parseRange(lower, today);
    const source = range ? salesIn(orders, range.from, range.to) : active(orders);
    const products = findProducts(source, lower, words);
    if (!products.length) return 'ასეთი პროდუქტი შეკვეთებში ვერ ვიპოვე.';
    const label = range ? range.label : 'მთელი პერიოდი';
    return `${label}:\n${formatList(products, (item) => `${item.code} ${item.name} — ${item.quantity} ც, ${money(item.total)}`)}`;
  }

  if (words.length) {
    const names = findCustomers(orders, words);
    if (names.length) {
      const range = parseRange(lower, today);
      const span = range || { from: '2000-01-01', to: '2999-12-31', label: 'მთელი პერიოდი' };
      const rows = names.map((name) => customerSummary(orders, name, span.from, span.to)).filter((row) => row.orders);
      if (rows.length) {
        return `${span.label}:\n${formatList(rows, (row) => `${row.name} — ${row.orders} შეკვეთა, ${money(row.total)}${row.owed ? `, კონსიგნაციაზე დარჩა ${money(row.owed)}` : ''}`)}`;
      }
    } else if (/ვინ|მომხმარ|მაღაზ|სახელ/.test(lower)) {
      return `„${words.join(' ')}“ შეკვეთებში ვერ ვიპოვე.`;
    }
  }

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
