/* ============================================================
   DASHBOARD.JS — Dashboard view renderer
   ============================================================ */

const Dashboard = (() => {

  function render() {
    const el = document.getElementById('view-dashboard');
    if (!el) return;

    const stats = Storage.trades.getStats();
    const recent = Storage.trades.getAll().slice(0, 5);
    const s = Storage.settings.get();
    const name = s.traderName || 'Trader';
    const todayTrades = Storage.trades.getForDate(Storage.todayStr());
    const todayPnl = todayTrades.reduce((sum, t) => sum + (parseFloat(t.pnl) || 0), 0);
    const todayScan = Storage.scans.getTodayScan();
    const opportunities = todayScan ? Object.values(todayScan.categories).filter(c => c.opportunity).length : 0;

    el.innerHTML = `
      <!-- Hero -->
      <div class="dashboard-hero">
        <div class="hero-greeting">Good ${getGreeting()}, ${App.esc(name)} 👋</div>
        <div class="hero-day">${new Date().toLocaleDateString('en-IN', { weekday: 'long', month: 'long', day: 'numeric' })}</div>
        <div class="hero-pnl">
          <div class="hero-pnl-value ${todayPnl >= 0 ? 'text-green' : 'text-red'}">${todayPnl >= 0 ? '+' : ''}${App.formatCurrency(todayPnl)}</div>
          <div class="hero-pnl-label">Today's P&L</div>
        </div>
      </div>

      <!-- Quick Stats -->
      <div class="stats-grid mb-4">
        ${statCard('Total Trades', stats.total, '', 'text-accent')}
        ${statCard('Win Rate', stats.winRate + '%', stats.total > 0 ? `${stats.wins}W / ${stats.losses}L` : '', stats.winRate >= 50 ? 'text-green' : 'text-red')}
        ${statCard('Total P&L', App.formatCurrency(stats.totalPnl), '', App.pnlClass(stats.totalPnl))}
        ${statCard('Avg R', stats.avgR ? (stats.avgR > 0 ? '+' : '') + stats.avgR + 'R' : '—', 'Per trade', stats.avgR > 0 ? 'text-green' : stats.avgR < 0 ? 'text-red' : 'text-muted')}
      </div>

      <!-- Today Summary -->
      <div class="card mb-4">
        <div class="card-header">
          <span class="section-title" style="margin:0">Today's Session</span>
          ${opportunities > 0 ? `<span class="badge badge-blue">${opportunities} opp</span>` : '<span class="badge badge-muted">No scan</span>'}
        </div>
        <div class="card-body">
          <div class="flex gap-3" style="flex-wrap:wrap">
            ${todaySessionRow(todayTrades)}
          </div>
          ${todayScan ? renderScanSummary(todayScan) : `
            <div style="margin-top:var(--sp-3);padding:var(--sp-3);background:var(--bg-elevated);border-radius:var(--radius-sm);display:flex;justify-content:space-between;align-items:center">
              <span style="font-size:0.85rem;color:var(--text-muted)">No market scan today</span>
              <button class="btn btn-outline btn-sm" onclick="App.navigateTo('scan')">Scan Now</button>
            </div>
          `}
        </div>
      </div>

      <!-- Quick Actions -->
      <p class="label mb-3">Quick Actions</p>
      <div class="quick-actions mb-5">
        <button class="quick-action-btn" onclick="App.navigateTo('trade-new')">
          <div class="quick-action-icon" style="background:var(--accent-muted)">
            <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="2" width="18" height="18"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          </div>
          <div class="quick-action-label">New Trade</div>
          <div class="quick-action-sub">Log a trade entry</div>
        </button>
        <button class="quick-action-btn" onclick="App.navigateTo('scan')">
          <div class="quick-action-icon" style="background:rgba(167,139,250,0.12)">
            <svg viewBox="0 0 24 24" fill="none" stroke="var(--purple)" stroke-width="2" width="18" height="18"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          </div>
          <div class="quick-action-label">Market Scan</div>
          <div class="quick-action-sub">Today's setup scan</div>
        </button>
        <button class="quick-action-btn" onclick="App.navigateTo('calendar')">
          <div class="quick-action-icon" style="background:var(--green-muted)">
            <svg viewBox="0 0 24 24" fill="none" stroke="var(--green)" stroke-width="2" width="18" height="18"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
          </div>
          <div class="quick-action-label">Calendar</div>
          <div class="quick-action-sub">Monthly P&L view</div>
        </button>
        <button class="quick-action-btn" onclick="App.navigateTo('missed')">
          <div class="quick-action-icon" style="background:var(--orange-muted)">
            <svg viewBox="0 0 24 24" fill="none" stroke="var(--orange)" stroke-width="2" width="18" height="18"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          </div>
          <div class="quick-action-label">Missed Trades</div>
          <div class="quick-action-sub">Log what you skipped</div>
        </button>
      </div>

      <!-- Recent Trades -->
      <div class="flex items-center justify-between mb-3">
        <p class="section-title" style="margin:0">Recent Trades</p>
        <button class="btn btn-ghost btn-sm" onclick="App.navigateTo('trades')">View All</button>
      </div>
      <div class="recent-trades-list">
        ${recent.length === 0 ? emptyState() : recent.map(renderTradeRow).join('')}
      </div>
    `;
  }

  function statCard(label, value, sub, colorClass) {
    return `
      <div class="stat-card">
        <div class="stat-value ${colorClass}">${App.esc(String(value))}</div>
        <div class="stat-label">${App.esc(label)}</div>
        ${sub ? `<div class="stat-change text-muted">${App.esc(sub)}</div>` : ''}
      </div>
    `;
  }

  function todaySessionRow(trades) {
    if (trades.length === 0) {
      return `<span style="color:var(--text-muted);font-size:0.85rem">No trades today</span>`;
    }
    const pnl = trades.reduce((s, t) => s + (parseFloat(t.pnl) || 0), 0);
    const wins = trades.filter(t => (parseFloat(t.pnl) || 0) > 0).length;
    return `
      <div style="font-size:0.82rem;color:var(--text-secondary)">${trades.length} trade${trades.length>1?'s':''}</div>
      <div style="font-size:0.82rem;color:var(--green)">${wins} win${wins!==1?'s':''}</div>
      <div style="font-size:0.82rem;font-weight:700;color:${pnl>=0?'var(--green)':'var(--red)'}">${pnl>=0?'+':''}${App.formatCurrency(pnl)}</div>
    `;
  }

  function renderScanSummary(scan) {
    const cats = scan.categories;
    const opps = Object.entries(cats).filter(([,v]) => v.opportunity);
    if (opps.length === 0) return '';
    return `
      <div style="margin-top:var(--sp-3);display:flex;flex-wrap:wrap;gap:6px">
        ${opps.map(([k, v]) => `
          <div style="display:flex;align-items:center;gap:5px;padding:4px 10px;border-radius:20px;background:var(--accent-muted);font-size:0.72rem;font-weight:600;color:var(--accent)">
            <span>${App.getCategoryIcon(k)}</span>
            <span>${k.charAt(0).toUpperCase()+k.slice(1)}</span>
            <span style="color:${v.bias==='bullish'?'var(--green)':v.bias==='bearish'?'var(--red)':'var(--text-muted)'}">${v.bias.charAt(0).toUpperCase()+v.bias.slice(1)}</span>
          </div>
        `).join('')}
      </div>
    `;
  }

  function renderTradeRow(t) {
    const pnlNum = parseFloat(t.pnl) || 0;
    return `
      <div class="trade-card-item" onclick="App.navigateTo('trade-detail', {id:'${App.esc(t.id)}'})" role="button" tabindex="0">
        <div class="trade-icon-wrap ${t.direction}">
          ${t.direction === 'long' ? '↑' : '↓'}
        </div>
        <div class="trade-info">
          <div class="trade-symbol">${App.esc(t.instrument || '—')}</div>
          <div class="trade-meta-row">
            <span class="trade-meta-item">${App.getCategoryIcon(t.instrumentType)} ${(t.instrumentType||'').toUpperCase()}</span>
            <span class="trade-meta-item">·</span>
            <span class="trade-meta-item">${App.formatDate(t.entryTime || t.createdAt)}</span>
            ${t.status === 'active' ? '<span class="badge badge-yellow" style="font-size:0.62rem;padding:1px 6px">ACTIVE</span>' : ''}
          </div>
        </div>
        <div>
          <div class="trade-pnl ${App.pnlClass(pnlNum)}">${pnlNum!==0?App.pnlSign(pnlNum)+App.formatCurrency(pnlNum):'—'}</div>
          ${t.rMultiple != null ? `<div class="r-badge ${t.rMultiple>0?'pos':t.rMultiple<0?'neg':'zero'}" style="display:block;text-align:right;margin-top:3px">${t.rMultiple>0?'+':''}${t.rMultiple}R</div>` : ''}
        </div>
      </div>
    `;
  }

  function emptyState() {
    return `
      <div class="empty-state">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="48" height="48"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
        <h3>No trades yet</h3>
        <p>Start your journey by logging your first trade</p>
        <button class="btn btn-primary btn-sm" onclick="App.navigateTo('trade-new')">Log First Trade</button>
      </div>
    `;
  }

  function getGreeting() {
    const h = new Date().getHours();
    if (h < 12) return 'morning';
    if (h < 17) return 'afternoon';
    return 'evening';
  }

  return { render };
})();

