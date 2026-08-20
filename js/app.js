/* =========================================================
   js/app.js — Глобальное состояние, навигация, пользователи
   ========================================================= */

const AppState = {
  userInput: '',
  currentLevel: 1,
  maxLevel: 1,
  generated: {},
  data: null,
  currentUser: null,
  projects: []
};

const STORAGE_KEY = 'thinckgen_users';
const SESSION_KEY = 'thinckgen_session';

let reportMap;
let reportPlacemark;

function setStepState(n, s) {
  const el = document.getElementById('step-' + n);
  if (!el) return;
  el.className = 'step-item ' + s;
  const circle = el.querySelector('.step-circle');
  if (circle) circle.textContent = s === 'done' ? '✓' : String(n);
}

function showLevel(n) {
  ['level1','level2','level3','level4','level5'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  });
  const card = document.getElementById('level' + n);
  if (card) {
    card.classList.remove('hidden');
    card.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  AppState.currentLevel = n;
  AppState.maxLevel = Math.max(AppState.maxLevel, n);
  updateStepBar();
}

function updateStepBar() {
  const current = AppState.currentLevel;
  const max = AppState.maxLevel;
  for (let i = 1; i <= 5; i++) {
    if (i < current) {
      setStepState(i, 'done');
    } else if (i === current) {
      setStepState(i, 'active');
    } else if (i <= max) {
      setStepState(i, 'done');
    } else {
      setStepState(i, '');
    }
  }
}

function goToStep(n) {
  if (n === 1) {
    showLevel(1);
    return;
  }
  if (n === 2 && (AppState.data?.proposal || AppState.userInput)) {
    showLevel(2);
    if (AppState.data?.proposal) renderLevel2(AppState.data);
    return;
  }
  if (n === 3 && AppState.data?.essence) {
    showLevel(3);
    renderLevel3(AppState.data);
    return;
  }
  if (n === 4 && AppState.data?.slides) {
    showLevel(4);
    renderLevel4(AppState.data);
    return;
  }
  if (n === 5 && AppState.data?.contacts) {
    showLevel(5);
    renderLevel5(AppState.data);
    initReportMap(54.7101, 20.5101);
    return;
  }
}

function goBack(fromLevel) {
  goToStep(fromLevel - 1);
}

