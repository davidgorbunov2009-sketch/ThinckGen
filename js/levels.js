/* =========================================================
   js/levels.js — Логика 5 уровней
   ========================================================= */

function goToLevel2() {
  const text = document.getElementById('ideaInput').value.trim();
  if (text.length < 20) return;
  AppState.userInput = text;

  setStepState(1, 'done');
  setStepState(2, 'active');

  document.getElementById('loader2').classList.remove('hidden');
  document.getElementById('result2').classList.add('hidden');
  document.getElementById('result2').innerHTML = `
    <div class="input-user-quote">
      <strong>Ваше обращение</strong>
      <span id="quoteText2"></span>
    </div>
    <div class="result-block">
      <div class="result-block-title">🎯 Чёткое предложение</div>
      <p id="r2_proposal"></p>
    </div>
    <div class="result-block">
      <div class="result-block-title">📍 Целевая аудитория</div>
      <div id="r2_audience" class="tags"></div>
    </div>
    <div class="result-block">
      <div class="result-block-title">🏷️ Категория инициативы</div>
      <div id="r2_category" class="tags"></div>
    </div>
    <div class="result-block">
      <div class="result-block-title">📋 Обоснование</div>
      <p id="r2_reason"></p>
    </div>
    <div class="btn-row">
      <button class="btn btn-outline" onclick="restartAll()">← Изменить обращение</button>
      <button class="btn btn-primary" onclick="goToLevel3()">Разработать проект →</button>
    </div>
  `;
  showLevel(2);

  if (Auth.offlineMode) {
    const data = getOfflineData(2) || CONTENT[detectTheme(text)];
    AppState.data = data;
    setTimeout(() => renderLevel2(data), 1200);
  } else {
    fetchLevel2(text);
  }
}

async function fetchLevel2(userText) {
  const sys = `Ты — эксперт по развитию городской среды Калининграда. Отвечай ТОЛЬКО на русском языке. Отвечай СТРОГО в формате JSON без лишнего текста.`;
  const user = `Обращение жителя Калининграда:
"""
${userText}
"""
Верни ТОЛЬКО JSON:
{
  "proposal": "Чёткое предложение по улучшению городской среды (2-3 предложения)",
  "audience": ["Группа 1", "Группа 2", "Группа 3"],
  "category": ["Категория 1", "Категория 2"],
  "reason": "Обоснование важности (2-3 предложения)"
}`;

  try {
    const raw = await callHF(sys, user, 600);
    const json = extractJSON(raw);
    const d = {
      proposal: json.proposal || '',
      audience: Array.isArray(json.audience) ? json.audience : [],
      category: Array.isArray(json.category) ? json.category : [],
      reason: json.reason || ''
    };
    AppState.data = { ...(AppState.data || {}), ...d };
    renderLevel2(d);
  } catch (err) {
    console.error('L2 error:', err);
    if (err.message === 'OFFLINE_MODE') {
      const data = getOfflineData(2);
      AppState.data = { ...(AppState.data || {}), ...data };
      renderLevel2(data);
      return;
    }
    showError('loader2', 'result2', apiErrorMessage(err), 'goToLevel2_retry()');
  }
}

function goToLevel2_retry() {
  document.getElementById('loader2').classList.remove('hidden');
  document.getElementById('result2').classList.add('hidden');
  fetchLevel2(AppState.userInput);
}

function renderLevel2(d) {
  setText('quoteText2', AppState.userInput);
  setText('r2_proposal', d.proposal);
  
  const audienceEl = document.getElementById('r2_audience');
  if (audienceEl) audienceEl.innerHTML = (d.audience || []).map(a => `<span class="tag">${escapeHtml(a)}</span>`).join('');
  
  const categoryEl = document.getElementById('r2_category');
  if (categoryEl) categoryEl.innerHTML = (d.category || []).map(c => `<span class="tag tag-amber">${escapeHtml(c)}</span>`).join('');
  
  setText('r2_reason', d.reason);
  
  document.getElementById('loader2').classList.add('hidden');
  document.getElementById('result2').classList.remove('hidden');
}

/* =========================================================
   УРОВЕНЬ 3
   ========================================================= */
