/* ============================================================
   APP.JS — Router, Navigation, Theme, Toasts, Confirm
   ============================================================ */

const App = (() => {
  /* ── State ── */
  let currentView = 'dashboard';
  let currentTheme = 'dark';

  /* ── Init ── */
  function init() {
    loadTheme();
    updateHeaderDate();
    bindNav();
    bindHeader();
    bindModals();
    setInterval(updateHeaderDate, 60000);

    // Route to initial hash or dashboard
    const hash = window.location.hash.replace('#', '') || 'dashboard';
    navigateTo(hash);
  }

  /* ── Theme ── */
  function loadTheme() {
    const s = Storage.settings.get();
    currentTheme = s.theme || 'dark';
    applyTheme(currentTheme);
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    const moonIcon = document.getElementById('themeIconMoon');
    const sunIcon  = document.getElementById('themeIconSun');
    if (theme === 'dark') {
      moonIcon && (moonIcon.style.display = '');
      sunIcon  && (sunIcon.style.display = 'none');
    } else {
      moonIcon && (moonIcon.style.display = 'none');
      sunIcon  && (sunIcon.style.display = '');
    }
  }

  function toggleTheme() {
    currentTheme = currentTheme === 'dark' ? 'light' : 'dark';
    applyTheme(currentTheme);
    Storage.settings.update({ theme: currentTheme });
    toast(currentTheme === 'dark' ? 'Dark mode enabled' : 'Light mode enabled', 'info');
  }

  /* ── Header date ── */
  function updateHeaderDate() {
    const el = document.getElementById('headerDate');
    if (!el) return;
    const now = new Date();
    el.textContent = now.toLocaleDateString('en-IN', {
      weekday: 'short', month: 'short', day: 'numeric'
    });
  }

  /* ── Router / Navigation ── */
  let _navigating = false;

  function navigateTo(view, params = {}) {
    if (_navigating) return;
    _navigating = true;

    try {
      // Hide all views
      document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));

      // Update bottom nav
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
      const navBtn = document.querySelector(`.nav-btn[data-view="${view}"]`);
      if (navBtn) navBtn.classList.add('active');

      // Show target view
      const el = document.getElementById(`view-${view}`);
      if (!el) {
        console.warn('View not found:', view);
        _navigating = false;
        if (view !== 'dashboard') navigateTo('dashboard');
        return;
      }
      el.classList.add('active');
      el.scrollTop = 0;
      currentView = view;
      history.replaceState(null, '', `#${view}`);

      // Render view
      try { renderView(view, params); } catch(e) { console.error('renderView error:', e); }
    } finally {
      _navigating = false;
    }
  }

  function renderView(view, params) {
    switch (view) {
      case 'dashboard':   Dashboard.render();             break;
      case 'scan':        MarketScan.render();            break;
      case 'trade-new':   TradeEntry.render(params ? params.id : null);        break;
      case 'trade-detail':TradeEntry.renderDetail(params.id); break;
      case 'trades':      TradesList.render();            break;
      case 'calendar':    CalendarView.render();          break;
      case 'analytics':   Analytics.render();             break;
      case 'missed':      MissedTrades.render();          break;
      case 'settings':    break; // uses modal
      default: Dashboard.render();
    }
  }

  /* ── Navigation binding ── */
  function bindNav() {
    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.addEventListener('click', e => {
        e.preventDefault();
        const view = btn.getAttribute('data-view');
        if (view) navigateTo(view);
      });
    });

    // hashchange: only fire if truly external (e.g. browser back button)
    window.addEventListener('hashchange', () => {
      if (_navigating) return;
      const hash = window.location.hash.replace('#', '');
      if (hash && hash !== currentView) {
        navigateTo(hash);
      }
    });
  }

  /* ── Header buttons ── */
  function bindHeader() {
    document.getElementById('themeToggleBtn')?.addEventListener('click', toggleTheme);
    document.getElementById('settingsBtn')?.addEventListener('click', () => openSettings());
  }

  /* ── Settings Modal ── */
  function openSettings() {
    const modal = document.getElementById('settingsModal');
    const body  = document.getElementById('settingsModalBody');
    if (!modal || !body) return;

    const s = Storage.settings.get();
    body.innerHTML = `
      <div class="form-group">
        <label class="form-label">Your Name</label>
        <input class="form-input" id="settingName" value="${esc(s.traderName)}" placeholder="Trader name" />
      </div>
      <div class="form-group">
        <label class="form-label">Account Size (${esc(s.currency)})</label>
        <input class="form-input" id="settingAccount" type="number" value="${esc(s.accountSize)}" placeholder="e.g. 100000" />
      </div>
      <div class="form-group">
        <label class="form-label">Currency</label>
        <select class="form-select" id="settingCurrency">
          ${['USD','EUR','GBP','INR','JPY','AUD','CAD'].map(c => `<option ${s.currency===c?'selected':''}>${c}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Theme</label>
        <div class="segmented" style="max-width:200px">
          <div class="segmented-btn ${currentTheme==='dark'?'active':''}" id="settingsDark">Dark</div>
          <div class="segmented-btn ${currentTheme==='light'?'active':''}" id="settingsLight">Light</div>
        </div>
      </div>
      <div class="divider"></div>
      <p class="label mb-3">Data Management</p>
      <div class="flex gap-3 mb-4">
        <button class="btn btn-ghost btn-sm" id="settingsExport">⬇ Export Backup</button>
        <label class="btn btn-ghost btn-sm" style="cursor:pointer">
          ⬆ Import Backup
          <input type="file" accept=".json" id="settingsImport" style="display:none" />
        </label>
      </div>
      <button class="btn btn-danger btn-full" id="settingsClearAll">🗑 Clear All Data</button>
      <p class="form-hint mt-2">This will delete all trades, scans, and settings permanently.</p>
      <div class="divider"></div>
      <p class="text-muted" style="font-size:0.75rem;text-align:center">TradeFlow v1.0 · Built for serious traders</p>
    `;

    modal.classList.add('active');

    // Bind settings form
    document.getElementById('settingsDark')?.addEventListener('click', () => { if (currentTheme !== 'dark') toggleTheme(); refreshThemeSegs(); });
    document.getElementById('settingsLight')?.addEventListener('click', () => { if (currentTheme !== 'light') toggleTheme(); refreshThemeSegs(); });

    const saveSettings = () => {
      Storage.settings.update({
        traderName: document.getElementById('settingName')?.value || '',
        accountSize: document.getElementById('settingAccount')?.value || '',
        currency: document.getElementById('settingCurrency')?.value || 'USD',
      });
    };
    body.querySelectorAll('input, select').forEach(el => el.addEventListener('change', saveSettings));

    document.getElementById('settingsExport')?.addEventListener('click', () => { Storage.exportAll(); toast('Backup downloaded', 'success'); });
    document.getElementById('settingsImport')?.addEventListener('change', e => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = ev => {
        const ok = Storage.importAll(ev.target.result);
        toast(ok ? 'Data imported successfully' : 'Import failed — invalid file', ok ? 'success' : 'error');
        if (ok) { closeSettings(); Dashboard.render(); }
      };
      reader.readAsText(file);
    });

    document.getElementById('settingsClearAll')?.addEventListener('click', () => {
      confirm('Delete All Data', 'This will permanently delete ALL trades, scans, and settings. This cannot be undone.', () => {
        Storage.clearAll();
        toast('All data cleared', 'warning');
        closeSettings();
        navigateTo('dashboard');
      }, '🗑️');
    });
  }

  function refreshThemeSegs() {
    document.getElementById('settingsDark')?.classList.toggle('active', currentTheme === 'dark');
    document.getElementById('settingsLight')?.classList.toggle('active', currentTheme === 'light');
  }

  function closeSettings() {
    document.getElementById('settingsModal')?.classList.remove('active');
  }

  function bindModals() {
    document.getElementById('closeSettingsBtn')?.addEventListener('click', closeSettings);
    document.getElementById('settingsModal')?.addEventListener('click', e => {
      if (e.target === e.currentTarget) closeSettings();
    });
    document.getElementById('confirmModal')?.addEventListener('click', e => {
      if (e.target === e.currentTarget) _closeConfirm();
    });
    document.getElementById('confirmCancel')?.addEventListener('click', _closeConfirm);
  }

  /* ── Toast Notifications ── */
  function toast(msg, type = 'info', duration = 3000) {
    const icons = { success: '✓', error: '✕', info: 'ℹ', warning: '⚠' };
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.innerHTML = `<span class="toast-icon">${icons[type] || 'ℹ'}</span><span>${esc(msg)}</span>`;
    container.appendChild(el);

    setTimeout(() => {
      el.classList.add('hiding');
      setTimeout(() => el.remove(), 250);
    }, duration);
  }

  /* ── Confirm Dialog ── */
  function confirm(title, message, onOk, icon = '⚠️', danger = true) {
    document.getElementById('confirmTitle').textContent = title;
    document.getElementById('confirmMessage').textContent = message;
    document.getElementById('confirmIcon').textContent = icon;
    
    // Clone node to drop any stale event listeners
    const oldBtn = document.getElementById('confirmOk');
    const newBtn = oldBtn.cloneNode(true);
    newBtn.className = `btn ${danger ? 'btn-danger' : 'btn-primary'}`;
    oldBtn.parentNode.replaceChild(newBtn, oldBtn);
    
    // Wire fresh callback
    newBtn.addEventListener('click', () => {
      _closeConfirm();
      if (typeof onOk === 'function') {
        try {
          console.log('[Confirm] Executing callback for:', title);
          onOk();
        } catch (e) {
          console.error('[Confirm] Callback execution failed:', e);
          toast('Action failed. Try again.', 'error');
        }
      }
    });

    document.getElementById('confirmModal').classList.add('active');
  }

  function _closeConfirm() {
    document.getElementById('confirmModal')?.classList.remove('active');
  }

  /* ── Utilities ── */
  function esc(str) {
    if (str === null || str === undefined) return '';
    return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  }

  function formatCurrency(val, currency = 'USD') {
    const num = parseFloat(val);
    if (isNaN(num)) return '—';
    const s = Storage.settings.get();
    const cur = currency || s.currency || 'USD';
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: cur, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(num);
  }

  function formatDate(iso) {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function formatTime(iso) {
    if (!iso) return '—';
    return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  }

  function formatDateTime(iso) {
    if (!iso) return '—';
    return new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  }

  function debounce(fn, ms) {
    let t;
    return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
  }

  function calcRR(entry, sl, target, direction) {
    const e = parseFloat(entry), s = parseFloat(sl), t = parseFloat(target);
    if (isNaN(e) || isNaN(s) || isNaN(t)) return null;
    const risk   = direction === 'long' ? e - s : s - e;
    const reward = direction === 'long' ? t - e : e - t;
    if (risk <= 0) return null;
    return parseFloat((reward / risk).toFixed(2));
  }

  function calcPnL(entry, exit, qty, direction) {
    const e = parseFloat(entry), ex = parseFloat(exit), q = parseFloat(qty);
    if (isNaN(e) || isNaN(ex) || isNaN(q)) return null;
    const diff = direction === 'long' ? ex - e : e - ex;
    return parseFloat((diff * q).toFixed(2));
  }

  function calcRMultiple(pnl, entry, sl, qty, direction) {
    const e = parseFloat(entry), s = parseFloat(sl), q = parseFloat(qty);
    if (isNaN(e) || isNaN(s) || isNaN(q) || q === 0) return null;
    const riskPerUnit = direction === 'long' ? e - s : s - e;
    if (riskPerUnit <= 0) return null;
    const riskAmount = riskPerUnit * q;
    return parseFloat((pnl / riskAmount).toFixed(2));
  }

  function getCategoryIcon(type) {
    const icons = { crypto: '₿', forex: '€', commodities: '🛢', stocks: '📈', futures: '⏱' };
    return icons[type] || '◈';
  }

  function getCategoryColor(type) {
    const colors = { crypto: '#f7931a', forex: '#3d8ef8', commodities: '#f7924a', stocks: '#22c77a', futures: '#a78bfa' };
    return colors[type] || '#9aa3b5';
  }

  function pnlClass(pnl) {
    const n = parseFloat(pnl);
    if (isNaN(n) || n === 0) return 'text-muted';
    return n > 0 ? 'text-green' : 'text-red';
  }

  function pnlSign(pnl) {
    const n = parseFloat(pnl);
    if (isNaN(n) || n === 0) return '';
    return n > 0 ? '+' : '';
  }

  // Expose navigate globally for inline handlers
  window.navigateTo = navigateTo;
  window.App = { init, toast, confirm: (t,m,cb,i,d) => confirm(t,m,cb,i,d), navigateTo, esc, formatCurrency, formatDate, formatTime, formatDateTime, debounce, calcRR, calcPnL, calcRMultiple, getCategoryIcon, getCategoryColor, pnlClass, pnlSign, currentTheme: () => currentTheme };

  document.addEventListener('DOMContentLoaded', init);
  return { toast, navigateTo, esc, formatCurrency, formatDate, formatTime, formatDateTime, debounce, calcRR, calcPnL, calcRMultiple, getCategoryIcon, getCategoryColor, pnlClass, pnlSign };
})();