function showPage(page) {
  // Скрываем все страницы
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  
  // Скрываем все карточки уровней
  const levelCards = ['level1', 'level2', 'level3', 'level4', 'level5'];
  levelCards.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  });
  
  const target = document.getElementById('page-' + page);
  const aboutSection = document.getElementById('about-section');
  
  if (page === 'main') {
    // Показываем первый уровень
    const level1 = document.getElementById('level1');
    if (level1) level1.classList.remove('hidden');
    if (aboutSection) aboutSection.style.display = 'block';
    
    if (target) target.classList.remove('active');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (reportMap) {
      setTimeout(() => reportMap.container.fitToViewport(), 300);
    }
  } else if (page === 'profile') {
    if (aboutSection) aboutSection.style.display = 'none';
    if (target) target.classList.add('active');
    updateUI();
    setTimeout(() => {
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  } else if (page === 'reviews') {
    if (aboutSection) aboutSection.style.display = 'none';
    if (target) target.classList.add('active');
    renderReviews();
    setTimeout(() => {
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  }
}

function scrollToAbout() {
  // Показываем about-section
  const aboutSection = document.getElementById('about-section');
  if (aboutSection) aboutSection.style.display = 'block';
  
  // Скрываем все страницы
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  
  // Скрываем все карточки уровней
  const levelCards = ['level1', 'level2', 'level3', 'level4', 'level5'];
  levelCards.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  });
  
  // Прокручиваем к about-section
  setTimeout(() => {
    if (aboutSection) aboutSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 100);
}

function restartAll() {
  AppState.userInput = '';
  AppState.currentLevel = 1;
  AppState.maxLevel = 1;
  AppState.generated = {};
  AppState.data = null;

  const ideaInput = document.getElementById('ideaInput');
  if (ideaInput) ideaInput.value = '';
  const charCount = document.getElementById('charCount');
  if (charCount) charCount.textContent = '0';
  const btn1 = document.getElementById('btn1');
  if (btn1) btn1.disabled = true;

  for (let i = 1; i <= 5; i++) setStepState(i, i === 1 ? 'active' : '');

  ['2','3','4','5'].forEach(n => {
    const loader = document.getElementById('loader' + n);
    const result = document.getElementById('result' + n);
    if (loader) loader.classList.remove('hidden');
    if (result) result.classList.add('hidden');
  });

  showLevel(1);
}

function setExample(i) {
  const ta = document.getElementById('ideaInput');
  if (!ta || !EXAMPLES[i]) return;
  ta.value = EXAMPLES[i];
  ta.dispatchEvent(new Event('input'));
  ta.focus();
}

document.addEventListener('DOMContentLoaded', () => {
  const ta = document.getElementById('ideaInput');
  if (ta) {
    ta.addEventListener('input', () => {
      const charCount = document.getElementById('charCount');
      const btn1 = document.getElementById('btn1');
      if (charCount) charCount.textContent = ta.value.length;
      if (btn1) btn1.disabled = ta.value.trim().length < 20;
    });
  }

  for (let i = 1; i <= 5; i++) {
    const stepEl = document.getElementById('step-' + i);
    if (stepEl) {
      stepEl.style.cursor = 'pointer';
      stepEl.addEventListener('click', () => goToStep(i));
    }
  }

  loadUserProjects();
  updateUI();
});

function downloadProject() {
  const d = AppState.data;
  if (!d) return;
  const arr = v => Array.isArray(v) ? v : [];
  const str = v => v || '—';

  const lines = [
    '╔══════════════════════════════════════════════════════════════╗',
    '║          МОЙ КАЛИНИНГРАД ЗАВТРА — КОМПЛЕКТ МАТЕРИАЛОВ        ║',
    '╚══════════════════════════════════════════════════════════════╝',
    '',
    '═══ УРОВЕНЬ 1: ОБРАЩЕНИЕ ═══',
    AppState.userInput, '',
    '═══ УРОВЕНЬ 2: ФОРМУЛИРОВКА ═══',
    'Предложение: ' + str(d.proposal),
    'Аудитория: ' + arr(d.audience).join(', '),
    'Категория: ' + arr(d.category).join(', '),
    'Обоснование: ' + str(d.reason), '',
    '═══ УРОВЕНЬ 3: ПРОЕКТИРОВАНИЕ ═══',
    'СУТЬ:', str(d.essence), '',
    'ЦЕЛЬ:', str(d.goal), '',
    'ЭТАПЫ:', str(d.stages), '',
    'РЕЗУЛЬТАТ:', str(d.outcome), '',
    'СМЕТА:',
    ...arr(d.budget).map((r, i) => {
      const amt = parseInt(String(r[2]).replace(/\s/g, ''), 10);
      return `  ${i+1}. ${r[0]} — ${isNaN(amt) ? r[2] : amt.toLocaleString('ru-RU')} ₽`;
    }),
    `  ИТОГО: ${str(d.total)}`, '',
    'УЧАСТНИКИ:', arr(d.roles).join(', '), '',
    '═══ УРОВЕНЬ 4: СЛАЙДЫ ═══',
    ...arr(d.slides).map(s => `  Слайд ${s.num}: ${s.title}\n  ${s.content}`), '',
    '═══ УРОВЕНЬ 5: КОММУНИКАЦИЯ ═══',
    'АДРЕСАТЫ:',
    ...arr(d.contacts).map(c => `  • ${c.name} — ${c.role}`), '',
    'СТРАТЕГИЯ:', str(d.strategy), '',
    'ГОРИЗОНТ:', str(d.timeline), '',
    '──────────────────────────────────────────────────────────────',
    'Сгенерировано сервисом «Мой Калининград завтра»',
    new Date().toLocaleDateString('ru-RU', { year:'numeric', month:'long', day:'numeric' })
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'Мой_Калининград_завтра_проект.txt';
  a.click();
  URL.revokeObjectURL(a.href);
}

function printProject() { window.print(); }

/* ============================================================
   ПОЛЬЗОВАТЕЛИ
   ============================================================ */
function getUsers() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; } catch { return {}; }
}

function saveUsers(users) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(users));
}

