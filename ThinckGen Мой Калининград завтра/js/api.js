/* =========================================================
   js/api.js — Работа с сервером, поиск изображений, оффлайн
   ========================================================= */

const Auth = { offlineMode: false };

const OPENVERSE_API_URL = 'https://api.openverse.org/v1/images/';
const WIKIMEDIA_API_URL = 'https://commons.wikimedia.org/w/api.php';

// Кэш для изображений
const imageCache = new Map();

function useDemoMode() {
  Auth.offlineMode = true;
  document.getElementById('apiModal').classList.add('hidden');
  document.getElementById('apiStatusBadge').classList.remove('hidden');
  document.getElementById('demoBadge').classList.add('hidden');
}

function changeApiKey() {
  document.getElementById('apiModal').classList.remove('hidden');
}

function showOfflineBadge() {
  const demoBadge = document.getElementById('demoBadge');
  if (demoBadge) {
    demoBadge.textContent = '📴 Оффлайн-режим';
    demoBadge.classList.remove('hidden');
  }
  const apiBadge = document.getElementById('apiStatusBadge');
  if (apiBadge) apiBadge.classList.add('hidden');
}

/* ============================================================
   ВЫЗОВ НЕЙРОСЕТИ
   ============================================================ */
async function callHF(systemPrompt, userPrompt, maxTokens) {
  if (Auth.offlineMode) throw new Error('OFFLINE_MODE');

  console.log('🔄 Отправка запроса к серверу...');

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    const resp = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ systemPrompt, userPrompt, maxTokens }),
      signal: controller.signal
    });

    clearTimeout(timeoutId);
    console.log('📡 Ответ сервера:', resp.status);

    const data = await resp.json();

    if (!resp.ok) {
      const errors = { 
        AUTH_ERROR: 'AUTH_ERROR', 
        RATE_LIMIT: 'RATE_LIMIT', 
        TIMEOUT: 'TIMEOUT', 
        EMPTY_RESPONSE: 'EMPTY_RESPONSE' 
      };
      if (errors[data.error]) throw new Error(errors[data.error]);
      if (data.error === 'NETWORK_ERROR') throw new Error('NETWORK_ERROR: ' + data.message);
      throw new Error(data.message || 'Ошибка API');
    }

    console.log('✅ Получен ответ');
    return data.content;

  } catch (err) {
    if (err.name === 'AbortError' || err.name === 'TypeError' || err.message.includes('fetch')) {
      console.warn('⚠️ Сеть недоступна, включаем оффлайн-режим');
      Auth.offlineMode = true;
      showOfflineBadge();
      throw new Error('OFFLINE_MODE');
    }
    throw err;
  }
}

/* ============================================================
   ПОИСК ИЗОБРАЖЕНИЙ (быстрая загрузка с кэшированием)
   ============================================================ */
async function callImageAPI(prompt) {
  if (Auth.offlineMode) throw new Error('OFFLINE_MODE');

  console.log('🔍 Поиск изображения:', prompt.slice(0, 80) + '...');

  // Проверяем кэш
  if (imageCache.has(prompt)) {
    console.log('✅ Изображение из кэша');
    return imageCache.get(prompt);
  }

  const searchQueries = buildSearchQueries(prompt);

  // 1. Openverse (быстрый таймаут 3 сек)
  for (const query of searchQueries.slice(0, 2)) {
    const url = await searchOpenverse(query);
    if (url && await isImageValid(url, 3000)) {
      console.log('✅ Найдено (Openverse)');
      imageCache.set(prompt, url);
      return url;
    }
  }

  // 2. Wikimedia (быстрый таймаут 3 сек)
  for (const query of searchQueries.slice(0, 2)) {
    const url = await searchWikimedia(query);
    if (url && await isImageValid(url, 3000)) {
      console.log('✅ Найдено (Wikimedia)');
      imageCache.set(prompt, url);
      return url;
    }
  }

  // 3. Picsum — всегда работает, быстрая загрузка
  const picsumUrl = `https://picsum.photos/seed/${Date.now()}_${Math.floor(Math.random() * 10000)}/640/480`;
  if (await isImageValid(picsumUrl, 3000)) {
    console.log('✅ Picsum (640x480)');
    imageCache.set(prompt, picsumUrl);
    return picsumUrl;
  }

  throw new Error('NO_IMAGES_FOUND');
}