function goToLevel3() {
  setStepState(2, 'done');
  setStepState(3, 'active');

  document.getElementById('loader3').classList.remove('hidden');
  document.getElementById('result3').classList.add('hidden');
  document.getElementById('result3').innerHTML = `
    <div class="section-title">📄 Описание проекта</div>
    <div class="result-block"><div class="result-block-title">🔍 Суть проекта</div><p id="r3_essence"></p></div>
    <div class="result-block"><div class="result-block-title">🎯 Цель</div><p id="r3_goal"></p></div>
    <div class="result-block"><div class="result-block-title">📅 Этапы реализации</div><p id="r3_stages"></p></div>
    <div class="result-block"><div class="result-block-title">📊 Ожидаемый результат</div><p id="r3_outcome"></p></div>
    <div class="divider"></div>
    <div class="section-title">💰 Смета расходов</div>
    <div class="result-block budget-block">
      <table class="budget-table">
        <thead><tr><th>#</th><th>Статья расходов</th><th>Кол-во</th><th>Сумма (₽)</th></tr></thead>
        <tbody id="r3_budget"></tbody>
        <tfoot><tr class="budget-total"><td colspan="3">ИТОГО</td><td id="r3_total"></td></tr></tfoot>
      </table>
    </div>
    <div class="divider"></div>
    <div class="section-title">👥 Участники и роли</div>
    <div id="r3_roles" class="tags"></div>
    <div class="btn-row">
      <button class="btn btn-outline" onclick="goBack(3)">← Назад</button>
      <button class="btn btn-primary" onclick="goToLevel4()">Создать презентацию →</button>
    </div>
  `;
  showLevel(3);

  if (Auth.offlineMode) {
    const data = getOfflineData(3);
    AppState.data = { ...(AppState.data || {}), ...data };
    setTimeout(() => renderLevel3(data), 1200);
  } else {
    fetchLevel3();
  }
}

async function fetchLevel3() {
  const proposal = AppState.data?.proposal || AppState.userInput;
  const sys = `Ты — эксперт по управлению городскими проектами в России. Отвечай ТОЛЬКО на русском языке. Отвечай СТРОГО в формате JSON.`;
  const user = `Разработай проект для Калининграда:
"""
${proposal}
"""
Обращение: "${AppState.userInput}"

Верни ТОЛЬКО JSON:
{
  "essence": "Суть проекта (3-4 предложения)",
  "goal": "Цель — конкретный измеримый результат (2-3 предложения)",
  "stages": "4 этапа с примерными сроками через точку с запятой",
  "outcome": "Ожидаемый результат в цифрах (2-3 предложения)",
  "budget": [["Название статьи", "Единица", "Суммацифрамибезпробелов"]],
  "total": "Итого: '12 500 000 ₽'",
  "roles": ["Роль 1", "Роль 2", "Роль 3", "Роль 4", "Роль 5", "Роль 6"]
}
Укажи 6-8 реалистичных статей бюджета для российского рынка 2025 года.`;

  try {
    const raw = await callHF(sys, user, 1100);
    const json = extractJSON(raw);
    const d = {
      essence: json.essence || '',
      goal: json.goal || '',
      stages: json.stages || '',
      outcome: json.outcome || '',
      budget: Array.isArray(json.budget) ? json.budget : [],
      total: json.total || '—',
      roles: Array.isArray(json.roles) ? json.roles : []
    };
    AppState.data = { ...(AppState.data || {}), ...d };
    renderLevel3(d);
  } catch (err) {
    console.error('L3 error:', err);
    if (err.message === 'OFFLINE_MODE') {
      const data = getOfflineData(3);
      AppState.data = { ...(AppState.data || {}), ...data };
      renderLevel3(data);
      return;
    }
    showError('loader3', 'result3', apiErrorMessage(err), 'goToLevel3_retry()');
  }
}

function goToLevel3_retry() {
  document.getElementById('loader3').classList.remove('hidden');
  document.getElementById('result3').classList.add('hidden');
  fetchLevel3();
}

