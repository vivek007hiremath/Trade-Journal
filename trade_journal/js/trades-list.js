/* ============================================================
   TRADES-LIST.JS — Full trades list view with filters
   ============================================================ */

const TradesList = (() => {
  let filterStatus = 'all'; // all | active | completed
  let filterDir    = 'all'; // all | long | short
  let searchQuery  = '';
  let sortBy       = 'date'; // date | pnl | r

  function render() {
    const el = document.getElementById('view-trades');
    if (!el) return;

    const all = Storage.trades.getAll();

    el.innerHTML = `
      <div class="page-header">
        <h1 class="page-title">Trades</h1>
        <p class="page-subtitle">${all.length} trade${all.length !== 1 ? 's' : ''} total</p>
      </div>

      <!-- Search -->
      <div class="trade-search-wrap">
        <input class="form-input" id="tradeSearchInput" type="search" placeholder="Search by symbol, setup..." value="${App.esc(searchQuery)}" oninput="TradesListSearch(this.value)" />
      </div>

      <!-- Filter bar -->
      <div class="filter-bar">
        <div class="filter-group">
          <button class="filter-btn ${filterStatus==='all'?'active':''}" onclick="TradesListFilter('status','all')">All</button>
          <button class="filter-btn ${filterStatus==='active'?'active':''}" onclick="TradesListFilter('status','active')">Active</button>
          <button class="filter-btn ${filterStatus==='completed'?'active':''}" onclick="TradesListFilter('status','completed')">Completed</button>
        </div>
        <div class="filter-group">
          <button class="filter-btn ${filterDir==='long'?'active long':''}" onclick="TradesListFilter('dir','long')">↑ Long</button>
          <button class="filter-btn ${filterDir==='short'?'active short':''}" onclick="TradesListFilter('dir','short')">↓ Short</button>
        </div>
        <select class="filter-select" onchange="TradesListSort(this.value)">
          <option value="date" ${sortBy==='date'?'selected':''}>Sort: Date</option>
          <option value="pnl"  ${sortBy==='pnl' ?'selected':''}>Sort: P&L</option>
          <option value="r"    ${sortBy==='r'   ?'selected':''}>Sort: R-Multiple</option>
        </select>
      </div>

      <!-- List -->
      <div id="tradesListBody">${renderList(all)}</div>
    `;
  }

  function applyFilters(all) {
    let items = [...all];

    // Status
    if (filterStatus === 'active')    items = items.filter(t => t.status === 'active');
    if (filterStatus === 'completed') items = items.filter(t => t.status === 'completed');

    // Direction
    if (filterDir === 'long')  items = items.filter(t => t.direction === 'long');
    if (filterDir === 'short') items = items.filter(t => t.direction === 'short');

    // Search
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      items = items.filter(t =>
        (t.instrument  || '').toLowerCase().includes(q) ||
        (t.setupType   || '').toLowerCase().includes(q) ||
        (t.playbookName|| '').toLowerCase().includes(q)
      );
    }

    // Sort
    if (sortBy === 'pnl') items.sort((a, b) => (parseFloat(b.pnl) || 0) - (parseFloat(a.pnl) || 0));
    else if (sortBy === 'r') items.sort((a, b) => (b.rMultiple || 0) - (a.rMultiple || 0));
    else items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

    return items;
  }

  function renderList(all) {
    const items = applyFilters(all);

    if (items.length === 0) {
      return `
        <div class="empty-state">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="48" height="48"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>
          <h3>${all.length === 0 ? 'No trades yet' : 'No trades match filters'}</h3>
          <p>${all.length === 0 ? 'Start logging trades to see them here' : 'Try adjusting your filters'}</p>
          ${all.length === 0 ? '<button class="btn btn-primary btn-sm" onclick="App.navigateTo(\'trade-new\')">+ New Trade</button>' : ''}
        </div>
      `;
    }

    return items.map(t => {
      const pnl = parseFloat(t.pnl);
      const isLocked = t.status === 'completed';
      return `
        <div class="trade-card-item" onclick="App.navigateTo('trade-detail',{id:'${App.esc(t.id)}'})" style="cursor:pointer;margin-bottom:var(--sp-2)">
          <div class="trade-icon-wrap ${t.direction}">
            <span>${t.direction === 'long' ? '↑' : t.direction === 'short' ? '↓' : '?'}</span>
          </div>
          <div class="trade-info">
            <div class="trade-symbol">${App.esc(t.instrument || '—')}
              ${isLocked ? '<span class="badge badge-muted" style="font-size:0.6rem;padding:2px 5px;margin-left:4px">✓</span>' : ''}
            </div>
            <div class="trade-meta-row">
              <span class="trade-meta-item">${App.formatDate(t.entryTime || t.createdAt)}</span>
              ${t.setupType ? `<span class="trade-meta-item">· ${App.esc(t.setupType)}</span>` : ''}
              ${t.timeframe ? `<span class="trade-meta-item">· ${App.esc(t.timeframe)}</span>` : ''}
            </div>
          </div>
          <div style="text-align:right;flex-shrink:0">
            <div class="trade-pnl ${App.pnlClass(pnl)}">${!isNaN(pnl) ? App.pnlSign(pnl) + App.formatCurrency(pnl) : '—'}</div>
            ${t.rMultiple != null ? `<div style="font-size:0.7rem;color:var(--text-muted)">${t.rMultiple > 0 ? '+' : ''}${t.rMultiple}R</div>` : ''}
          </div>
        </div>
      `;
    }).join('');
  }

  /* ── Global controls ── */
  window.TradesListFilter = function(type, val) {
    if (type === 'status') {
      filterStatus = filterStatus === val ? 'all' : val;
    } else {
      filterDir = filterDir === val ? 'all' : val;
    }
    render();
  };

  window.TradesListSort = function(val) {
    sortBy = val;
    const body = document.getElementById('tradesListBody');
    if (body) body.innerHTML = renderList(Storage.trades.getAll());
  };

  window.TradesListSearch = function(q) {
    searchQuery = q;
    const body = document.getElementById('tradesListBody');
    if (body) body.innerHTML = renderList(Storage.trades.getAll());
  };

  return { render };
})();
