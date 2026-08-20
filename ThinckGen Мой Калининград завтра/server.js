const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3000;
const OPENAI_API_KEY = 'sk-9AgG3oP8RQwZoiBfimflY2G7mQfRqGcvxMKPiHCdbhU2I1Ax';
const OPENAI_MODEL = 'gpt-5.6-sol';
const OPENAI_API_URL = 'https://router.cheap/v1/chat/completions';
const FETCH_TIMEOUT = 180000;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8'
};

async function fetchWithTimeout(url, options, timeout = FETCH_TIMEOUT) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timeoutId);
  }
}

function sendJSON(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 10_000_000) {
        reject(new Error('BODY_TOO_LARGE'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(body || '{}'));
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

async function handleChat(req, res) {
  try {
    const { systemPrompt, userPrompt, maxTokens } = await readBody(req);

    if (!systemPrompt || !userPrompt) {
      return sendJSON(res, 400, { error: 'INVALID_REQUEST', message: 'systemPrompt и userPrompt обязательны' });
    }

    if (maxTokens && (typeof maxTokens !== 'number' || maxTokens < 1 || maxTokens > 4000)) {
      return sendJSON(res, 400, { error: 'INVALID_REQUEST', message: 'maxTokens должен быть числом от 1 до 4000' });
    }

    console.log('🤖 Отправка запроса к router.cheap...');

    const response = await fetchWithTimeout(OPENAI_API_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENAI_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: OPENAI_MODEL,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        max_tokens: maxTokens || 800,
        temperature: 0.5
      })
    });

    let data;
    try {
      data = await response.json();
    } catch {
      return sendJSON(res, 500, { error: 'API_ERROR', message: 'Некорректный ответ от API' });
    }

    if (!response.ok) {
      console.error('❌ API error:', JSON.stringify(data).slice(0, 300));
      return sendJSON(res, response.status, {
        error: 'API_ERROR',
        message: data?.error?.message || 'Ошибка API'
      });
    }

    const content = data?.choices?.[0]?.message?.content;
    if (!content) {
      return sendJSON(res, 500, { error: 'EMPTY_RESPONSE' });
    }

    console.log('✅ Ответ получен, длина:', content.length);
    sendJSON(res, 200, { content });

  } catch (err) {
    if (err.name === 'AbortError') {
      console.error('❌ Таймаут запроса');
      sendJSON(res, 504, { error: 'TIMEOUT', message: 'Превышено время ожидания' });
    } else if (err.message === 'BODY_TOO_LARGE') {
      sendJSON(res, 413, { error: 'BODY_TOO_LARGE', message: 'Тело запроса слишком большое' });
    } else if (err.message === 'INVALID_JSON') {
      sendJSON(res, 400, { error: 'INVALID_JSON', message: 'Некорректный JSON' });
    } else {
      console.error('❌ Server error:', err.message);
      sendJSON(res, 500, { error: 'NETWORK_ERROR', message: err.message });
    }
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = decodeURIComponent(url.pathname);

  if (pathname === '/api/chat' && req.method === 'POST') {
    return handleChat(req, res);
  }

  if (req.method !== 'GET') {
    res.writeHead(405, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end('<h1>405 — Method Not Allowed</h1>');
    return;
  }

  let filePath = pathname === '/'
    ? path.join(__dirname, 'index.html')
    : path.join(__dirname, pathname);

  const safePath = path.resolve(filePath);
  const rootPath = path.resolve(__dirname);
  
  if (!safePath.startsWith(rootPath)) {
    res.writeHead(403, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end('<h1>403 — Forbidden</h1>');
    return;
  }

  const ext = path.extname(safePath).toLowerCase();
  const mimeType = MIME_TYPES[ext] || 'application/octet-stream';

  fs.readFile(safePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<h1>404 — Файл не найден</h1>');
      return;
    }
    res.writeHead(200, { 'Content-Type': mimeType });
    res.end(data);
  });
});

server.listen(PORT, () => {
  console.log('══════════════════════════════════════════════════');
  console.log('  🏙️  Мой Калининград завтра');
  console.log(`  🌐 Сервер: http://localhost:${PORT}`);
  console.log(`  🤖 Текст: ${OPENAI_MODEL}`);
  console.log('  Нажмите Ctrl+C для остановки');
  console.log('══════════════════════════════════════════════════');
});