function getSession() {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY)); } catch { return null; }
}

function saveSession(email) {
  localStorage.setItem(SESSION_KEY, JSON.stringify({ email, timestamp: Date.now() }));
  AppState.currentUser = email;
  updateUI();
}

function clearSession() {
  localStorage.removeItem(SESSION_KEY);
  AppState.currentUser = null;
  updateUI();
}

function getCurrentUser() {
  if (AppState.currentUser) return AppState.currentUser;
  const session = getSession();
  if (session?.email) {
    AppState.currentUser = session.email;
    return AppState.currentUser;
  }
  return null;
}

function loadUserProjects() {
  const email = getCurrentUser();
  if (!email) return;
  const user = getUsers()[email];
  if (user) AppState.projects = user.projects || [];
}

function registerUser() {
  const name = document.getElementById('register-name')?.value.trim() || '';
  const email = document.getElementById('register-email')?.value.trim() || '';
  const password = document.getElementById('register-password')?.value.trim() || '';

  if (!name || !email || !password) {
    showCustomAlert('Ошибка', 'Пожалуйста, заполните все поля', '❌');
    return;
  }

  if (!email.includes('@') || !email.includes('.')) {
    showCustomAlert('Ошибка', 'Введите корректный email', '❌');
    return;
  }

  if (password.length < 6) {
    showCustomAlert('Ошибка', 'Пароль должен быть не менее 6 символов', '❌');
    return;
  }

  const users = getUsers();
  if (users[email]) {
    showCustomAlert('Ошибка', 'Пользователь с таким email уже существует', '❌');
    return;
  }

  users[email] = { name, password, projects: [], created: new Date().toISOString() };
  saveUsers(users);
  showCustomAlert('Успешно!', 'Регистрация прошла успешно! Войдите в аккаунт.', '✅');
  closeAuth();
  openLogin();
}

function loginUser() {
  const email = document.getElementById('login-email')?.value.trim() || '';
  const password = document.getElementById('login-password')?.value.trim() || '';

  if (!email || !password) {
    showCustomAlert('Ошибка', 'Пожалуйста, заполните все поля', '❌');
    return;
  }

  const user = getUsers()[email];

  if (!user || user.password !== password) {
    showCustomAlert('Ошибка', 'Неверный email или пароль', '❌');
    return;
  }

  saveSession(email);
  closeAuth();
  showCustomAlert('Добро пожаловать!', 'Вы успешно вошли в аккаунт, ' + user.name + '!', '👋');
  showPage('main');
}

function logoutUser() {
  showCustomAlert('Выход', 'Вы уверены, что хотите выйти?', '❓').then(() => {
    clearSession();
    showCustomAlert('До свидания!', 'Вы вышли из аккаунта', '👋');
    showPage('main');
  });
}

function openLogin() {
  const loginModal = document.getElementById('login-modal');
  const registerModal = document.getElementById('register-modal');
  if (loginModal) loginModal.classList.add('active');
  if (registerModal) registerModal.classList.remove('active');
}

function openRegister() {
  const loginModal = document.getElementById('login-modal');
  const registerModal = document.getElementById('register-modal');
  if (registerModal) registerModal.classList.add('active');
  if (loginModal) loginModal.classList.remove('active');
}

function closeAuth() {
  const loginModal = document.getElementById('login-modal');
  const registerModal = document.getElementById('register-modal');
  if (loginModal) loginModal.classList.remove('active');
  if (registerModal) registerModal.classList.remove('active');
}

function switchAuth(mode) {
  mode === 'login' ? openLogin() : openRegister();
}

