/**
 * 七八分饱 — Vercel Serverless API
 * GET  /api/orders → 获取全部订单
 * POST /api/orders → 创建新订单
 */
import { kv } from '@vercel/kv';

const ORDERS_KEY = 'fitmeal_orders';

// 检查 KV 是否可用
async function hasKV() {
    try {
        await kv.ping();
        return true;
    } catch (_) {
        return false;
    }
}

export default async function handler(req, res) {
    // CORS
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        return res.status(204).end();
    }

    const kvAvailable = await hasKV();

    // GET — list all orders
    if (req.method === 'GET') {
        if (!kvAvailable) {
            return res.status(200).json([]);
        }
        try {
            const orders = (await kv.get(ORDERS_KEY)) || [];
            return res.status(200).json(orders);
        } catch (err) {
            return res.status(500).json({ error: '读取订单失败' });
        }
    }

    // POST — create order
    if (req.method === 'POST') {
        if (!kvAvailable) {
            return res.status(200).json({
                success: true,
                order: {
                    id: 'ORD' + Date.now().toString(36).toUpperCase(),
                    createdAt: new Date().toISOString(),
                    customer: req.body?.customer || {},
                    items: req.body?.items || [],
                    total: req.body?.total || 0,
                    note: req.body?.note || '',
                    status: 'pending',
                },
                note: 'KV 未配置，订单仅保存在本地',
            });
        }
        try {
            const body = req.body;
            const order = {
                id: 'ORD' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 6).toUpperCase(),
                createdAt: new Date().toISOString(),
                customer: body.customer || {},
                items: body.items || [],
                total: body.total || 0,
                note: body.note || '',
                status: 'pending',
            };

            const orders = (await kv.get(ORDERS_KEY)) || [];
            orders.unshift(order);
            await kv.set(ORDERS_KEY, orders);

            return res.status(201).json({ success: true, order });
        } catch (err) {
            return res.status(500).json({ error: '创建订单失败' });
        }
    }

    return res.status(405).json({ error: 'Method not allowed' });
}
