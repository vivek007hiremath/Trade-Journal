/* ============================================================
   CHECKLIST.JS — 22-item trade setup checklist
   ============================================================ */

const Checklist = (() => {
  const ITEMS = [
    'Fibonacci',
    'Breakout',
    'Reversal',
    'Elliott Wave',
    'Fair Value Gap',
    'Candlestick Patterns',
    'Heiken Ashi',
    'Moon Phases',
    'Renko',
    'Harmonic Patterns',
    'Support & Resistance',
    'Dynamic S&R',
    'Trendline',
    'Gann Angles/Numbers',
    'Momentum Indicators',
    'Oscillators',
    'Divergence',
    'Volume Indicators',
    'Supply & Demand',
    'Market Structure',
    'Break of Structure',
    'Change of Character',
  ];

  function renderHTML(trade) {
    const checklist = trade.checklist || {};
    const checkedCount = Object.values(checklist).filter(Boolean).length;
    const pct = Math.round((checkedCount / ITEMS.length) * 100);
    const isAPlus = pct >= 80;

    return `
      <div class="card mb-4">
        <div class="card-header">
          <div>
            <span class="section-title" style="margin:0">Setup Checklist</span>
            <div style="font-size:0.72rem;color:var(--text-muted);margin-top:2px">Select all applicable confirmations</div>
          </div>
          <div style="text-align:right">
            <div style="font-size:1.1rem;font-weight:800;font-family:var(--font-mono);color:${isAPlus?'var(--green)':pct>=50?'var(--yellow)':'var(--text-muted)'}">${pct}%</div>
            ${isAPlus ? '<div class="aplus-marker" style="display:inline-flex;margin-top:4px">⚡ A+</div>' : ''}
          </div>
        </div>
        <div class="card-body">
          <!-- Progress -->
          <div class="mb-4">
            <div class="flex items-center justify-between mb-2">
              <span style="font-size:0.78rem;color:var(--text-muted)">${checkedCount} of ${ITEMS.length} confirmations</span>
              ${isAPlus ? '<span style="font-size:0.78rem;color:var(--green);font-weight:600">Premium setup ⚡</span>' : ''}
            </div>
            <div class="progress-bar-wrap">
              <div class="progress-bar ${isAPlus?'high':pct>=50?'medium':'low'}" id="checklistProgress" style="width:${pct}%"></div>
            </div>
          </div>
          <!-- Grid -->
          <div class="checklist-grid" id="checklistGrid">
            ${ITEMS.map((item, idx) => renderItem(item, idx, checklist)).join('')}
          </div>
        </div>
      </div>
    `;
  }

  function renderItem(item, idx, checklist) {
    const checked = !!checklist[item];
    return `
      <div class="checklist-item ${checked ? 'checked' : ''}" id="ci-${idx}" data-item="${App.esc(item)}" onclick="ChecklistToggle('${App.esc(item)}')">
        <div class="ci-check">
          <svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" width="11" height="11"><polyline points="20 6 9 17 4 12"/></svg>
        </div>
        <div class="ci-label">${App.esc(item)}</div>
      </div>
    `;
  }

  function bindEvents(trade, saveCb) {
    // Events are bound via inline onclick handlers
    window._checklistTrade = trade;
    window._checklistSave = saveCb;
  }

  function updateProgress(trade) {
    const checklist = trade.checklist || {};
    const count = Object.values(checklist).filter(Boolean).length;
    const pct = Math.round((count / ITEMS.length) * 100);
    trade.checklistPct = pct;

    const bar = document.getElementById('checklistProgress');
    if (bar) {
      bar.style.width = pct + '%';
      bar.className = `progress-bar ${pct>=80?'high':pct>=50?'medium':'low'}`;
    }
    return pct;
  }

  window.ChecklistToggle = function(item) {
    const trade = window._checklistTrade;
    if (!trade) return;
    if (!trade.checklist) trade.checklist = {};
    trade.checklist[item] = !trade.checklist[item];

    // Update UI
    const el = document.querySelector(`[data-item="${item}"]`);
    if (el) el.classList.toggle('checked', trade.checklist[item]);

    const pct = updateProgress(trade);

    // A+ indicator
    const aplusEl = document.querySelector('.aplus-marker');
    if (pct >= 80 && !aplusEl) {
      const header = document.querySelector('#checklistGrid')?.closest('.card')?.querySelector('.card-header > div:last-child');
      if (header) header.innerHTML += '<div class="aplus-marker" style="display:inline-flex;margin-top:4px">⚡ A+</div>';
    }

    if (window._checklistSave) window._checklistSave();
  };

  return { renderHTML, bindEvents, ITEMS };
})();