/* ============================================================
   TRADES LIST — view-trades
   ============================================================ */

const TradesList = (() => {
  let activeFilter = 'all';

  function render() {
    const el = document.getElementById('view-trades');
    if (!el) return;

    const all = Storage.trades.getAll();
    const filtered = getFiltered(all);

    el.innerHTML = `
      <div class="page-header">
        <h1 class="page-title">Trade Journal</h1>
        <p class="page-subtitle">${all.length} total trades logged</p>
      </div>

      <!-- Filters -->
      <div class="trades-filters" id="tradesFilters">
        ${['all','active','completed','long','short','crypto','forex','commodities','stocks','futures'].map(f => `
          <div class="filter-chip ${activeFilter===f?'active':''}" data-filter="${f}" onclick="TradesListAction('${f}')">
            ${f.charAt(0).toUpperCase()+f.slice(1)}
          </div>
        `).join('')}
      </div>

      <!-- List -->
      <div id="tradesListBody">
        ${filtered.length === 0 ? emptyState() : filtered.map(tradeRow).join('')}
      </div>
    `;
  }

  function getFiltered(all) {
    switch (activeFilter) {
      case 'active':    return all.filter(t => t.status === 'active');
      case 'completed': return all.filter(t => t.status === 'completed');
      case 'long':      return all.filter(t => t.direction === 'long');
      case 'short':     return all.filter(t => t.direction === 'short');
      case 'crypto': case 'forex': case 'commodities': case 'stocks': case 'futures':
        return all.filter(t => t.instrumentType === activeFilter);
      default: return all;
    }
  }

  function tradeRow(t) {
    const pnlNum = parseFloat(t.pnl) || 0;
    const rrStr = t.rr ? `RR: ${t.rr}` : '';
    return `
      <div class="trade-card-item" onclick="App.navigateTo('trade-detail', {id:'${App.esc(t.id)}'})" style="margin-bottom:var(--sp-3)">
        <div class="trade-icon-wrap ${t.direction}">${t.direction === 'long' ? '↑' : '↓'}</div>
        <div class="trade-info">
          <div style="display:flex;align-items:center;gap:var(--sp-2)">
            <div class="trade-symbol">${App.esc(t.instrument || '—')}</div>
            ${t.status === 'active' ? '<span class="badge badge-yellow" style="font-size:0.6rem;padding:2px 6px">ACTIVE</span>' : ''}
            ${t.checklistPct >= 80 ? '<span class="aplus-marker">A+</span>' : ''}
          </div>
          <div class="trade-meta-row">
            <span class="trade-meta-item">${App.getCategoryIcon(t.instrumentType)} ${(t.instrumentType||'').toUpperCase()}</span>
            <span class="trade-meta-item">·</span>
            <span class="trade-meta-item">${App.formatDateTime(t.entryTime || t.createdAt)}</span>
            ${rrStr ? `<span class="trade-meta-item">· ${rrStr}</span>` : ''}
          </div>
          ${t.negativeTags && t.negativeTags.length > 0 ? `<div style="margin-top:4px;display:flex;gap:4px;flex-wrap:wrap">${t.negativeTags.slice(0,3).map(tag=>`<span style="font-size:0.65rem;padding:2px 7px;border-radius:10px;background:var(--orange-muted);color:var(--orange)">${App.esc(tag)}</span>`).join('')}</div>` : ''}
        </div>
        <div style="text-align:right;flex-shrink:0">
          <div class="trade-pnl ${App.pnlClass(pnlNum)}">${pnlNum!==0?App.pnlSign(pnlNum)+App.formatCurrency(pnlNum):'—'}</div>
          ${t.rMultiple != null ? `<div class="r-badge ${t.rMultiple>0?'pos':t.rMultiple<0?'neg':'zero'}" style="margin-top:3px">${t.rMultiple>0?'+':''}${t.rMultiple}R</div>` : ''}
        </div>
      </div>
    `;
  }

  function emptyState() {
    return `
      <div class="empty-state">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="48" height="48"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>
        <h3>No trades in this filter</h3>
        <p>Try a different filter or add a new trade</p>
      </div>
    `;
  }

  window.TradesListAction = function(filter) {
    activeFilter = filter;
    render();
  };

  return { render };
})();
