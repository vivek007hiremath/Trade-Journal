/* ============================================================
   CALENDAR.JS — Monthly trade calendar view
   ============================================================ */

const CalendarView = (() => {
  let currentYear  = new Date().getFullYear();
  let currentMonth = new Date().getMonth();

  function render() {
    const el = document.getElementById('view-calendar');
    if (!el) return;

    el.innerHTML = `
      <div class="page-header">
        <h1 class="page-title">Calendar</h1>
        <p class="page-subtitle">Monthly trading performance view</p>
      </div>

      <!-- Month nav -->
      <div class="cal-nav">
        <button class="icon-btn" id="calPrev" onclick="CalendarPrev()">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><polyline points="15 18 9 12 15 6"/></svg>
        </button>
        <div class="cal-month-year" id="calMonthYear"></div>
        <button class="icon-btn" id="calNext" onclick="CalendarNext()">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><polyline points="9 18 15 12 9 6"/></svg>
        </button>
      </div>

      <!-- Monthly stats -->
      <div id="calMonthStats"></div>

      <!-- Weekdays header -->
      <div class="cal-weekdays">
        ${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d => `<div class="cal-weekday">${d}</div>`).join('')}
      </div>

      <!-- Grid -->
      <div class="cal-grid" id="calGrid"></div>

      <!-- Legend -->
      <div class="cal-legend mt-3">
        <div class="cal-legend-item"><div class="cal-legend-dot" style="background:var(--green)"></div>Profit Day</div>
        <div class="cal-legend-item"><div class="cal-legend-dot" style="background:var(--red)"></div>Loss Day</div>
        <div class="cal-legend-item"><div class="cal-legend-dot" style="background:var(--yellow)"></div>Mixed</div>
      </div>

      <!-- Trade detail modal -->
      <div id="calDayDetail" style="display:none;margin-top:var(--sp-4)"></div>
    `;

    renderCalendarGrid();
  }

  function renderCalendarGrid() {
    const year = currentYear;
    const month = currentMonth;

    // Update header
    const monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];
    document.getElementById('calMonthYear').textContent = `${monthNames[month]} ${year}`;

    // Get all trades for this month
    const monthStr = `${year}-${String(month + 1).padStart(2,'0')}`;
    const allTrades = Storage.trades.getAll();
    const monthTrades = allTrades.filter(t => {
      const d = (t.entryTime || t.createdAt || '');
      return d.startsWith(monthStr);
    });

    // Monthly stats
    renderMonthStats(monthTrades);

    // Build day map
    const dayMap = {};
    monthTrades.forEach(t => {
      const day = (t.entryTime || t.createdAt || '').slice(0, 10);
      if (!dayMap[day]) dayMap[day] = [];
      dayMap[day].push(t);
    });

    // Build grid
    const grid = document.getElementById('calGrid');
    if (!grid) return;

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const today = new Date();
    const todayStr = today.toISOString().slice(0, 10);

    let html = '';

    // Empty cells before first day
    for (let i = 0; i < firstDay; i++) {
      html += '<div class="cal-day empty"></div>';
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
      const dayTrades = dayMap[dateStr] || [];
      const isToday = dateStr === todayStr;

      let dayClass = '';
      let countHtml = '';

      if (dayTrades.length > 0) {
        const pnl = dayTrades.reduce((s, t) => s + (parseFloat(t.pnl) || 0), 0);
        const wins = dayTrades.filter(t => (parseFloat(t.pnl) || 0) > 0).length;
        const losses = dayTrades.filter(t => (parseFloat(t.pnl) || 0) < 0).length;

        if (wins > 0 && losses === 0) dayClass = 'profit';
        else if (losses > 0 && wins === 0) dayClass = 'loss';
        else if (wins > 0 && losses > 0) dayClass = 'mixed';
        else if (dayTrades.length > 0) dayClass = 'profit'; // active trades

        countHtml = `<div class="cal-day-count">${dayTrades.length}T</div>`;
      }

      html += `
        <div class="cal-day ${dayClass} ${isToday?'today':''}" onclick="CalendarDayClick('${dateStr}', ${dayTrades.length > 0})">
          <div class="cal-day-num">${d}</div>
          ${countHtml}
          ${dayClass ? '<div class="cal-pnl-bar"></div>' : ''}
        </div>
      `;
    }

    grid.innerHTML = html;
  }

  function renderMonthStats(trades) {
    const el = document.getElementById('calMonthStats');
    if (!el) return;

    const completed = trades.filter(t => t.status === 'completed');
    const pnl = completed.reduce((s, t) => s + (parseFloat(t.pnl) || 0), 0);
    const wins = completed.filter(t => (parseFloat(t.pnl) || 0) > 0).length;

    el.innerHTML = `
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:var(--sp-3);margin-bottom:var(--sp-4)">
        <div class="stat-card">
          <div class="stat-value text-accent">${trades.length}</div>
          <div class="stat-label">Trades</div>
        </div>
        <div class="stat-card">
          <div class="stat-value ${pnl>=0?'text-green':'text-red'}">${pnl>=0?'+':''}${App.formatCurrency(pnl).replace('₹','').replace('$','').replace(' ','')}</div>
          <div class="stat-label">Monthly P&L</div>
        </div>
        <div class="stat-card">
          <div class="stat-value ${wins/Math.max(completed.length,1)>=0.5?'text-green':'text-red'}">${completed.length > 0 ? Math.round(wins/completed.length*100) : 0}%</div>
          <div class="stat-label">Win Rate</div>
        </div>
      </div>
    `;
  }

  window.CalendarPrev = function() {
    if (currentMonth === 0) { currentMonth = 11; currentYear--; }
    else currentMonth--;
    renderCalendarGrid();
    document.getElementById('calDayDetail').style.display = 'none';
  };

  window.CalendarNext = function() {
    if (currentMonth === 11) { currentMonth = 0; currentYear++; }
    else currentMonth++;
    renderCalendarGrid();
    document.getElementById('calDayDetail').style.display = 'none';
  };

  window.CalendarDayClick = function(dateStr, hasTrades) {
    const detail = document.getElementById('calDayDetail');
    if (!detail) return;

    if (!hasTrades) {
      detail.style.display = 'none';
      return;
    }

    const trades = Storage.trades.getForDate(dateStr);
    const pnl = trades.reduce((s, t) => s + (parseFloat(t.pnl) || 0), 0);

    const dateLabel = new Date(dateStr).toLocaleDateString('en-IN', { weekday: 'long', month: 'long', day: 'numeric' });

    detail.style.display = 'block';
    detail.innerHTML = `
      <div class="card">
        <div class="card-header">
          <span class="section-title" style="margin:0">${dateLabel}</span>
          <span class="${App.pnlClass(pnl)} mono" style="font-weight:700">${pnl>=0?'+':''}${App.formatCurrency(pnl)}</span>
        </div>
        <div class="card-body" style="padding:var(--sp-3)">
          ${trades.map(t => `
            <div class="trade-card-item" onclick="App.navigateTo('trade-detail',{id:'${App.esc(t.id)}'})" style="margin-bottom:var(--sp-2)">
              <div class="trade-icon-wrap ${t.direction}">${t.direction==='long'?'↑':'↓'}</div>
              <div class="trade-info">
                <div class="trade-symbol">${App.esc(t.instrument||'—')}</div>
                <div class="trade-meta-row">
                  <span class="trade-meta-item">${App.formatTime(t.entryTime)}</span>
                  <span class="trade-meta-item">·</span>
                  <span class="trade-meta-item">${t.setupType||'—'}</span>
                </div>
              </div>
              <div class="trade-pnl ${App.pnlClass(t.pnl)}">${t.pnl!=null?App.pnlSign(t.pnl)+App.formatCurrency(t.pnl):'—'}</div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
    detail.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return { render };
})();
