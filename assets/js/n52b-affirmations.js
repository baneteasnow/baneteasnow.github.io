(function () {
  'use strict';
  const DAY = 86400000;
  const pad = number => String(number).padStart(2, '0');

  // Treat the visitor's local calendar date as a UTC date for DST-safe math.
  function getWeekInfo(date = new Date()) {
    const today = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const monday = new Date(today);
    monday.setUTCDate(today.getUTCDate() - ((today.getUTCDay() + 6) % 7));
    const sunday = new Date(monday.getTime() + 6 * DAY);
    const thursday = new Date(monday.getTime() + 3 * DAY);
    const year = thursday.getUTCFullYear();
    const january4 = new Date(Date.UTC(year, 0, 4));
    const firstMonday = new Date(january4);
    firstMonday.setUTCDate(january4.getUTCDate() - ((january4.getUTCDay() + 6) % 7));
    const week = 1 + Math.round((monday - firstMonday) / (7 * DAY));
    return { year, week, affirmationWeek: Math.min(week, 52), monday, sunday };
  }

  function formatDate(date, includeYear) {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'UTC', day: 'numeric', month: 'short', ...(includeYear ? { year: 'numeric' } : {})
    }).format(date);
  }

  function render(root, date = new Date()) {
    const info = getWeekInfo(date);
    if (root.dataset.affirmationPage === 'weekly') {
      const dataElement = root.querySelector('#n52b-affirmation-data');
      const quote = root.querySelector('#n52b-affirmation-text');
      if (!dataElement || !quote) return;
      let entries;
      try { entries = JSON.parse(dataElement.textContent); }
      catch (_) { quote.textContent = 'The affirmation collection is currently unavailable.'; return; }
      const entry = Array.isArray(entries) && entries.find(item => Number(item.week) === info.affirmationWeek);
      if (!entry) { quote.textContent = 'The affirmation collection is currently unavailable.'; return; }
      root.querySelector('#n52b-week-label').textContent = 'Week ' + pad(info.week) + ' / ' + info.year;
      const spanningYears = info.monday.getUTCFullYear() !== info.sunday.getUTCFullYear();
      root.querySelector('#n52b-week-dates').textContent = formatDate(info.monday, spanningYears) + ' – ' + formatDate(info.sunday, true);
      quote.textContent = '“' + entry.text + '”';
      const note = root.querySelector('#n52b-week-note');
      note.hidden = info.week !== 53;
      note.textContent = info.week === 53 ? 'Week 53 revisits affirmation 52.' : '';
    } else if (root.dataset.affirmationPage === 'archive') {
      root.querySelectorAll('[data-affirmation-week]').forEach(item => {
        const current = Number(item.dataset.affirmationWeek) === info.affirmationWeek;
        item.classList.toggle('is-current', current);
        if (current) item.setAttribute('aria-current', 'true');
        else item.removeAttribute('aria-current');
        const label = item.querySelector('.n52b-a-current-label');
        label.hidden = !current;
        label.textContent = current && info.week === 53 ? 'This week: revisiting affirmation 52' : "This week's affirmation";
      });
    }
  }

  if (typeof module === 'object' && module.exports) module.exports = { getWeekInfo, formatDate, render };
  if (typeof document !== 'undefined') {
    const roots = document.querySelectorAll('[data-affirmation-page]');
    if (!roots.length) return;
    let previous = '';
    function refresh() {
      const date = new Date();
      const info = getWeekInfo(date);
      const key = info.year + '-' + info.week;
      if (key === previous) return;
      previous = key;
      roots.forEach(root => render(root, date));
    }
    refresh();
    window.setInterval(refresh, 60000);
    document.addEventListener('visibilitychange', refresh);
  }
})();
