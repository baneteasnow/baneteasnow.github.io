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

  function wrapText(ctx, text, maxWidth) {
    const result = [];
    let line = '';
    text.split(/\s+/).forEach(word => {
      const candidate = line ? line + ' ' + word : word;
      if (line && ctx.measureText(candidate).width > maxWidth) {
        result.push(line);
        line = word;
      } else line = candidate;
    });
    if (line) result.push(line);
    return result;
  }

  // Canvas is transparent from the start: only text is painted, never the card's fill or border.
  function createTransparentPNG(card, doc = document) {
    const canvas = doc.createElement('canvas');
    const width = 1800, height = 1500;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { alpha: true });
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#242721';
    const padX = 145;
    ctx.textBaseline = 'middle';
    ctx.font = '400 39px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(card.weekLabel.toUpperCase(), padX, 190);
    ctx.textAlign = 'right';
    ctx.fillText(card.weekDates.toUpperCase(), width - padX, 190);
    let fontSize = 103, lines;
    do {
      ctx.font = '400 ' + fontSize + 'px Georgia, serif';
      lines = wrapText(ctx, card.quote, width - 2 * padX);
      if (lines.length * fontSize * 1.4 <= 755) break;
      fontSize -= 3;
    } while (fontSize >= 65);
    const lineHeight = fontSize * 1.4;
    ctx.textAlign = 'center';
    const centerY = 750;
    lines.forEach((line, i) => ctx.fillText(line, width / 2, centerY + (i - (lines.length - 1) / 2) * lineHeight));
    if (card.note) {
      ctx.font = '400 37px Georgia, serif';
      ctx.fillText(card.note, width / 2, 1280);
    }
    return canvas.toDataURL('image/png');
  }

  function exportPage(png, filename) {
    return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<title>Save your affirmation | Next52Books</title><style>*{box-sizing:border-box}body{margin:0;background:#fff;color:#242721;font:16px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}main{max-width:940px;margin:auto;padding:24px 16px 40px}header{display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin-bottom:22px}h1{font-size:18px;margin:0}a{background:#242721;color:white;padding:12px 18px;border-radius:5px;text-decoration:none;font-weight:600}.stage{border:1px solid #ddd;border-radius:4px;background-color:#fff;background-image:conic-gradient(#e5e5e5 25%,#fff 0 50%,#e5e5e5 0 75%,#fff 0);background-size:24px 24px;overflow:hidden}img{display:block;width:100%;height:auto}p{font-size:13px;color:#62655f;margin:12px 0 0}</style></head><body><main><header><h1>Transparent - Weekly Affirmation</h1>' +
      '<a href="' + png + '" download="' + filename + '">Save PNG ↓</a></header><div class="stage"><img src="' + png + '" alt="Weekly affirmation with a transparent background"></div><p>The checkerboard shows transparency. It is not part of the PNG.</p></main></body></html>';
  }

  function openExport(card) {
    const png = createTransparentPNG(card);
    const filename = 'affirmation-' + card.year + '-week-' + pad(card.week) + '.png';
    const page = new Blob([exportPage(png, filename)], {type: 'text/html;charset=utf-8'});
    const url = URL.createObjectURL(page);
    window.open(url, '_blank', 'noopener');
    // Keep the preview URL alive while the current page remains open.
    window.addEventListener('pagehide', () => URL.revokeObjectURL(url), { once: true });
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
      const trigger = root.querySelector('.n52b-a-export-trigger');
      if (trigger) {
        trigger.hidden = false;
        trigger.closest('.n52b-a-card').classList.add('can-export');
        trigger.onclick = () => openExport({
          week: info.week, year: info.year,
          weekLabel: root.querySelector('#n52b-week-label').textContent,
          weekDates: root.querySelector('#n52b-week-dates').textContent,
          quote: quote.textContent, note: note.hidden ? '' : note.textContent
        });
      }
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

  if (typeof module === 'object' && module.exports) module.exports = { getWeekInfo, formatDate, render, wrapText, createTransparentPNG, exportPage };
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
