/**
 * 七八分饱 — 校园健身餐订单服务器
 * 启动: node server.js
 * 端口: 3000 (可通过 PORT 环境变量修改)
 */
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const ORDERS_FILE = path.join(__dirname, 'orders.json');
const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.ico': 'image/x-icon',
    '.xml': 'application/xml; charset=utf-8',
    '.txt': 'text/plain; charset=utf-8',
};

// ---------- ensure orders file ----------
function loadOrders() {
    try {
        if (fs.existsSync(ORDERS_FILE)) {
            const raw = fs.readFileSync(ORDERS_FILE, 'utf-8');
            return JSON.parse(raw);
        }
    } catch (_) { /* corrupt file → start fresh */ }
    return [];
}
function saveOrders(orders) {
    fs.writeFileSync(ORDERS_FILE, JSON.stringify(orders, null, 2), 'utf-8');
}

// ---------- CORS helper ----------
function setCORS(res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

// ---------- parse JSON body ----------
function parseBody(req) {
    return new Promise((resolve, reject) => {
        let body = '';
        req.on('data', chunk => { body += chunk; });
        req.on('end', () => {
            try { resolve(body ? JSON.parse(body) : {}); }
            catch (e) { reject(e); }
        });
        req.on('error', reject);
    });
}

// ---------- serve static files ----------
function serveStatic(res, filePath) {
    const ext = path.extname(filePath).toLowerCase();
    const mime = MIME[ext] || 'application/octet-stream';
    try {
        const content = fs.readFileSync(filePath);
        res.writeHead(200, { 'Content-Type': mime });
        res.end(content);
    } catch (_) {
        res.writeHead(404);
        res.end('Not Found');
    }
}

// ---------- router ----------
const server = http.createServer(async (req, res) => {
    setCORS(res);

    // CORS preflight
    if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
    }

    const url = new URL(req.url, `http://localhost:${PORT}`);
    const pathname = url.pathname;

    // ---- API routes ----
    if (pathname === '/api/orders' && req.method === 'GET') {
        const orders = loadOrders();
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(orders));
        return;
    }

    if (pathname === '/api/orders' && req.method === 'POST') {
        try {
            const body = await parseBody(req);
            const orders = loadOrders();
            const order = {
                id: 'ORD' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 6).toUpperCase(),
                createdAt: new Date().toISOString(),
                customer: body.customer || {},
                items: body.items || [],
                total: body.total || 0,
                note: body.note || '',
                status: 'pending',
            };
            orders.unshift(order);
            saveOrders(orders);
            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: true, order }));
        } catch (e) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: false, error: e.message }));
        }
        return;
    }

    if (pathname.startsWith('/api/orders/') && req.method === 'PUT') {
        const orderId = pathname.split('/')[3];
        try {
            const body = await parseBody(req);
            const orders = loadOrders();
            const idx = orders.findIndex(o => o.id === orderId);
            if (idx === -1) {
                res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ success: false, error: '订单不存在' }));
                return;
            }
            if (body.status) orders[idx].status = body.status;
            if (body.note !== undefined) orders[idx].note = body.note;
            orders[idx].updatedAt = new Date().toISOString();
            saveOrders(orders);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: true, order: orders[idx] }));
        } catch (e) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: false, error: e.message }));
        }
        return;
    }

    if (pathname.startsWith('/api/orders/') && req.method === 'DELETE') {
        const orderId = pathname.split('/')[3];
        const orders = loadOrders();
        const filtered = orders.filter(o => o.id !== orderId);
        if (filtered.length === orders.length) {
            res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: false, error: '订单不存在' }));
            return;
        }
        saveOrders(filtered);
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ success: true }));
        return;
    }

    // ---- SEO files ----
    if (pathname === '/robots.txt') {
        serveStatic(res, path.join(__dirname, 'robots.txt'));
        return;
    }
    if (pathname === '/sitemap.xml') {
        serveStatic(res, path.join(__dirname, 'sitemap.xml'));
        return;
    }

    // ---- Static file serving ----
    let filePath;
    if (pathname === '/' || pathname === '') {
        filePath = path.join(__dirname, 'index.html');
    } else if (pathname === '/admin' || pathname === '/admin.html') {
        filePath = path.join(__dirname, 'admin.html');
    } else {
        // Security: only allow files in the same directory
        const safe = path.normalize(pathname).replace(/^(\.\.[\/\\])+/, '');
        filePath = path.join(__dirname, safe);
    }
    serveStatic(res, filePath);
});

server.listen(PORT, () => {
    console.log(`🍗 七八分饱 服务器已启动 → http://localhost:${PORT}`);
    console.log(`📋 商家后台 → http://localhost:${PORT}/admin`);
    console.log(`💾 订单数据 → ${ORDERS_FILE}`);
});
