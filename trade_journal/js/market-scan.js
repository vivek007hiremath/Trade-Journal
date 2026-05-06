/* ============================================================
   MARKET-SCAN.JS — Daily market scan view
   ============================================================ */

const MarketScan = (() => {
  let scan = null;

  const CATEGORIES = [
    { key: 'crypto',      label: 'Crypto',      icon: '₿', color: '#f7931a' },
    { key: 'forex',       label: 'Forex',       icon: '€', color: '#3d8ef8' },
    { key: 'commodities', label: 'Commodities', icon: '🛢', color: '#f7924a' },
    { key: 'stocks',      label: 'Stocks',      icon: '📈', color: '#22c77a' },
    { key: 'futures',     label: 'Futures',     icon: '⏱', color: '#a78bfa' },
  ];

  const SETUP_TYPES = ['Breakout', 'Pullback', 'Reversal', 'Range Play', 'Continuation', 'Elliott Wave', 'Harmonic', 'Gap Fill', 'VWAP Play', 'Other'];

  function render() {
    const el = document.getElementById('view-scan');
    if (!el) return;

    scan = Storage.scans.getOrCreateToday();

    const opportunityCount = Object.values(scan.categories).filter(c => c.opportunity).length;

    el.innerHTML = `
      <div class="page-header">
        <div class="flex items-center justify-between">
          <div>
            <h1 class="page-title">Market Scan</h1>
            <p class="page-subtitle">${new Date().toLocaleDateString('en-IN', { weekday: 'long', month: 'long', day: 'numeric' })}</p>
          </div>
          ${opportunityCount > 0 ? `<span class="badge badge-blue">${opportunityCount} Opp${opportunityCount>1?'s':''}</span>` : ''}
        </div>
      </div>

      <div id="scanCategories">
        ${CATEGORIES.map(cat => renderCategory(cat)).join('')}
      </div>

      <div style="margin-top:var(--sp-5);padding:var(--sp-4);background:var(--bg-card);border:1px solid var(--border);border-radius:var(--radius-md)">
        <p class="label mb-3">Daily Notes</p>
        <textarea class="form-textarea" id="scanDailyNotes" placeholder="Overall market thoughts, macro events, key levels to watch..." style="min-height:100px">${App.esc(scan.dailyNotes || '')}</textarea>
      </div>

      <div style="margin-top:var(--sp-4)">
        <button class="btn btn-primary btn-full" id="scanSaveBtn">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
          Save Scan
        </button>
      </div>
    `;

    bindEvents();
    autoSaveScan();
  }

  function renderCategory(cat) {
    const data = scan.categories[cat.key];
    const isOpen = data.opportunity;

    return `
      <div class="scan-category ${data.opportunity ? 'opportunity' : ''}" id="scan-cat-${cat.key}">
        <div class="scan-cat-header" onclick="MarketScanToggle('${cat.key}')">
          <div class="scan-cat-left">
            <div class="scan-cat-icon" style="background:${cat.color}22;color:${cat.color}">${cat.icon}</div>
            <div>
              <div class="scan-cat-name">${cat.label}</div>
              <div class="scan-cat-status">${getScanStatus(data)}</div>
            </div>
          </div>
          <div class="scan-cat-right">
            ${data.opportunity ? `<span class="badge badge-blue">OPP</span>` : ''}
            ${data.bias !== 'neutral' ? `<span class="badge ${data.bias==='bullish'?'badge-green':'badge-red'}">${data.bias.toUpperCase()}</span>` : ''}
            <svg class="collapse-icon ${isOpen?'open':''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><polyline points="6 9 12 15 18 9"/></svg>
          </div>
        </div>

        <div class="scan-body ${isOpen ? 'open' : ''}" id="scan-body-${cat.key}">
          <!-- Opportunity toggle -->
          <div class="opportunity-row">
            <div>
              <div class="opportunity-label">Opportunity Present?</div>
              <div style="font-size:0.72rem;color:var(--text-muted)">Is there a valid setup forming?</div>
            </div>
            <div class="segmented" style="width:120px">
              <div class="segmented-btn ${data.opportunity?'active yes':''}" onclick="MarketScanSetOpp('${cat.key}', true)">YES</div>
              <div class="segmented-btn ${!data.opportunity?'active':''}" onclick="MarketScanSetOpp('${cat.key}', false)">NO</div>
            </div>
          </div>

          <!-- Bias -->
          <div class="form-group" style="margin-bottom:var(--sp-3)">
            <label class="form-label">Bias</label>
            <div class="segmented">
              <div class="segmented-btn bull ${data.bias==='bullish'?'active':''}" onclick="MarketScanSetBias('${cat.key}','bullish')">🐂 Bullish</div>
              <div class="segmented-btn ${data.bias==='neutral'?'active':''}" onclick="MarketScanSetBias('${cat.key}','neutral')">— Neutral</div>
              <div class="segmented-btn bear ${data.bias==='bearish'?'active':''}" onclick="MarketScanSetBias('${cat.key}','bearish')">🐻 Bearish</div>
            </div>
          </div>

          <!-- Notes -->
          <div class="form-group" style="margin-bottom:var(--sp-3)">
            <label class="form-label">Short Note</label>
            <textarea class="form-textarea" id="scan-note-${cat.key}" placeholder="Key observation, structure, price action..." style="min-height:70px">${App.esc(data.notes)}</textarea>
          </div>

          <!-- Plan to trade -->
          <div class="toggle-group" style="border-top:1px solid var(--border-light);padding-top:var(--sp-3)">
            <div>
              <div class="toggle-label">Plan to Trade</div>
              <div class="toggle-sublabel">Will you actively trade this market today?</div>
            </div>
            <label class="toggle-switch">
              <input type="checkbox" id="scan-plan-${cat.key}" ${data.planToTrade?'checked':''} onchange="MarketScanSetPlan('${cat.key}', this.checked)">
              <div class="toggle-track"></div>
            </label>
          </div>

          <!-- Expanded section (if opportunity) -->
          ${data.opportunity ? `
            <div class="scan-expanded" id="scan-expanded-${cat.key}">
              <div class="form-group">
                <label class="form-label">Setup Type</label>
                <select class="form-select" id="scan-setup-${cat.key}" onchange="MarketScanSetField('${cat.key}','setupType',this.value)">
                  <option value="">Select setup...</option>
                  ${SETUP_TYPES.map(s => `<option ${data.setupType===s?'selected':''}>${App.esc(s)}</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Key Level Notes</label>
                <textarea class="form-textarea" id="scan-levels-${cat.key}" placeholder="Support, resistance, HTF zones, Fib levels..." style="min-height:70px">${App.esc(data.keyLevels)}</textarea>
              </div>
              <div class="flex items-center justify-between" style="padding:var(--sp-3);border-radius:var(--radius-sm);border:1px solid ${data.alertFlag?'var(--orange)':'var(--border)'};background:${data.alertFlag?'var(--orange-muted)':'var(--bg-elevated)'};transition:all 0.2s">
                <div>
                  <div style="font-size:0.85rem;font-weight:600;color:${data.alertFlag?'var(--orange)':'var(--text-primary)'}">🔔 Alert Flag</div>
                  <div style="font-size:0.72rem;color:var(--text-muted)">Mark for special attention</div>
                </div>
                <label class="toggle-switch">
                  <input type="checkbox" id="scan-alert-${cat.key}" ${data.alertFlag?'checked':''} onchange="MarketScanSetField('${cat.key}','alertFlag',this.checked)">
                  <div class="toggle-track"></div>
                </label>
              </div>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }

  function getScanStatus(data) {
    if (!data.opportunity) return 'No opportunity';
    const parts = [];
    if (data.bias !== 'neutral') parts.push(data.bias.charAt(0).toUpperCase() + data.bias.slice(1));
    if (data.setupType) parts.push(data.setupType);
    return parts.join(' · ') || 'Opportunity flagged';
  }

  function bindEvents() {
    // Auto-save textarea notes
    CATEGORIES.forEach(cat => {
      const noteEl = document.getElementById(`scan-note-${cat.key}`);
      const levelsEl = document.getElementById(`scan-levels-${cat.key}`);
      if (noteEl) noteEl.addEventListener('input', App.debounce(() => {
        scan.categories[cat.key].notes = noteEl.value;
        saveScan();
      }, 500));
      if (levelsEl) levelsEl.addEventListener('input', App.debounce(() => {
        scan.categories[cat.key].keyLevels = levelsEl.value;
        saveScan();
      }, 500));
    });

    const dailyNotes = document.getElementById('scanDailyNotes');
    if (dailyNotes) dailyNotes.addEventListener('input', App.debounce(() => {
      scan.dailyNotes = dailyNotes.value;
      saveScan();
    }, 500));

    document.getElementById('scanSaveBtn')?.addEventListener('click', () => {
      saveScan();
      App.toast('Scan saved successfully', 'success');
    });
  }

  function autoSaveScan() {
    // Auto-save every 2 seconds if changed
    if (window._scanAutoSave) clearInterval(window._scanAutoSave);
    window._scanAutoSave = setInterval(saveScan, 2000);
  }

  function saveScan() {
    if (!scan) return;
    Storage.scans.saveTodayScan(scan);
  }

  /* ── Global action handlers ── */
  window.MarketScanToggle = function(key) {
    const body = document.getElementById(`scan-body-${key}`);
    if (body) body.classList.toggle('open');
  };

  window.MarketScanSetOpp = function(key, value) {
    scan.categories[key].opportunity = value;
    saveScan();
    render(); // Re-render to show expanded section
  };

  window.MarketScanSetBias = function(key, bias) {
    scan.categories[key].bias = bias;
    saveScan();
    // Update UI
    const catEl = document.getElementById(`scan-cat-${key}`);
    if (catEl) {
      catEl.querySelectorAll(`#scan-body-${key} .segmented-btn`).forEach(b => {
        b.classList.toggle('active', b.textContent.toLowerCase().includes(bias));
      });
    }
    // Update status
    const statusEl = catEl?.querySelector('.scan-cat-status');
    if (statusEl) statusEl.textContent = getScanStatus(scan.categories[key]);
  };

  window.MarketScanSetPlan = function(key, value) {
    scan.categories[key].planToTrade = value;
    saveScan();
  };

  window.MarketScanSetField = function(key, field, value) {
    scan.categories[key][field] = value;
    saveScan();
  };

  return { render };
})();