function setText(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

function updateUI() {
  const email = getCurrentUser();
  const user = email ? getUsers()[email] : null;
  const authBtn = document.getElementById('auth-btn');
  const profileText = document.getElementById('nav-profile-text');
  const logoutBtn = document.getElementById('logout-btn');

  if (user) {
    if (authBtn) {
      authBtn.innerHTML = '<i class="fas fa-user"></i> ' + user.name;
      authBtn.onclick = () => showPage('profile');
    }
    if (profileText) profileText.textContent = user.name;
    if (logoutBtn) logoutBtn.style.display = 'inline-flex';

    setText('profile-avatar', user.name.charAt(0).toUpperCase());
    setText('profile-name', user.name);
    setText('profile-email', user.email);
    setText('projects-count', String(user.projects?.length || 0));
    setText('saved-count', String(user.projects?.length || 0));

    renderProjects();
  } else {
    if (authBtn) {
      authBtn.innerHTML = '<i class="fas fa-sign-in-alt"></i> Войти';
      authBtn.onclick = openLogin;
    }
    if (profileText) profileText.textContent = 'Кабинет';
    if (logoutBtn) logoutBtn.style.display = 'none';

    setText('profile-avatar', '👤');
    setText('profile-name', 'Гость');
    setText('profile-email', 'Вы не авторизованы');
    setText('projects-count', '0');
    setText('saved-count', '0');

    const content = document.getElementById('profile-content');
    if (content) {
      content.innerHTML = `
        <div class="empty-state">
          <i class="fas fa-user"></i>
          <h3>Войдите в аккаунт</h3>
          <p>Чтобы сохранять и управлять проектами, войдите или зарегистрируйтесь</p>
          <div class="empty-actions">
            <button class="btn btn-primary" onclick="openLogin()"><i class="fas fa-sign-in-alt"></i> Войти</button>
            <button class="btn btn-outline" onclick="openRegister()"><i class="fas fa-user-plus"></i> Регистрация</button>
          </div>
        </div>
      `;
    }
  }
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function renderProjects() {
  const email = getCurrentUser();
  const user = email ? getUsers()[email] : null;
  const container = document.getElementById('profile-content');
  if (!container) return;

  if (!user || !user.projects?.length) {
    container.innerHTML = `
      <div class="empty-state">
        <i class="fas fa-folder-open"></i>
        <h3>Нет сохранённых проектов</h3>
        <p>Создайте проект на главной странице и сохраните его</p>
        <div class="empty-actions">
          <button class="btn btn-primary" onclick="showPage('main')"><i class="fas fa-plus"></i> Создать проект</button>
        </div>
      </div>
    `;
    return;
  }

  let html = `
    <div class="projects-header">
      <h3>Ваши проекты (${user.projects.length})</h3>
      <button class="btn btn-primary btn-sm" onclick="showPage('main')"><i class="fas fa-plus"></i> Новый проект</button>
    </div>
    <div class="projects-grid">
  `;

  user.projects.forEach(p => {
    html += `
      <div class="project-card">
        <div class="project-title">${escapeHtml(p.title)}</div>
        <div class="project-date">📅 ${new Date(p.savedAt).toLocaleDateString('ru-RU')}</div>
        <div class="project-desc">${escapeHtml(p.description.substring(0, 120))}${p.description.length > 120 ? '...' : ''}</div>
        <div class="project-tags">
          <span>📍 ${escapeHtml(p.coords)}</span>
          <span>💰 ${escapeHtml(p.budget || 'Не указан')}</span>
        </div>
        <div class="project-actions">
          <button class="btn btn-primary btn-sm" onclick="loadProject('${p.id}')"><i class="fas fa-eye"></i> Открыть</button>
          <button class="btn btn-danger btn-sm" onclick="deleteProject('${p.id}')"><i class="fas fa-trash"></i></button>
        </div>
      </div>
    `;
  });

  html += '</div>';
  container.innerHTML = html;
}

function saveProject() {
  const email = getCurrentUser();
  if (!email) {
    showCustomAlert('Внимание', 'Пожалуйста, войдите в аккаунт, чтобы сохранить проект', '⚠️');
    openLogin();
    return;
  }

  if (!AppState.data) {
    showCustomAlert('Внимание', 'Сначала создайте проект', '⚠️');
    return;
  }

  const users = getUsers();
  const user = users[email];
  if (!user) {
    showCustomAlert('Ошибка', 'Пользователь не найден', '❌');
    return;
  }

  const project = {
    id: 'proj_' + Date.now(),
    title: AppState.data.proposal || 'Проект',
    description: AppState.userInput,
    coords: '54.7101, 20.5101',
    budget: AppState.data.total || '12 000 000 ₽',
    savedAt: new Date().toISOString(),
    data: AppState.data,
    thinking: AppState.data.essence || ''
  };

  if (!user.projects) user.projects = [];
  user.projects.push(project);
  saveUsers(users);
  AppState.projects = user.projects;
  showCustomAlert('Сохранено!', 'Проект "' + project.title + '" сохранён!', '✅');
  updateUI();
}

function deleteProject(projectId) {
  const email = getCurrentUser();
  if (!email) return;

  showCustomAlert('Удаление', 'Вы уверены, что хотите удалить этот проект?', '🗑️').then(() => {
    const users = getUsers();
    const user = users[email];
    if (!user) return;

    user.projects = (user.projects || []).filter(p => p.id !== projectId);
    saveUsers(users);
    AppState.projects = user.projects;
    updateUI();
    showCustomAlert('Удалено', 'Проект успешно удалён', '✅');
  });
}

function loadProject(projectId) {
  const email = getCurrentUser();
  if (!email) return;

  const user = getUsers()[email];
  if (!user) return;

  const project = (user.projects || []).find(p => p.id === projectId);
  if (!project) return;

  AppState.data = project.data;
  AppState.userInput = project.description;

  const input = document.getElementById('ideaInput');
  if (input) input.value = project.description;

  const reportBlock = document.getElementById('report-block');
  if (reportBlock) {
    reportBlock.classList.add('active');
    reportBlock.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  showPage('main');
  initReportMap(54.7101, 20.5101);
}

/* ============================================================
   КАРТА
   ============================================================ */
function initReportMap(lat, lng) {
  const container = document.getElementById('report-map');
  if (!container) return;

  if (typeof ymaps !== 'undefined') {
    ymaps.ready(function() {
      if (reportMap) { 
        reportMap.destroy(); 
        reportMap = null; 
      }

      reportMap = new ymaps.Map('report-map', {
        center: [lat, lng],
        zoom: 15,
        controls: ['zoomControl', 'fullscreenControl']
      });

      reportPlacemark = new ymaps.Placemark([lat, lng], {
        balloonContent: '<b>📍 Выбранная локация</b><br>Калининград'
      }, { draggable: true, preset: 'islands#greenDotIcon' });

      reportMap.geoObjects.add(reportPlacemark);
      setTimeout(() => reportMap.container.fitToViewport(), 300);
    });
  } else {
    container.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:100%;color:var(--text-muted);">🗺️ Карта недоступна</div>';
  }
}

/* ============================================================
   КАСТОМНЫЙ АЛЕРТ
   ============================================================ */
function showCustomAlert(title, message, icon = 'ℹ️') {
  return new Promise((resolve) => {
    const overlay = document.getElementById('customAlert');
    const titleEl = document.getElementById('alertTitle');
    const msgEl = document.getElementById('alertMessage');
    const iconEl = overlay?.querySelector('.alert-icon');

    if (!overlay || !titleEl || !msgEl) {
      resolve();
      return;
    }

    if (iconEl) iconEl.textContent = icon;
    titleEl.textContent = title;
    msgEl.textContent = message;
    overlay.classList.add('active');
    window._alertResolve = resolve;
  });
}

function closeCustomAlert() {
  const overlay = document.getElementById('customAlert');
  if (overlay) overlay.classList.remove('active');
  if (window._alertResolve) {
    window._alertResolve();
    window._alertResolve = null;
  }
}

function startAiAnalysis() {
  const text = document.getElementById('ideaInput')?.value?.trim();
  if (!text || text.length < 20) {
    showCustomAlert('Внимание', 'Опишите вашу идею подробнее (минимум 20 символов)', '✍️');
    document.getElementById('ideaInput')?.focus();
    return;
  }
  goToLevel2();
}