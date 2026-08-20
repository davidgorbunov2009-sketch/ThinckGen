/* =========================================================
   js/reviews.js — Отзывы пользователей
   ========================================================= */

const REVIEWS_KEY = 'thinckgen_reviews';

const DEFAULT_REVIEWS = [
  {
    id: 'rev_1',
    name: 'Анна Смирнова',
    role: 'Архитектор, Калининград',
    rating: 5,
    text: 'Отличный инструмент для быстрого прототипирования городских инициатив. За 10 минут получила готовый проект с бюджетом, сметой и презентацией. Особенно впечатлила точность подбора адресатов — все ведомства реальные!',
    date: '2025-01-15'
  },
  {
    id: 'rev_2',
    name: 'Дмитрий Козлов',
    role: 'Городской активист',
    rating: 5,
    text: 'Помогло структурировать нашу инициативу по созданию сквера на ул. Батальной. Отчёт с картой и сметой впечатлил администрацию — нас включили в программу благоустройства!',
    date: '2025-02-03'
  },
  {
    id: 'rev_3',
    name: 'Елена Морозова',
    role: 'Депутат горсовета',
    rating: 4,
    text: 'Использую для подготовки материалов к заседаниям. Нейросеть выдаёт реалистичные данные по бюджетам и срокам. Хотелось бы больше интеграций с кадастровыми сервисами.',
    date: '2025-02-20'
  },
  {
    id: 'rev_4',
    name: 'Игорь Величко',
    role: 'Студент-урбанист БФУ',
    rating: 5,
    text: 'Лучший инструмент для курсовых по урбанистике! Генерация слайдов — вообще магия. Защитил проект на отлично благодаря визуализациям.',
    date: '2025-03-10'
  },
  {
    id: 'rev_5',
    name: 'Мария Фёдорова',
    role: 'Жительница микрорайона',
    rating: 5,
    text: 'Я далека от архитектуры, но сервис помог оформить обращение по освещению парка. Через месяц поставили новые фонари! Спасибо разработчикам!',
    date: '2025-03-25'
  },
  {
    id: 'rev_6',
    name: 'Александр Петров',
    role: 'Предприниматель',
    rating: 4,
    text: 'Искал инструмент для оценки инвестиционной привлекательности территории. ThinckGen дал полную картину: кадастр, экология, смета. Теперь использую для всех проектов.',
    date: '2025-04-12'
  }
];

let selectedRating = 0;

function getReviews() {
  const stored = localStorage.getItem(REVIEWS_KEY);
  if (stored) {
    try {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch {}
  }
  return [...DEFAULT_REVIEWS];
}

function saveReviews(reviews) {
  localStorage.setItem(REVIEWS_KEY, JSON.stringify(reviews));
}

function selectStar(rating) {
  selectedRating = rating;
  const ratingInput = document.getElementById('review-rating');
  const starsLabel = document.getElementById('selected-stars-label');
  if (ratingInput) ratingInput.value = rating;
  if (starsLabel) starsLabel.textContent = rating + '/5';

  document.querySelectorAll('.star-select').forEach(star => {
    const value = parseInt(star.getAttribute('data-value'));
    star.classList.toggle('active', value <= rating);
    star.textContent = value <= rating ? '★' : '☆';
  });
}

function openReviewForm() {
  const form = document.getElementById('review-form-container');
  if (form) {
    form.style.display = 'block';
    form.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

function closeReviewForm() {
  const form = document.getElementById('review-form-container');
  if (form) form.style.display = 'none';

  const nameEl = document.getElementById('review-name');
  const roleEl = document.getElementById('review-role');
  const textEl = document.getElementById('review-text');
  const ratingEl = document.getElementById('review-rating');
  const starsLabel = document.getElementById('selected-stars-label');

  if (nameEl) nameEl.value = '';
  if (roleEl) roleEl.value = '';
  if (textEl) textEl.value = '';
  if (ratingEl) ratingEl.value = '0';
  if (starsLabel) starsLabel.textContent = '0/5';
  selectedRating = 0;

  document.querySelectorAll('.star-select').forEach(s => {
    s.classList.remove('active');
    s.textContent = '☆';
  });
}

function submitReview() {
  const nameEl = document.getElementById('review-name');
  const roleEl = document.getElementById('review-role');
  const textEl = document.getElementById('review-text');
  const ratingEl = document.getElementById('review-rating');

  const name = nameEl ? nameEl.value.trim() : '';
  const role = roleEl ? roleEl.value.trim() : '';
  const text = textEl ? textEl.value.trim() : '';
  const rating = ratingEl ? parseInt(ratingEl.value) || 0 : 0;

  if (!name || !role || !text || rating === 0) {
    showCustomAlert('Ошибка', 'Пожалуйста, заполните все поля и поставьте оценку', '❌');
    return;
  }

  const reviews = getReviews();
  reviews.unshift({
    id: 'rev_' + Date.now(),
    name,
    role,
    rating,
    text,
    date: new Date().toISOString().split('T')[0]
  });
  saveReviews(reviews);
  closeReviewForm();
  renderReviews();
  showCustomAlert('Спасибо!', 'Ваш отзыв опубликован', '✅');
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function renderReviews() {
  const container = document.getElementById('reviews-container');
  if (!container) return;

  const reviews = getReviews();

  container.innerHTML = reviews.map(review => `
    <div class="review-card">
      <div class="stars">${'★'.repeat(review.rating)}${'☆'.repeat(5 - review.rating)}</div>
      <p class="review-text">${escapeHtml(review.text)}</p>
      <div class="review-author">
        <div class="avatar">${escapeHtml(review.name.charAt(0).toUpperCase())}</div>
        <div>
          <div class="name">${escapeHtml(review.name)}</div>
          <div class="role">${escapeHtml(review.role)}</div>
        </div>
      </div>
      <div class="review-date">${new Date(review.date).toLocaleDateString('ru-RU', { year: 'numeric', month: 'long', day: 'numeric' })}</div>
    </div>
  `).join('');
}

document.addEventListener('DOMContentLoaded', renderReviews);