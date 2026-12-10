import { answerQuestion, needsFinanceStore } from './ask-engine.mjs';
import { loadFinanceRetail } from './finance-store.mjs';
import { loadCatalogProducts } from './products.mjs';
import { loadOrders } from './orders.mjs';

function tbilisiDay() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tbilisi' }).format(new Date());
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ ok: false, error: 'Method Not Allowed' });
    return;
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch (error) {
      body = {};
    }
  }
  const question = String(body?.question || '').trim().slice(0, 400);
  if (!question) {
    res.status(400).json({ ok: false, error: 'კითხვა ცარიელია' });
    return;
  }

  try {
    const stored = await loadOrders();
    let products = [];
    try {
      products = await loadCatalogProducts();
    } catch (error) {
      console.error('catalog read failed', error);
    }
    let finance = null;
    if (needsFinanceStore(question)) {
      try {
        finance = await loadFinanceRetail();
      } catch (error) {
        console.error('finance read failed', error);
      }
    }
    const answer = answerQuestion(stored.orders, question, tbilisiDay(), products, finance);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ ok: true, answer });
  } catch (error) {
    console.error('ask failed', error);
    res.status(500).json({ ok: false, error: 'მონაცემები ვერ წავიკითხე' });
  }
}