function buildSearchQueries(prompt) {
  const words = extractSearchQuery(prompt).split(' ');
  const queries = [];

  for (let i = 0; i < words.length; i++) {
    queries.push(words.slice(0, words.length - i).join(' '));
  }

  return [...new Set(queries.filter(q => q.length > 0))];
}

async function searchOpenverse(query) {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);

    const resp = await fetch(
      `${OPENVERSE_API_URL}?q=${encodeURIComponent(query)}&page_size=3&license_type=all&size=medium`,
      { headers: { 'Accept': 'application/json' }, signal: controller.signal }
    );
    clearTimeout(timeoutId);

    if (!resp.ok) return null;
    const data = await resp.json();

    if (data.results?.length > 0) {
      const shuffled = data.results.sort(() => Math.random() - 0.5);
      for (const result of shuffled.slice(0, 3)) {
        const url = result.thumbnail || result.url;
        if (url?.startsWith('http')) return url;
      }
    }
    return null;
  } catch {
    return null;
  }
}

async function searchWikimedia(query) {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);

    const url = `${WIKIMEDIA_API_URL}?action=query&format=json&generator=search&gsrsearch=${encodeURIComponent(query)}&gsrnamespace=6&gsrlimit=3&prop=imageinfo&iiprop=url&iiurlwidth=640&origin=*`;

    const resp = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);

    if (!resp.ok) return null;
    const data = await resp.json();

    if (data.query?.pages) {
      const pages = Object.values(data.query.pages).filter(p => {
        const title = (p.title || '').toLowerCase();
        return !title.endsWith('.svg') && !title.endsWith('.pdf') && !title.endsWith('.gif');
      });
      const shuffled = pages.sort(() => Math.random() - 0.5);
      for (const page of shuffled.slice(0, 3)) {
        const url = page.imageinfo?.[0]?.thumburl || page.imageinfo?.[0]?.url;
        if (url?.startsWith('http')) return url;
      }
    }
    return null;
  } catch {
    return null;
  }
}

function isImageValid(url, timeoutMs = 3000) {
  return new Promise((resolve) => {
    const img = new Image();
    const timeout = setTimeout(() => {
      img.src = '';
      resolve(false);
    }, timeoutMs);

    img.onload = () => {
      clearTimeout(timeout);
      resolve(img.naturalWidth >= 100 && img.naturalHeight >= 100);
    };
    img.onerror = () => {
      clearTimeout(timeout);
      resolve(false);
    };
    img.src = url;
  });
}

function extractSearchQuery(prompt) {
  const stopWords = [
    'a', 'an', 'the', 'with', 'and', 'or', 'in', 'on', 'at', 'of', 'for',
    'to', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has',
    'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should', 'may',
    'might', 'shall', 'can', 'must', 'this', 'that', 'these', 'those',
    'from', 'as', 'by', 'via', 'using', 'show', 'showing', 'image', 'photo',
    'picture', 'concept', 'art', 'render', 'rendering', 'visualization',
    'kaliningrad', 'city', 'urban', 'project', 'initiative'
  ];

  return prompt
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .split(/\s+/)
    .filter(word => word.length > 2 && !stopWords.includes(word))
    .slice(0, 6)
    .join(' ');
}

/* ============================================================
   ПАРСЕР JSON
   ============================================================ */