function renderLevel3(d) {
  setText('r3_essence', d.essence);
  setText('r3_goal', d.goal);
  setText('r3_stages', d.stages);
  setText('r3_outcome', d.outcome);

  const tbody = document.getElementById('r3_budget');
  if (tbody) {
    tbody.innerHTML = '';
    (d.budget || []).forEach((row, i) => {
      const amt = parseInt(String(row[2]).replace(/\s/g, ''), 10);
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${i+1}</td><td>${escapeHtml(row[0])}</td><td>${escapeHtml(row[1])}</td><td>${isNaN(amt) ? escapeHtml(row[2]) : amt.toLocaleString('ru-RU') + ' ₽'}</td>`;
      tbody.appendChild(tr);
    });
  }
  
  setText('r3_total', d.total);
  
  const rolesEl = document.getElementById('r3_roles');
  if (rolesEl) rolesEl.innerHTML = (d.roles || []).map(r => `<span class="tag tag-green">${escapeHtml(r)}</span>`).join('');

  document.getElementById('loader3').classList.add('hidden');
  document.getElementById('result3').classList.remove('hidden');
}

/* =========================================================
   УРОВЕНЬ 4
   ========================================================= */
function goToLevel4() {
  setStepState(3, 'done');
  setStepState(4, 'active');

  document.getElementById('loader4').classList.remove('hidden');
  document.getElementById('result4').classList.add('hidden');
  document.getElementById('result4').innerHTML = `
    <div class="section-title">🗂️ Презентационные слайды</div>
    <div class="slides-container" id="slidesContainer"></div>
    <div class="btn-row">
      <button class="btn btn-outline" onclick="goBack(4)">← Назад</button>
      <button class="btn btn-amber" onclick="goToLevel5()">Определить адресатов →</button>
    </div>
  `;
  showLevel(4);

  if (Auth.offlineMode) {
    const data = getOfflineData(4);
    AppState.data = { ...(AppState.data || {}), ...data };
    setTimeout(() => renderLevel4(data), 1200);
  } else {
    fetchLevel4();
  }
}

async function fetchLevel4() {
  const proposal = AppState.data?.proposal || AppState.userInput;
  const essence = AppState.data?.essence || '';

  document.getElementById('loader4').innerHTML = `
    <div class="ai-loader-orb"></div>
    <div class="ai-loader-text">Создаём слайды <span class="dot-flash"><span>.</span><span>.</span><span>.</span></span></div>
    <div class="ai-loader-sub">Формируем презентационные материалы</div>
  `;

  const sys = `Ты — специалист по презентациям и городскому планированию. Отвечай ТОЛЬКО на русском языке. Отвечай СТРОГО в формате JSON.`;
  const user = `Создай 6 слайдов для инициативы в Калининграде.
Инициатива: "${proposal}"
Описание: "${essence}"

Верни ТОЛЬКО JSON:
{
  "slides": [
    { "num": "01", "title": "...", "content": "строка1\\nстрока2", "icon": "🏙️" },
    { "num": "02", "title": "...", "content": "...", "icon": "⚠️" },
    { "num": "03", "title": "...", "content": "...", "icon": "💡" },
    { "num": "04", "title": "...", "content": "...", "icon": "💰" },
    { "num": "05", "title": "...", "content": "...", "icon": "📅" },
    { "num": "06", "title": "...", "content": "...", "icon": "🎯" }
  ]
}`;

  try {
    const raw = await callHF(sys, user, 1600);
    const json = extractJSON(raw);
    const slides = (json.slides || []).map((s, i) => ({
      theme: (i % 6) + 1,
      num: s.num || String(i+1).padStart(2,'0'),
      title: s.title || '',
      content: s.content || '',
      icon: s.icon || '📋',
      imageUrl: null,
      imageStatus: 'placeholder'
    }));
    AppState.data = { ...(AppState.data || {}), slides };

    renderLevel4({ slides });

  } catch (err) {
    console.error('L4 error:', err);
    if (err.message === 'OFFLINE_MODE') {
      const data = getOfflineData(4);
      AppState.data = { ...(AppState.data || {}), ...data };
      renderLevel4(data);
      return;
    }
    showError('loader4', 'result4', apiErrorMessage(err), 'goToLevel4_retry()');
  }
}

function goToLevel4_retry() {
  document.getElementById('loader4').classList.remove('hidden');
  document.getElementById('result4').classList.add('hidden');
  fetchLevel4();
}

function getImagePlaceholder(icon, title) {
  return `
    <div class="slide-placeholder">
      <span class="placeholder-icon">${icon}</span>
      <span class="placeholder-text">${title || 'Концепт-изображение'}</span>
    </div>
  `;
}

function renderLevel4(d) {
  const container = document.getElementById('slidesContainer');
  if (!container) return;
  
  container.innerHTML = '';
  (d.slides || []).forEach((s, idx) => {
    const themeNum = s.theme || (idx % 6) + 1;
    const div = document.createElement('div');
    div.className = `slide slide-${themeNum}`;

    // Всегда используем заглушку
    const visualContent = getImagePlaceholder(s.icon || '📋', s.title || 'Концепт-изображение');

    div.innerHTML = `
      <div class="slide-header">
        <span class="slide-icon">${escapeHtml(s.icon)}</span>
        <span class="slide-num">СЛАЙД ${escapeHtml(s.num)}</span>
      </div>
      <div class="slide-body">
        <div class="slide-title">${escapeHtml(s.title)}</div>
        <div class="slide-content">${escapeHtml(s.content || '').replace(/\\n|\n/g,'<br>')}</div>
        <div class="slide-visual" id="slideVisual-${idx}">${visualContent}</div>
      </div>
    `;
    container.appendChild(div);
  });
  AppState.generated.slides = (d.slides || []).length;
  document.getElementById('loader4').classList.add('hidden');
  document.getElementById('result4').classList.remove('hidden');
}

/* =========================================================
   УРОВЕНЬ 5
   ========================================================= */
function goToLevel5() {
  setStepState(4, 'done');
  setStepState(5, 'active');

  document.getElementById('loader5').classList.remove('hidden');
  document.getElementById('result5').classList.add('hidden');
  document.getElementById('result5').innerHTML = `
    <div class="success-banner">
      <div class="success-icon">🎉</div>
      <div>
        <div class="success-title">Комплект материалов готов!</div>
        <div class="success-text">Вы прошли все 5 уровней. Ниже — рекомендации по продвижению вашей инициативы в Калининграде.</div>
      </div>
    </div>
    <div class="section-title">🗺️ Карта локации</div>
    <div class="report-map-wrapper" id="level5-map-wrapper">
      <div id="level5-map" style="width: 100%; height: 300px;"></div>
    </div>
    <div class="divider"></div>
    <div class="section-title">📬 Рекомендуемые адресаты</div>
    <div class="contacts-grid" id="r5_contacts"></div>
    <div class="divider"></div>
    <div class="section-title">🗺️ Стратегия продвижения</div>
    <div class="result-block"><div class="result-block-title">📋 Рекомендуемые действия</div><p id="r5_strategy"></p></div>
    <div class="result-block"><div class="result-block-title">⏱️ Временной горизонт</div><p id="r5_timeline"></p></div>
    <div class="divider"></div>
    <div class="section-title">📦 Итоговый комплект</div>
    <div class="summary-grid">
      <div class="summary-item"><div class="summary-item-label">Инициатива</div><div class="summary-item-value" id="sum_title_level5"></div></div>
      <div class="summary-item"><div class="summary-item-label">Категория</div><div class="summary-item-value" id="sum_category_level5"></div></div>
      <div class="summary-item"><div class="summary-item-label">Бюджет проекта</div><div class="summary-item-value" id="sum_budget_level5"></div></div>
      <div class="summary-item"><div class="summary-item-label">Слайдов</div><div class="summary-item-value" id="sum_slides_level5"></div></div>
    </div>
    <div class="download-bar">
      <div class="download-bar-label">📄 Скачать комплект документов</div>
      <div class="download-actions">
        <button class="download-btn" onclick="downloadProject()">⬇ Скачать (.txt)</button>
        <button class="download-btn" onclick="printProject()">🖨️ Распечатать</button>
      </div>
    </div>
    <div class="btn-row">
      <button class="btn btn-primary" onclick="saveProject()"><i class="fas fa-save"></i> Сохранить проект</button>
      <button class="btn btn-outline" onclick="restartAll()">🔄 Создать новый проект</button>
    </div>
  `;
  showLevel(5);

  if (Auth.offlineMode) {
    const data = getOfflineData(5);
    AppState.data = { ...(AppState.data || {}), ...data };
    setTimeout(() => renderLevel5(AppState.data), 1200);
  } else {
    fetchLevel5();
  }
}

async function fetchLevel5() {
  const proposal = AppState.data?.proposal || AppState.userInput;
  const category = Array.isArray(AppState.data?.category) ? AppState.data.category.join(', ') : '';
  const sys = `Ты — эксперт по государственному управлению Калининградской области. Отвечай ТОЛЬКО на русском языке. Отвечай СТРОГО в формате JSON.`;
  const user = `Определи адресатов и стратегию продвижения инициативы.
Инициатива: "${proposal}"
Категория: "${category}"

Верни ТОЛЬКО JSON:
{
  "contacts": [{ "icon": "🏛️", "name": "Название", "role": "Роль в инициативе", "priority": "high" }],
  "strategy": "Шаг 1\\nШаг 2\\nШаг 3\\nШаг 4\\nШаг 5",
  "timeline": "Краткосрочно (X мес.): действия. Среднесрочно: действия. Долгосрочно: действия."
}
5-6 реальных адресатов КО. priority: "high", "med" или "low".`;

  try {
    const raw = await callHF(sys, user, 900);
    const json = extractJSON(raw);
    const d = {
      contacts: Array.isArray(json.contacts) ? json.contacts : [],
      strategy: json.strategy || '',
      timeline: json.timeline || ''
    };
    AppState.data = { ...(AppState.data || {}), ...d };
    renderLevel5(AppState.data);
  } catch (err) {
    console.error('L5 error:', err);
    if (err.message === 'OFFLINE_MODE') {
      const data = getOfflineData(5);
      AppState.data = { ...(AppState.data || {}), ...data };
      renderLevel5(data);
      return;
    }
    showError('loader5', 'result5', apiErrorMessage(err), 'goToLevel5_retry()');
  }
}

function goToLevel5_retry() {
  document.getElementById('loader5').classList.remove('hidden');
  document.getElementById('result5').classList.add('hidden');
  fetchLevel5();
}

function renderLevel5(d) {
  const cGrid = document.getElementById('r5_contacts');
  if (cGrid) {
    cGrid.innerHTML = '';

    const pLabel = { high: '🔴 Высокий приоритет', med: '🟡 Средний приоритет', low: '🟢 Информировать' };
    const pClass = { high: 'priority-high', med: 'priority-med', low: 'priority-low' };

    (d.contacts || []).forEach(c => {
      const pr = c.priority || 'med';
      const div = document.createElement('div');
      div.className = 'contact-card';
      div.innerHTML = `
        <div class="contact-icon">${escapeHtml(c.icon || '🏛️')}</div>
        <div class="contact-name">${escapeHtml(c.name)}</div>
        <div class="contact-role">${escapeHtml(c.role)}</div>
        <span class="contact-priority ${pClass[pr] || 'priority-med'}">${pLabel[pr] || pLabel.med}</span>
      `;
      cGrid.appendChild(div);
    });
  }

  const stratEl = document.getElementById('r5_strategy');
  const timeEl = document.getElementById('r5_timeline');
  if (stratEl) stratEl.innerHTML = escapeHtml(d.strategy || '').replace(/\\n|\n/g, '<br>');
  if (timeEl) timeEl.innerHTML = escapeHtml(d.timeline || '').replace(/\\n|\n/g, '<br>');

  setText('sum_title_level5', (d.proposal || AppState.userInput || '').slice(0,80) + '…');
  setText('sum_category_level5', Array.isArray(d.category) ? d.category.join(', ') : (d.category || '—'));
  setText('sum_budget_level5', d.total || '—');
  setText('sum_slides_level5', (AppState.generated.slides || 6) + ' слайдов');

  setStepState(5, 'done');
  document.getElementById('loader5').classList.add('hidden');
  document.getElementById('result5').classList.remove('hidden');

  // Инициализация карты
  initLevel5Map(54.7101, 20.5101);
}

function initLevel5Map(lat, lng) {
  const container = document.getElementById('level5-map');
  if (!container) return;

  if (typeof ymaps !== 'undefined') {
    ymaps.ready(function() {
      if (window.level5Map) { 
        window.level5Map.destroy(); 
        window.level5Map = null; 
      }

      window.level5Map = new ymaps.Map('level5-map', {
        center: [lat, lng],
        zoom: 15,
        controls: ['zoomControl', 'fullscreenControl']
      });

      const placemark = new ymaps.Placemark([lat, lng], {
        balloonContent: '<b>📍 Выбранная локация</b><br>Калининград'
      }, { draggable: true, preset: 'islands#greenDotIcon' });

      window.level5Map.geoObjects.add(placemark);
      setTimeout(() => window.level5Map.container.fitToViewport(), 300);
    });
  } else {
    container.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:100%;color:var(--text-muted);">🗺️ Карта недоступна</div>';
  }
}

function setText(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}