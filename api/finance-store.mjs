const SUPABASE_URL = process.env.SUPABASE_URL || 'https://rtseufuxngkgwmaipqui.supabase.co';
const SUPABASE_KEY =
  process.env.SUPABASE_ANON_KEY ||
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ0c2V1ZnV4bmdrZ3dtYWlwcXVpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODMwNjEwOTcsImV4cCI6MjA5ODYzNzA5N30.QNXjkO2b5YFFck72BwiJdpatmPTV8aslxMVMCovhkck';

const RETAIL = new Set(['ქუთაისი', 'ლილო', 'დიღომი']);

let cache = null;

function customerName(row) {
  return [row.companyName, row.firstName, row.lastName].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
}

export async function loadFinanceRetail() {
  if (cache && Date.now() - cache.at < 60000) return cache.data;
  const response = await fetch(`${SUPABASE_URL}/rest/v1/finance_store?id=eq.main&select=payload`, {
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      Accept: 'application/json'
    }
  });
  if (!response.ok) throw new Error(`finance store ${response.status}`);
  const rows = await response.json();
  const payload = rows?.[0]?.payload;
  if (!payload) throw new Error('finance store empty');

  const sales = [];
  const expenses = [];
  for (const row of payload.transactions || []) {
    if (!RETAIL.has(row.branch)) continue;
    const date = String(row.date || '').slice(0, 10);
    if (!date) continue;
    if (row.type === 'sale') {
      sales.push({
        date,
        branch: row.branch,
        code: String(row.productCode || '').trim(),
        name: String(row.productName || '').trim(),
        quantity: Number(row.quantity) || 0,
        amount: Number(row.amount) || 0,
        method: row.paymentMethod || '',
        status: row.paymentStatus || '',
        paid: Number(row.creditPaid) || 0,
        buyer: String(row.buyerName || '').trim()
      });
    } else if (row.type === 'expense') {
      expenses.push({
        date,
        branch: row.branch,
        category: String(row.category || '').trim() || 'სხვა',
        amount: Number(row.amount) || 0,
        method: row.expensePaymentMethod || ''
      });
    }
  }

  const customers = [];
  for (const row of payload.customers || []) {
    if (!RETAIL.has(row.branch)) continue;
    const name = customerName(row);
    if (!name) continue;
    customers.push({
      branch: row.branch,
      name,
      phone: String(row.phone || row.contactPhone || '').trim()
    });
  }

  const inventory = {};
  for (const branch of RETAIL) {
    inventory[branch] = payload.inventory?.[branch] || {};
  }

  const data = { sales, expenses, customers, inventory };
  cache = { at: Date.now(), data };
  return data;
}
