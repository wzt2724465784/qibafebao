/**
 * 七八分饱 — Vercel Serverless API (单条订单)
 * PUT    /api/orders/[id] → 更新订单状态
 * DELETE /api/orders/[id] → 删除订单
 */
import { kv } from '@vercel/kv';

const ORDERS_KEY = 'fitmeal_orders';

async function hasKV() {
    try {
        await kv.ping();
        return true;
    } catch (_) {
        return false;
    }
}

export default async function handler(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        return res.status(204).end();
    }

    const { id } = req.query;
    if (!id) {
        return res.status(400).json({ error: '缺少订单ID' });
    }

    const kvAvailable = await hasKV();
    if (!kvAvailable) {
        return res.status(200).json({ success: true, note: 'KV 未配置' });
    }

    // PUT — update order status
    if (req.method === 'PUT') {
        try {
            const orders = (await kv.get(ORDERS_KEY)) || [];
            const idx = orders.findIndex(o => o.id === id);
            if (idx === -1) {
                return res.status(404).json({ error: '订单不存在' });
            }
            const { status, note } = req.body;
            if (status) orders[idx].status = status;
            if (note !== undefined) orders[idx].note = note;
            orders[idx].updatedAt = new Date().toISOString();
            await kv.set(ORDERS_KEY, orders);
            return res.status(200).json({ success: true, order: orders[idx] });
        } catch (err) {
            return res.status(500).json({ error: '更新订单失败' });
        }
    }

    // DELETE — delete order
    if (req.method === 'DELETE') {
        try {
            const orders = (await kv.get(ORDERS_KEY)) || [];
            const filtered = orders.filter(o => o.id !== id);
            if (filtered.length === orders.length) {
                return res.status(404).json({ error: '订单不存在' });
            }
            await kv.set(ORDERS_KEY, filtered);
            return res.status(200).json({ success: true });
        } catch (err) {
            return res.status(500).json({ error: '删除订单失败' });
        }
    }

    return res.status(405).json({ error: 'Method not allowed' });
}