function extractJSON(text) {
  if (!text || typeof text !== 'string') {
    throw new Error('No JSON found');
  }

  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced) {
    try { return JSON.parse(fenced[1].trim()); } catch {}
  }

  const fb = text.indexOf('{'), fbk = text.indexOf('[');
  let start = -1;
  if (fb !== -1 && (fbk === -1 || fb < fbk)) start = fb;
  else if (fbk !== -1) start = fbk;
  if (start === -1) throw new Error('No JSON found');

  let depth = 0;
  const open = text[start], close = open === '{' ? '}' : ']';
  for (let i = start; i < text.length; i++) {
    if (text[i] === open) depth++;
    if (text[i] === close) depth--;
    if (depth === 0) {
      try { return JSON.parse(text.slice(start, i + 1)); } catch { break; }
    }
  }
  throw new Error('JSON parse failed');
}

/* ============================================================
   ОШИБКИ
   ============================================================ */
function apiErrorMessage(err) {
  const msg = err.message || String(err);
  const messages = {
    'OFFLINE_MODE': 'Нет подключения к интернету. Работаем в оффлайн-режиме с шаблонами.',
    'AUTH_ERROR': 'Неверный API-ключ на сервере.',
    'RATE_LIMIT': 'Превышен лимит или закончился баланс.',
    'TIMEOUT': 'Превышено время ожидания.',
    'EMPTY_RESPONSE': 'Модель вернула пустой ответ.'
  };
  if (messages[msg]) return messages[msg];
  if (msg.includes('NETWORK_ERROR')) return 'Сетевая ошибка. Проверьте, запущен ли сервер.';
  if (msg.includes('NO_IMAGES_FOUND')) return 'Не удалось найти подходящее изображение.';
  return 'Ошибка API: ' + msg;
}

function showError(loaderId, resultId, errMsg, retryFn) {
  const loaderEl = document.getElementById(loaderId);
  const resultEl = document.getElementById(resultId);

  if (loaderEl) loaderEl.classList.add('hidden');
  if (!resultEl) return;

  resultEl.innerHTML = `
    <div class="error-card">
      <div class="error-card-title">⚠️ Не удалось получить ответ</div>
      <div class="error-card-text">${errMsg}</div>
      <div class="error-card-actions">
        <button class="btn btn-primary" onclick="${retryFn}">🔄 Повторить</button>
        <button class="btn btn-outline" onclick="useFallback()">📋 Использовать шаблон</button>
      </div>
    </div>
  `;
  resultEl.classList.remove('hidden');
}

/* ============================================================
   FALLBACK
   ============================================================ */
function useFallback() {
  const theme = detectTheme(AppState.userInput);
  const data = CONTENT[theme];
  if (!data) return;

  AppState.data = data;
  const lvl = AppState.currentLevel;
  const resEl = document.getElementById('result' + lvl);
  const loaderEl = document.getElementById('loader' + lvl);

  if (resEl) {
    resEl.innerHTML = '';
    resEl.classList.add('hidden');
  }
  if (loaderEl) loaderEl.classList.remove('hidden');

  setTimeout(() => {
    if (lvl === 2) renderLevel2(data);
    else if (lvl === 3) renderLevel3(data);
    else if (lvl === 4) renderLevel4(data);
    else if (lvl === 5) renderLevel5(AppState.data || data);
  }, 600);
}

function getOfflineData(level) {
  const theme = detectTheme(AppState.userInput);
  const template = CONTENT[theme];
  if (!template) return null;

  switch(level) {
    case 2:
      return {
        proposal: template.proposal,
        audience: template.audience,
        category: template.category,
        reason: template.reason
      };
    case 3:
      return {
        essence: template.essence,
        goal: template.goal,
        stages: template.stages,
        outcome: template.outcome,
        budget: template.budget,
        total: template.total,
        roles: template.roles
      };
    case 4:
      return {
        slides: (template.slides || []).map(s => ({
          ...s,
          imageUrl: null,
          imageStatus: 'offline',
          imagePrompt: ''
        }))
      };
    case 5:
      return {
        contacts: template.contacts,
        strategy: template.strategy,
        timeline: template.timeline
      };
    default:
      return null;
  }
}