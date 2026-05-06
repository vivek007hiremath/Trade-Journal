/* ============================================================
   TRADE-ENTRY.JS — Multi-step trade entry + detail view
   ============================================================ */

const TradeEntry = (() => {
  let currentTrade = null;
  let currentStep = 0;
  let isEditMode = false;

  const STEPS = [
    { id: 'basic',    label: 'Basic',     icon: '1' },
    { id: 'exec',     label: 'Execution', icon: '2' },
    { id: 'setup',    label: 'Setup',     icon: '3' },
    { id: 'checklist',label: 'Checklist', icon: '4' },
    { id: 'behavior', label: 'Behavior',  icon: '5' },
    { id: 'emotion',  label: 'Emotion',   icon: '6' },
    { id: 'plan',     label: 'Plan',      icon: '7' },
    { id: 'media',    label: 'Media',     icon: '8' },
  ];

  const INSTRUMENT_TYPES = ['crypto', 'forex', 'commodities', 'stocks', 'futures'];
  const TIMEFRAMES = ['1m','5m','15m','30m','1H','2H','4H','8H','12H','D','W','M'];
  const MARKET_REGIMES = ['trending', 'ranging', 'choppy'];

  function render(id = null) {
    const el = document.getElementById('view-trade-new');
    if (!el) return;

    // Load draft or create new
    if (id) {
      currentTrade = Storage.trades.getById(id) || Storage.defaultTrade();
      isEditMode = true;
    } else {
      const draft = Storage.draft.getTrade();
      currentTrade = draft || Storage.defaultTrade();
      currentTrade.entryTime = currentTrade.entryTime || new Date().toISOString();
      currentTrade.decisionType = currentTrade.decisionType || 'taken';
      isEditMode = false;
    }

    currentStep = 0;
    renderShell(el);
    renderStep(currentStep);
  }

  function renderShell(el) {
    const hasDraft = !isEditMode && Storage.draft.getTrade() !== null;

    el.innerHTML = `
      <div class="page-header">
        <div class="flex items-center justify-between">
          <div>
            <h1 class="page-title">${isEditMode ? 'Edit Trade' : 'New Trade'}</h1>
            <p class="page-subtitle">${isEditMode ? 'Modify trade details below' : 'Log your trade entry'}</p>
          </div>
          ${hasDraft && !isEditMode ? `<span class="badge badge-yellow">DRAFT LOADED</span>` : ''}
        </div>
      </div>

      <!-- Step Tabs -->
      <div class="step-tabs" id="stepTabs">
        ${STEPS.map((s, i) => `
          <div class="step-tab ${i===0?'active':''}" id="step-tab-${i}" data-step="${i}" onclick="TradeEntryGoStep(${i})">
            <div class="step-num">${s.icon}</div>
            ${s.label}
          </div>
        `).join('')}
      </div>

      <!-- Draft indicator -->
      ${!isEditMode ? `<div class="draft-indicator" id="draftIndicator"><div class="draft-dot"></div><span>Auto-saving draft...</span></div>` : ''}

      <!-- Step panels -->
      <div id="tradeStepArea"></div>

      <!-- Decision Intelligence Layer -->
      <div id="decisionIntelligenceLayer" style="margin-bottom: var(--sp-4);">
        <button class="btn btn-secondary btn-full" id="analyzeDecisionBtn" onclick="TradeEntryAnalyzeDecision()" style="border: 1px solid var(--accent); color: var(--accent); background: rgba(61,142,248,0.05); font-weight: 600; padding: var(--sp-3); box-shadow: none; transition: background 0.2s;">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18" style="margin-right:8px;vertical-align:middle"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
          <span style="vertical-align:middle">Analyze Decision</span>
        </button>
        <div id="decisionResultContainer" style="display:none; margin-top: var(--sp-3);"></div>
      </div>

      <!-- Live Evaluator Container (hidden in favor of manual decision analysis) -->
      <div id="liveEvaluatorContainer" style="display:none;"></div>

      <!-- Navigation -->
      <div class="trade-nav-footer" id="tradeNavFooter">
        <button class="btn btn-ghost" id="tradePrevBtn" onclick="TradeEntryPrev()" style="display:none">← Back</button>
        <button class="btn btn-primary" id="tradeNextBtn" onclick="TradeEntryNext()" style="flex:1">Next Step →</button>
        ${!isEditMode ? `<button class="btn btn-ghost btn-sm" onclick="TradeEntrySaveDraft()" title="Save draft">💾</button>` : ''}
      </div>
    `;
  }

  function renderStep(step) {
    const area = document.getElementById('tradeStepArea');
    if (!area) return;

    // Update tab highlights
    document.querySelectorAll('.step-tab').forEach((t, i) => {
      t.classList.toggle('active', i === step);
      t.classList.toggle('completed', i < step);
    });

    // Update nav buttons
    const prevBtn = document.getElementById('tradePrevBtn');
    const nextBtn = document.getElementById('tradeNextBtn');
    if (prevBtn) prevBtn.style.display = step > 0 ? '' : 'none';
    if (nextBtn) {
      nextBtn.textContent = step === STEPS.length - 1 ? (isEditMode ? 'Save Changes ✓' : 'Save Trade ✓') : 'Next Step →';
      nextBtn.className = step === STEPS.length - 1 ? 'btn btn-success' : 'btn btn-primary';
      nextBtn.style.flex = '1';
    }

    area.innerHTML = '';
    const panel = document.createElement('div');
    panel.className = 'trade-step-panel active';

    try {
      switch (STEPS[step].id) {
        case 'basic':     panel.innerHTML = renderStepBasic();     break;
        case 'exec':      panel.innerHTML = renderStepExec();      break;
        case 'setup':     panel.innerHTML = renderStepSetup();     break;
        case 'checklist': panel.innerHTML = Checklist.renderHTML(currentTrade); break;
        case 'behavior':  panel.innerHTML = BehavioralTags.renderHTML(currentTrade); break;
        case 'emotion':   panel.innerHTML = Emotional.renderHTML(currentTrade); break;
        case 'plan':      panel.innerHTML = PlanReality.renderHTML(currentTrade); break;
        case 'media':     panel.innerHTML = Media.renderHTML(currentTrade); break;
      }
    } catch(e) {
      console.error('renderStep error:', e);
      panel.innerHTML = `<div class="empty-state"><h3>Render error</h3><p>${e.message}</p></div>`;
    }

    area.appendChild(panel);
    try { bindStepEvents(STEPS[step].id); } catch(e) { console.error('bindStepEvents error:', e); }
    
    updateLiveEvaluator(); // Initial evaluation run for the step
    
    // Use requestAnimationFrame to ensure element is painted
    requestAnimationFrame(() => {
      if (area.isConnected) area.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  /* ── Step 1: Basic ── */
  function renderStepBasic() {
    return `
      <div class="card mb-4">
        <div class="card-header"><span class="section-title" style="margin:0">Decision Type</span></div>
        <div class="card-body">
          <div style="display:flex;flex-direction:column;gap:var(--sp-2)">
            <div class="direction-card ${currentTrade.decisionType==='taken'?'selected':''}" style="text-align:left;display:flex;flex-direction:row;align-items:center;padding:var(--sp-3);" onclick="TradeEntrySetField('decisionType','taken')">
              <div style="flex:1">
                <div style="font-weight:700;font-size:1rem;color:var(--text)">Taken Trade</div>
                <div style="font-size:0.75rem;color:var(--text-muted);margin-top:2px">I executed this trade</div>
              </div>
              ${currentTrade.decisionType==='taken'?`<div style="color:var(--accent)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" width="20" height="20"><polyline points="20 6 9 17 4 12"/></svg></div>`:''}
            </div>
            <div class="direction-card ${currentTrade.decisionType==='missed'?'selected':''}" style="text-align:left;display:flex;flex-direction:row;align-items:center;padding:var(--sp-3);" onclick="TradeEntrySetField('decisionType','missed')">
              <div style="flex:1">
                <div style="font-weight:700;font-size:1rem;color:var(--text)">Missed Trade</div>
                <div style="font-size:0.75rem;color:var(--text-muted);margin-top:2px">I wanted to take it but did not</div>
              </div>
              ${currentTrade.decisionType==='missed'?`<div style="color:var(--accent)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" width="20" height="20"><polyline points="20 6 9 17 4 12"/></svg></div>`:''}
            </div>
            <div class="direction-card ${currentTrade.decisionType==='ignored'?'selected':''}" style="text-align:left;display:flex;flex-direction:row;align-items:center;padding:var(--sp-3);" onclick="TradeEntrySetField('decisionType','ignored')">
              <div style="flex:1">
                <div style="font-weight:700;font-size:1rem;color:var(--text)">Ignored Trade</div>
                <div style="font-size:0.75rem;color:var(--text-muted);margin-top:2px">I intentionally skipped this trade</div>
              </div>
              ${currentTrade.decisionType==='ignored'?`<div style="color:var(--accent)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" width="20" height="20"><polyline points="20 6 9 17 4 12"/></svg></div>`:''}
            </div>
          </div>
        </div>
      </div>

      <div class="card mb-4" id="decisionScreenshotContainer">
        <div class="card-header"><span class="section-title" style="margin:0">Screenshot Before Decision</span></div>
        <div class="card-body">
          ${currentTrade.decisionScreenshot ? `
            <div class="media-preview" style="position:relative">
              <img src="${currentTrade.decisionScreenshot}" style="width:100%;border-radius:var(--radius-sm);max-height:200px;object-fit:cover" />
              <button class="icon-btn" style="position:absolute;top:8px;right:8px;background:rgba(0,0,0,0.6);color:#fff;padding:4px;border-radius:50%" onclick="TradeEntryClearDecisionScreenshot()" title="Remove image">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>
          ` : `
            <div class="media-upload-zone" style="border:2px dashed var(--border);border-radius:var(--radius-md);text-align:center;padding:var(--sp-4);cursor:pointer;position:relative;background:var(--bg-elevated);transition:border-color 0.2s ease" tabindex="0" ondragover="this.style.borderColor='var(--accent)';" ondragleave="this.style.borderColor='var(--border)';">
              <input type="file" accept="image/*" style="position:absolute;top:0;left:0;width:100%;height:100%;opacity:0;cursor:pointer" onchange="TradeEntryUploadDecisionScreenshot(this.files[0])" />
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="32" height="32" style="color:var(--text-muted);margin:0 auto var(--sp-2)"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
              <p style="font-size:0.85rem;color:var(--text);font-weight:600">Tap to upload or paste image here</p>
              <p style="font-size:0.75rem;color:var(--text-disabled);margin-top:4px">Device gallery or clipboard</p>
            </div>
          `}
        </div>
      </div>

      <div class="card mb-4" style="${currentTrade.decisionType==='ignored' ? 'opacity:0.6;' : ''}">
        <div class="card-header"><span class="section-title" style="margin:0">Instrument</span></div>
        <div class="card-body">
          <div class="form-group">
            <label class="form-label">Market Type</label>
            <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:var(--sp-2)">
              ${INSTRUMENT_TYPES.map(t => `
                <div class="direction-card ${t} ${currentTrade.instrumentType===t?'selected':''}" style="padding:var(--sp-3) var(--sp-1);font-size:0.75rem;" onclick="TradeEntrySetField('instrumentType','${t}')">
                  <div class="direction-icon" style="font-size:1.2rem">${App.getCategoryIcon(t)}</div>
                  <div style="font-weight:700;font-size:0.7rem">${t.toUpperCase()}</div>
                </div>
              `).join('')}
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">Symbol / Instrument</label>
            <input class="form-input" id="tradeInstrument" value="${App.esc(currentTrade.instrument)}" placeholder="e.g. BTCUSD, EURUSD, AAPL" />
          </div>
        </div>
      </div>

      <div class="card mb-4">
        <div class="card-header"><span class="section-title" style="margin:0">Direction</span></div>
        <div class="card-body">
          <div class="direction-selector">
            <div class="direction-card long ${currentTrade.direction==='long'?'selected':''}" onclick="TradeEntrySetField('direction','long')">
              <div class="direction-icon">📈</div>
              <div class="direction-label" style="color:var(--green)">LONG</div>
              <div class="direction-desc">Buy / Bullish</div>
            </div>
            <div class="direction-card short ${currentTrade.direction==='short'?'selected':''}" onclick="TradeEntrySetField('direction','short')">
              <div class="direction-icon">📉</div>
              <div class="direction-label" style="color:var(--red)">SHORT</div>
              <div class="direction-desc">Sell / Bearish</div>
            </div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header"><span class="section-title" style="margin:0">Time & Timeframe</span></div>
        <div class="card-body">
          <div class="form-row">
            <div class="form-group" style="margin:0; flex:1">
              <label class="form-label" style="display:flex;align-items:center;gap:4px">
                <svg viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" stroke-width="2" width="14" height="14"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                Entry Time
              </label>
              <input class="form-input" id="tradeEntryTime" type="datetime-local" value="${toLocalDatetime(currentTrade.entryTime)}" style="width:100%;font-family:var(--font-mono);font-size:0.85rem;" />
            </div>
            <div class="form-group" style="margin:0; flex:1">
              <label class="form-label" style="display:flex;align-items:center;gap:4px">
                <svg viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" stroke-width="2" width="14" height="14"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                Exit Time
              </label>
              <input class="form-input" id="tradeExitTime" type="datetime-local" value="${toLocalDatetime(currentTrade.exitTime)}" style="width:100%;font-family:var(--font-mono);font-size:0.85rem;" />
            </div>
          </div>
          <div class="form-group mt-3">
            <label class="form-label">Entry Timeframe</label>
            <div style="display:flex;flex-wrap:wrap;gap:var(--sp-2)">
              ${TIMEFRAMES.map(tf => `
                <div class="segmented-btn ${currentTrade.timeframe===tf?'active':''}" style="border:1.5px solid var(--border);border-radius:var(--radius-xs);min-width:40px" onclick="TradeEntrySetField('timeframe','${tf}')">
                  ${tf}
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  /* ── Step 2: Execution ── */
  function renderStepExec() {
    // Only show execution fields for taken trades
    if (currentTrade.decisionType !== 'taken') {
      const isIgnored = currentTrade.decisionType === 'ignored';
      return `
        <div class="card" style="border: 1px dashed var(--border); background: var(--bg-elevated);">
          <div class="card-body" style="text-align:center; padding: var(--sp-6) var(--sp-4);">
            <div style="font-size:2rem; margin-bottom: var(--sp-3);">${isIgnored ? '🚫' : '⏭️'}</div>
            <div style="font-size:1rem; font-weight:700; color:var(--text); margin-bottom:var(--sp-2);">
              ${isIgnored ? 'No Execution Data' : 'Trade Was Not Taken'}
            </div>
            <div style="font-size:0.83rem; color:var(--text-muted); line-height:1.6; max-width:280px; margin:0 auto;">
              ${isIgnored
                ? 'Execution fields are not applicable for intentionally skipped trades. Continue to record your setup and reasoning.'
                : 'Execution fields are not applicable for missed trades. Continue to document your setup analysis and reasoning.'}
            </div>
            <div style="margin-top:var(--sp-4); padding:var(--sp-2) var(--sp-3); background:var(--bg); border-radius:var(--radius-sm); display:inline-block;">
              <span style="font-size:0.75rem; color:var(--text-muted); font-weight:600;">Decision Type: </span>
              <span style="font-size:0.75rem; font-weight:700; color:var(--accent); text-transform:capitalize;">${currentTrade.decisionType}</span>
            </div>
          </div>
        </div>
      `;
    }

    const hasExit = currentTrade.exitPrice && currentTrade.exitPrice !== '';
    const rr = currentTrade.rr;
    const actualPnl = currentTrade.pnl;
    const projPnl = !hasExit ? App.calcPnL(currentTrade.entry, currentTrade.target, currentTrade.quantity, currentTrade.direction) : null;
    const displayPnl = hasExit ? actualPnl : projPnl;

    const rm = currentTrade.rMultiple;
    const projRm = !hasExit && projPnl != null ? App.calcRMultiple(projPnl, currentTrade.entry, currentTrade.stopLoss, currentTrade.quantity, currentTrade.direction) : null;
    const displayRm = hasExit ? rm : projRm;

    return `
      <div class="card mb-4">
        <div class="card-header"><span class="section-title" style="margin:0">Price Levels</span></div>
        <div class="card-body">
          <div class="form-row">
            <div class="form-group" style="margin:0">
              <label class="form-label">Entry Price</label>
              <div class="input-prefix"><span class="prefix-symbol">$</span><input class="form-input" id="tradeEntry" type="number" step="any" value="${App.esc(currentTrade.entry)}" placeholder="0.00" oninput="TradeEntryCalc()" /></div>
            </div>
            <div class="form-group" style="margin:0">
              <label class="form-label">Stop Loss</label>
              <div class="input-prefix"><span class="prefix-symbol">$</span><input class="form-input" id="tradeSL" type="number" step="any" value="${App.esc(currentTrade.stopLoss)}" placeholder="0.00" oninput="TradeEntryCalc()" /></div>
            </div>
          </div>
          <div class="form-row mt-3">
            <div class="form-group" style="margin:0">
              <label class="form-label">Target Price</label>
              <div class="input-prefix"><span class="prefix-symbol">$</span><input class="form-input" id="tradeTarget" type="number" step="any" value="${App.esc(currentTrade.target)}" placeholder="0.00" oninput="TradeEntryCalc()" /></div>
            </div>
            <div class="form-group" style="margin:0">
              <label class="form-label">Exit Price (actual)</label>
              <div class="input-prefix"><span class="prefix-symbol">$</span><input class="form-input" id="tradeExitPrice" type="number" step="any" value="${App.esc(currentTrade.exitPrice)}" placeholder="0.00" oninput="TradeEntryCalc()" /></div>
            </div>
          </div>
        </div>
      </div>

      <div class="card mb-4">
        <div class="card-header"><span class="section-title" style="margin:0">Position Size</span></div>
        <div class="card-body">
          <div class="form-row">
            <div class="form-group" style="margin:0">
              <label class="form-label">Quantity / Lots</label>
              <input class="form-input" id="tradeQty" type="number" step="any" value="${App.esc(currentTrade.quantity)}" placeholder="0" oninput="TradeEntryCalc()" />
            </div>
            <div class="form-group" style="margin:0">
              <label class="form-label">Risk %</label>
              <div class="input-prefix"><input class="form-input" id="tradeRiskPct" type="number" step="any" value="${App.esc(currentTrade.riskPercent)}" placeholder="1.0" oninput="TradeEntryCalc()" /><span class="prefix-symbol" style="left:auto;right:11px">%</span></div>
            </div>
          </div>
        </div>
      </div>

      <!-- Auto Calcs -->
      <div class="card">
        <div class="card-header">
          <span class="section-title" style="margin:0">📊 Auto Calculations</span>
          <span style="font-size:0.72rem;color:var(--text-muted)">Updates instantly</span>
        </div>
        <div class="card-body">
          <div class="calc-results-grid" id="calcResults">
            ${renderCalcResult('Risk/Reward', rr != null ? `1:${rr}` : '—', rr >= 2 ? 'text-green' : rr != null ? 'text-orange' : 'text-muted')}
            ${renderCalcResult(hasExit ? 'Actual P&L' : 'Proj. P&L', displayPnl != null ? App.formatCurrency(displayPnl) : '—', App.pnlClass(displayPnl))}
            ${renderCalcResult(hasExit ? 'Actual R' : 'Proj. R', displayRm != null ? (displayRm>0?'+':'')+displayRm+'R' : '—', displayRm>0?'text-green':displayRm<0?'text-red':'text-muted')}
            ${renderCalcResult('Duration', calcDuration(currentTrade.entryTime, currentTrade.exitTime), 'text-accent')}
          </div>
        </div>
      </div>
    `;
  }

  function renderCalcResult(label, value, colorClass) {
    return `
      <div class="calc-box">
        <div>
          <div class="calc-label">${label}</div>
          <div class="calc-value ${colorClass}">${value}</div>
        </div>
      </div>
    `;
  }

  /* ── Step 3: Setup ── */
  function renderStepSetup() {
    const SETUP_TYPES = ['Breakout', 'Pullback', 'Reversal', 'Range Play', 'Continuation', 'Elliott Wave', 'Harmonic', 'Gap Fill', 'VWAP Reclaim', 'FVG Play', 'BoS Entry', 'ChoCH Entry', 'HTF Retest', 'Other'];
    const HTF_BIAS = ['Bullish', 'Bearish', 'Neutral', 'Undefined'];

    return `
      <div class="card mb-4">
        <div class="card-header"><span class="section-title" style="margin:0">Setup Details</span></div>
        <div class="card-body">
          <div class="form-group">
            <label class="form-label">Setup Type</label>
            <select class="form-select" id="tradeSetupType">
              <option value="">Select setup type...</option>
              ${SETUP_TYPES.map(s => `<option ${currentTrade.setupType===s?'selected':''}>${App.esc(s)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Playbook Name</label>
            <input class="form-input" id="tradePlaybook" value="${App.esc(currentTrade.playbookName)}" placeholder="e.g. London Breakout, HTF BoS, FVG Fill..." />
          </div>
        </div>
      </div>

      <div class="card mb-4">
        <div class="card-header"><span class="section-title" style="margin:0">Context & Regime</span></div>
        <div class="card-body">
          <div class="form-group">
            <label class="form-label">Higher Timeframe Bias</label>
            <div class="segmented">
              ${HTF_BIAS.map(b => `
                <div class="segmented-btn ${currentTrade.htfBias===b.toLowerCase()?'active '+(b==='Bullish'?'bull':b==='Bearish'?'bear':''):''}" onclick="TradeEntrySetField('htfBias','${b.toLowerCase()}')">${b}</div>
              `).join('')}
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">Entry Timeframe Context</label>
            <input class="form-input" id="tradeEntryTF" value="${App.esc(currentTrade.entryTimeframe)}" placeholder="e.g. 15m structure, 1H consolidation break..." />
          </div>
          <div class="form-group">
            <label class="form-label">Market Regime</label>
            <div class="segmented">
              ${MARKET_REGIMES.map(r => `
                <div class="segmented-btn ${currentTrade.marketRegime===r?'active':''}" onclick="TradeEntrySetField('marketRegime','${r}')">${r.charAt(0).toUpperCase()+r.slice(1)}</div>
              `).join('')}
            </div>
          </div>
        </div>
      </div>

      <div class="card mb-4">
        <div class="card-header"><span class="section-title" style="margin:0">Conviction</span></div>
        <div class="card-body">
          <div class="form-group" style="margin:0">
            <label class="form-label" style="display:flex; justify-content:space-between; align-items:center;">
              Personal Confidence
            </label>
            <div class="segmented">
              <div class="segmented-btn ${currentTrade.confidenceLevel==='Low'?'active text-red':''}" style="border:1px solid transparent; ${currentTrade.confidenceLevel==='Low'?'border-color:var(--red);background:rgba(239,68,68,0.1)':''}" onclick="TradeEntrySetField('confidenceLevel','Low')">Low</div>
              <div class="segmented-btn ${currentTrade.confidenceLevel==='Medium'?'active text-orange':''}" style="border:1px solid transparent; ${currentTrade.confidenceLevel==='Medium'?'border-color:var(--orange);background:rgba(249,115,22,0.1)':''}" onclick="TradeEntrySetField('confidenceLevel','Medium')">Medium</div>
              <div class="segmented-btn ${currentTrade.confidenceLevel==='High'?'active text-green':''}" style="border:1px solid transparent; ${currentTrade.confidenceLevel==='High'?'border-color:var(--green);background:rgba(34,199,122,0.1)':''}" onclick="TradeEntrySetField('confidenceLevel','High')">High</div>
            </div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header"><span class="section-title" style="margin:0">Notes</span></div>
        <div class="card-body">
          <textarea class="form-textarea" id="tradeNotes" placeholder="Additional trade notes, observations, reasoning..." style="min-height:100px">${App.esc(currentTrade.notes)}</textarea>
        </div>
      </div>
    `;
  }

  /* ── Event binding per step ── */
  let pasteHandler = null;

  function bindStepEvents(stepId) {
    const debouncedSave = App.debounce(saveDraftSilent, 600);

    // Global paste handler for screenshot step
    if (pasteHandler) {
      document.removeEventListener('paste', pasteHandler);
      pasteHandler = null;
    }
    if (stepId === 'basic') {
      pasteHandler = e => {
        const items = (e.clipboardData || e.originalEvent?.clipboardData)?.items;
        if (!items) return;
        for (let item of items) {
          if (item.type.indexOf('image/') === 0) {
            const file = item.getAsFile();
            if (window.TradeEntryUploadDecisionScreenshot) {
              window.TradeEntryUploadDecisionScreenshot(file);
            }
            e.preventDefault();
            break;
          }
        }
      };
      document.addEventListener('paste', pasteHandler);
    }

    switch (stepId) {
      case 'basic':
        bindInput('tradeInstrument', 'instrument', debouncedSave);
        bindDatetime('tradeEntryTime', 'entryTime', debouncedSave);
        bindDatetime('tradeExitTime', 'exitTime', debouncedSave);
        break;
      case 'exec':
        // Inputs bound via inline oninput="TradeEntryCalc()"
        break;
      case 'setup':
        bindSelect('tradeSetupType', 'setupType', debouncedSave);
        bindInput('tradePlaybook', 'playbookName', debouncedSave);
        bindInput('tradeEntryTF', 'entryTimeframe', debouncedSave);
        bindTextarea('tradeNotes', 'notes', debouncedSave);
        break;
      case 'checklist':
        Checklist.bindEvents(currentTrade, debouncedSave);
        break;
      case 'behavior':
        BehavioralTags.bindEvents(currentTrade, debouncedSave);
        break;
      case 'emotion':
        Emotional.bindEvents(currentTrade, debouncedSave);
        break;
      case 'plan':
        PlanReality.bindEvents(currentTrade, debouncedSave);
        break;
      case 'media':
        Media.bindEvents(currentTrade, debouncedSave);
        break;
    }
  }

  function bindInput(elId, field, cb) {
    const el = document.getElementById(elId);
    if (!el) return;
    el.addEventListener('input', () => { currentTrade[field] = el.value; cb(); });
  }
  function bindSelect(elId, field, cb) {
    const el = document.getElementById(elId);
    if (!el) return;
    el.addEventListener('change', () => { currentTrade[field] = el.value; cb(); });
  }
  function bindTextarea(elId, field, cb) {
    const el = document.getElementById(elId);
    if (!el) return;
    el.addEventListener('input', () => { currentTrade[field] = el.value; cb(); });
  }
  function bindDatetime(elId, field, cb) {
    const el = document.getElementById(elId);
    if (!el) return;
    el.addEventListener('change', () => {
      currentTrade[field] = el.value ? new Date(el.value).toISOString() : null;
      cb();
    });
  }

  /* ── Calculations ── */
  window.TradeEntryCalc = function() {
    // Read values
    currentTrade.entry      = document.getElementById('tradeEntry')?.value || '';
    currentTrade.stopLoss   = document.getElementById('tradeSL')?.value || '';
    currentTrade.target     = document.getElementById('tradeTarget')?.value || '';
    currentTrade.exitPrice  = document.getElementById('tradeExitPrice')?.value || '';
    currentTrade.quantity   = document.getElementById('tradeQty')?.value || '';
    currentTrade.riskPercent= document.getElementById('tradeRiskPct')?.value || '';

    // Recalculate
    const rr  = App.calcRR(currentTrade.entry, currentTrade.stopLoss, currentTrade.target, currentTrade.direction);
    
    const hasExit = currentTrade.exitPrice && currentTrade.exitPrice !== '';
    const actualPnl = hasExit ? App.calcPnL(currentTrade.entry, currentTrade.exitPrice, currentTrade.quantity, currentTrade.direction) : null;
    const projPnl = !hasExit ? App.calcPnL(currentTrade.entry, currentTrade.target, currentTrade.quantity, currentTrade.direction) : null;
    const displayPnl = hasExit ? actualPnl : projPnl;

    const rm = actualPnl != null ? App.calcRMultiple(actualPnl, currentTrade.entry, currentTrade.stopLoss, currentTrade.quantity, currentTrade.direction) : null;
    const projRm = !hasExit && projPnl != null ? App.calcRMultiple(projPnl, currentTrade.entry, currentTrade.stopLoss, currentTrade.quantity, currentTrade.direction) : null;
    const displayRm = hasExit ? rm : projRm;

    currentTrade.rr = rr;
    currentTrade.pnl = actualPnl;
    currentTrade.rMultiple = rm;

    // Update calc display
    const calcEl = document.getElementById('calcResults');
    if (calcEl) {
      calcEl.innerHTML =
        renderCalcResult('Risk/Reward', rr != null ? `1:${rr}` : '—', rr >= 2 ? 'text-green' : rr != null ? 'text-orange' : 'text-muted') +
        renderCalcResult(hasExit ? 'Actual P&L' : 'Proj. P&L', displayPnl != null ? App.formatCurrency(displayPnl) : '—', App.pnlClass(displayPnl)) +
        renderCalcResult(hasExit ? 'Actual R' : 'Proj. R', displayRm != null ? (displayRm>0?'+':'')+displayRm+'R' : '—', displayRm>0?'text-green':displayRm<0?'text-red':'text-muted') +
        renderCalcResult('Duration', calcDuration(currentTrade.entryTime, currentTrade.exitTime), 'text-accent');
    }
    saveDraftSilent();
  };

  function calcDuration(entry, exit) {
    if (!entry || !exit) return '—';
    const ms = new Date(exit) - new Date(entry);
    if (ms < 0) return '—';
    const h = Math.floor(ms / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    if (h > 0) return `${h}h ${m}m`;
    return `${m}m`;
  }

  /* ── Navigation ── */
  window.TradeEntryGoStep = function(step) {
    collectCurrentStep();
    currentStep = step;
    renderStep(step);
  };

  window.TradeEntryNext = function() {
    collectCurrentStep();
    if (currentStep < STEPS.length - 1) {
      currentStep++;
      renderStep(currentStep);
    } else {
      saveTrade();
    }
  };

  window.TradeEntryPrev = function() {
    collectCurrentStep();
    if (currentStep > 0) {
      currentStep--;
      renderStep(currentStep);
    }
  };

  window.TradeEntrySetField = function(field, value) {
    currentTrade[field] = value;
    saveDraftSilent();
    // Re-render current step to update UI selections
    renderStep(currentStep);
  };

  window.TradeEntrySaveDraft = function() {
    collectCurrentStep();
    saveDraftSilent();
    App.toast('Draft saved', 'success');
  };

  window.TradeEntryUploadDecisionScreenshot = function(file) {
    if (!file) return;
    const maxSize = 1.5 * 1024 * 1024;
    if (file.size > maxSize) {
      App.toast('Image too large. Max 1.5MB.', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = e => {
      currentTrade.decisionScreenshot = e.target.result;
      saveDraftSilent();
      App.toast('Screenshot attached', 'success');
      if (currentStep === 0) renderStep(0);
    };
    reader.readAsDataURL(file);
  };

  window.TradeEntryClearDecisionScreenshot = function() {
    currentTrade.decisionScreenshot = null;
    saveDraftSilent();
    App.toast('Screenshot removed', 'info');
    if (currentStep === 0) renderStep(0);
  };

  window.TradeEntryAnalyzeDecision = function() {
    const container = document.getElementById('decisionResultContainer');
    const btn = document.getElementById('analyzeDecisionBtn');
    if (!container) return;
    
    collectCurrentStep(); // ensure current inputs are captured
    
    // Evaluate checklist progress if available
    if (typeof Checklist !== 'undefined' && Checklist.calcProgress) {
        Checklist.calcProgress(currentTrade);
    }
    
    // 1. Fetch form inputs
    const conf = currentTrade.confidenceLevel || 'Medium'; // Default to medium if not selected
    const rr = parseFloat(currentTrade.rr) || 0;
    const checks = Object.values(currentTrade.checklist || {}).filter(Boolean).length;
    const regime = currentTrade.marketRegime || '';
    const setupType = currentTrade.setupType || '';
    const strongSetups = ['Breakout', 'Pullback', 'HTF Retest', 'BoS Entry', 'ChoCH Entry', 'Reversal', 'Continuation'];

    // 2. Score Calculation
    let confScore = conf === 'High' ? 8 : (conf === 'Low' ? 2 : 5);
    
    let rrScore = 2;
    if (rr >= 3) rrScore = 8;
    else if (rr >= 1.5) rrScore = 6;
    
    let checkScore = 2;
    if (checks >= 4) checkScore = 8;
    else if (checks >= 2) checkScore = 5;

    let marketScore = 0;
    if (regime === 'trending') marketScore = 2;
    else if (regime === 'choppy' || regime === 'ranging') marketScore = -1;

    let setupTypeScore = 0;
    if (strongSetups.includes(setupType)) setupTypeScore = 2;

    // Normalize to 0-10
    const rawScore = confScore + rrScore + checkScore + marketScore + setupTypeScore;
    const maxRaw = 28; // 8+8+8+2+2
    let normalized = (rawScore / maxRaw) * 10;
    if (normalized > 10) normalized = 10;
    if (normalized < 0) normalized = 0;
    const finalScoreStr = normalized.toFixed(1);

    // UX Mapping
    let setupQuality = 'Low';
    if (normalized >= 7) setupQuality = 'High';
    else if (normalized >= 5) setupQuality = 'Medium';

    let riskCondition = 'Poor';
    if (rrScore >= 8) riskCondition = 'Favorable';
    else if (rrScore >= 6) riskCondition = 'Acceptable';

    let clarity = 'Low';
    if (checkScore >= 8 && confScore >= 5) clarity = 'Clear';
    else if (checkScore >= 5 || marketScore >= 2) clarity = 'Mixed';

    // 3. Map Score to Suggested Decision
    let decision = 'Avoid Trade';
    let decisionColor = 'var(--red)';
    let decisionBg = 'rgba(239, 68, 68, 0.08)';
    let explanation = '';

    if (normalized >= 7.5) {
      decision = 'Take Trade';
      decisionColor = 'var(--green)';
      decisionBg = 'rgba(34, 199, 122, 0.08)';
      explanation = `Strong expected outcome driven by ${rrScore>=6?'favorable risk-reward':'solid confidence'} and ${checkScore>=5?'multiple confirmations':'clear setups'}. Market conditions are supportive enough to justify the risk.`;
    } else if (normalized >= 5) {
      decision = 'Wait for Better Confirmation';
      decisionColor = 'var(--orange)';
      decisionBg = 'rgba(247, 146, 74, 0.08)';
      explanation = `Average setup quality. While there are some valid reasons to enter (${rrScore>=6?'good RR':'decent confidence'}), missing confirmations or suboptimal market context means patience could yield a better entry.`;
    } else {
      decision = 'Avoid Trade';
      decisionColor = 'var(--red)';
      decisionBg = 'rgba(239, 68, 68, 0.08)';
      explanation = `Low probability combination of ${rrScore<=2?'poor risk-reward':'low confidence'}, minimal confirmations, and unsupportive context. Capital preservation is strongly recommended here.`;
    }

    // Overrides for UX visibility
    container.style.display = 'block';
    if (btn) {
      btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16" style="margin-right:6px;vertical-align:middle"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg><span style="vertical-align:middle">Re-Analyze Decision</span>`;
      btn.style.background = 'transparent';
      btn.style.border = '1px dashed var(--accent)';
      btn.style.color = 'var(--text-muted)';
    }

    container.innerHTML = `
      <div class="card" style="background: ${decisionBg}; border: 1px solid ${decisionColor}; border-radius: var(--radius-md);">
        <div class="card-body" style="padding:var(--sp-4);">
          <div style="text-align:center; margin-bottom:var(--sp-4);">
            <div style="font-size:0.75rem; color:var(--text-muted); text-transform:uppercase; font-weight:700; letter-spacing:1px; margin-bottom:4px">Suggested Decision</div>
            <div style="font-size:1.8rem; font-weight:800; color:${decisionColor};">${decision}</div>
            <div style="font-size:1.1rem; font-weight:700; margin-top:8px; color:var(--text); font-family:var(--font-mono)">
              Score: <span style="color:${decisionColor}">${finalScoreStr}</span> <span style="opacity:0.6">/ 10</span>
            </div>
          </div>
          
          <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:var(--sp-2); margin-bottom:var(--sp-4); text-align:center;">
            <div style="background:var(--bg-elevated); padding:var(--sp-2) 4px; border-radius:var(--radius-sm);">
              <div style="font-size:0.65rem; color:var(--text-muted); text-transform:uppercase; font-weight:600; margin-bottom:4px;">Setup Quality</div>
              <div style="font-size:0.85rem; font-weight:700; color:var(--text);">${setupQuality}</div>
            </div>
            <div style="background:var(--bg-elevated); padding:var(--sp-2) 4px; border-radius:var(--radius-sm);">
              <div style="font-size:0.65rem; color:var(--text-muted); text-transform:uppercase; font-weight:600; margin-bottom:4px;">Risk Condition</div>
              <div style="font-size:0.85rem; font-weight:700; color:var(--text);">${riskCondition}</div>
            </div>
            <div style="background:var(--bg-elevated); padding:var(--sp-2) 4px; border-radius:var(--radius-sm);">
              <div style="font-size:0.65rem; color:var(--text-muted); text-transform:uppercase; font-weight:600; margin-bottom:4px;">Clarity</div>
              <div style="font-size:0.85rem; font-weight:700; color:var(--text);">${clarity}</div>
            </div>
          </div>
          
          <div style="font-size:0.85rem; color:var(--text); line-height:1.5; padding-top:var(--sp-3); border-top:1px solid rgba(255,255,255,0.05);">
            <strong style="color:${decisionColor}">Why this score?</strong><br/>
            ${explanation}
          </div>
        </div>
      </div>
    `;
    
    // Smooth scroll
    setTimeout(() => {
      container.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 50);
  };

  function collectCurrentStep() {
    switch (STEPS[currentStep]?.id) {
      case 'basic':
        currentTrade.instrument = document.getElementById('tradeInstrument')?.value || currentTrade.instrument;
        const et = document.getElementById('tradeEntryTime')?.value;
        if (et) currentTrade.entryTime = new Date(et).toISOString();
        const ext = document.getElementById('tradeExitTime')?.value;
        if (ext) currentTrade.exitTime = new Date(ext).toISOString();
        break;
      case 'exec':
        currentTrade.entry      = document.getElementById('tradeEntry')?.value || currentTrade.entry;
        currentTrade.stopLoss   = document.getElementById('tradeSL')?.value || currentTrade.stopLoss;
        currentTrade.target     = document.getElementById('tradeTarget')?.value || currentTrade.target;
        currentTrade.exitPrice  = document.getElementById('tradeExitPrice')?.value || currentTrade.exitPrice;
        currentTrade.quantity   = document.getElementById('tradeQty')?.value || currentTrade.quantity;
        currentTrade.riskPercent= document.getElementById('tradeRiskPct')?.value || currentTrade.riskPercent;
        break;
      case 'setup':
        currentTrade.setupType      = document.getElementById('tradeSetupType')?.value || currentTrade.setupType;
        currentTrade.playbookName   = document.getElementById('tradePlaybook')?.value || currentTrade.playbookName;
        currentTrade.entryTimeframe = document.getElementById('tradeEntryTF')?.value || currentTrade.entryTimeframe;
        currentTrade.notes          = document.getElementById('tradeNotes')?.value || currentTrade.notes;
        break;
      case 'plan':
        PlanReality.collect(currentTrade);
        break;
    }
  }

  function saveDraftSilent() {
    if (!isEditMode) Storage.draft.saveTrade(currentTrade);
    updateLiveEvaluator();
  }

  function updateLiveEvaluator() {
    // Disabled in favor of the manual Decision Intelligence layer during entry flow
    return;
    const container = document.getElementById('liveEvaluatorContainer');
    if (!container) return;
    
    if (typeof TradeEvaluator === 'undefined') return;

    let scanDate = currentTrade.entryTime ? currentTrade.entryTime.slice(0, 10) : '';
    let scanObj = null;
    if (scanDate && typeof Storage !== 'undefined') scanObj = Storage.scans.getAll().find(s => s.date === scanDate) || null;

    const evaluation = TradeEvaluator.evaluateTrade(currentTrade, scanObj);
    
    // Graceful partial or missing state
    if (evaluation.confidence === 'None' || evaluation.verdict === 'Incomplete Data') {
      container.innerHTML = `
        <div class="card mb-4" style="background:var(--bg-elevated);border-left:3px solid var(--border);">
          <div class="card-body" style="padding:var(--sp-2) var(--sp-3)">
            <div style="font-size:0.8rem;color:var(--text-muted);display:flex;align-items:center;gap:8px;font-weight:600">
              <i>🤖</i> <span>Waiting for more context to evaluate...</span>
            </div>
          </div>
        </div>
      `;
      return;
    }

    const colorClass = evaluation.score >= 85 ? 'text-green' : evaluation.score >= 70 ? 'text-accent' : evaluation.score >= 55 ? 'text-yellow' : 'text-red';
    const bgClass = evaluation.score >= 85 ? 'rgba(34, 199, 122, 0.08)' : evaluation.score >= 70 ? 'rgba(61, 142, 248, 0.08)' : evaluation.score >= 55 ? 'rgba(247, 146, 74, 0.08)' : 'rgba(239, 68, 68, 0.08)';
    const bdClass = evaluation.score >= 85 ? 'var(--green)' : evaluation.score >= 70 ? 'var(--accent)' : evaluation.score >= 55 ? 'var(--yellow)' : 'var(--red)';

    container.innerHTML = `
      <div class="card mb-4" style="background:${bgClass}; border-left: 3px solid ${bdClass}; transition: all 0.3s ease;">
        <div class="card-body" style="padding:var(--sp-3)">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:var(--sp-3)">
            <div style="flex:1">
              <div style="font-size:0.75rem;font-weight:700;text-transform:uppercase;color:var(--text-muted);margin-bottom:2px">Live Trade Quality</div>
              <div style="font-size:1.1rem;font-weight:800;display:flex;align-items:baseline;gap:6px" class="${colorClass}">
                ${evaluation.verdict} 
                <span style="font-size:0.9rem;font-weight:700;opacity:0.8;font-family:var(--font-mono)">(${evaluation.score}/100)</span>
              </div>
              <div style="font-size:0.85rem;font-weight:600;margin-top:var(--sp-2);line-height:1.4">💡 ${App.esc(evaluation.suggestion)}</div>
            </div>
          </div>
          
          <div class="collapse-header" style="padding:var(--sp-3) 0 0 0; border:none; background:transparent; font-size:0.75rem; margin-top:var(--sp-2); cursor:pointer">
            <span style="color:${bdClass};font-weight:600">View reasoning & warnings</span>
            <svg class="collapse-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><polyline points="6 9 12 15 18 9"/></svg>
          </div>
          <div class="collapse-body">
            <div style="margin-top:var(--sp-2)">
              ${evaluation.reasons.length ? `
                <div style="font-size:0.75rem;color:var(--green);font-weight:600;margin-bottom:2px">Strengths</div>
                <ul style="font-size:0.75rem;padding-left:1.2rem;margin-bottom:var(--sp-2);color:var(--text-muted)">
                  ${evaluation.reasons.slice(0, 4).map(r => `<li>${App.esc(r)}</li>`).join('')}
                  ${evaluation.reasons.length > 4 ? `<li>...and ${evaluation.reasons.length - 4} more</li>` : ''}
                </ul>
              ` : ''}
              ${evaluation.warnings.length ? `
                <div style="font-size:0.75rem;color:var(--red);font-weight:600;margin-bottom:2px">Risks</div>
                <ul style="font-size:0.75rem;padding-left:1.2rem;margin-bottom:0;color:var(--text-muted)">
                  ${evaluation.warnings.slice(0, 4).map(w => `<li>${App.esc(w)}</li>`).join('')}
                  ${evaluation.warnings.length > 4 ? `<li>...and ${evaluation.warnings.length - 4} more</li>` : ''}
                </ul>
              ` : ''}
            </div>
          </div>
        </div>
      </div>
    `;

    const collHeader = container.querySelector('.collapse-header');
    if (collHeader) {
      collHeader.addEventListener('click', () => {
        collHeader.classList.toggle('open');
        collHeader.nextElementSibling.classList.toggle('open');
      });
    }
  }

  function saveTrade() {
    collectCurrentStep();

    // Recalculate final values
    const rr  = App.calcRR(currentTrade.entry, currentTrade.stopLoss, currentTrade.target, currentTrade.direction);
    const hasExit = currentTrade.exitPrice && currentTrade.exitPrice !== '';
    const actualPnl = hasExit ? App.calcPnL(currentTrade.entry, currentTrade.exitPrice, currentTrade.quantity, currentTrade.direction) : null;
    const rm  = actualPnl != null ? App.calcRMultiple(actualPnl, currentTrade.entry, currentTrade.stopLoss, currentTrade.quantity, currentTrade.direction) : null;
    currentTrade.rr = rr;
    currentTrade.pnl = actualPnl;
    currentTrade.rMultiple = rm;

    if (isEditMode) {
      Storage.trades.update(currentTrade);
      App.toast('Trade updated successfully', 'success');
    } else {
      Storage.trades.add(currentTrade);
      Storage.draft.clearTrade();
      App.toast('Trade saved successfully! 🎯', 'success');
    }

    App.navigateTo('trade-detail', { id: currentTrade.id });
  }

  /* ── Trade Detail View ── */
  function renderDetail(id) {
    const el = document.getElementById('view-trade-detail');
    if (!el) return;

    if (!id) { App.navigateTo('trades'); return; }
    const trade = Storage.trades.getById(id);
    if (!trade) { App.toast('Trade not found', 'error'); App.navigateTo('trades'); return; }

    const isLocked = trade.status === 'completed';
    const hasPnl = trade.pnl != null;
    const pnlNum = parseFloat(trade.pnl) || 0;

    el.innerHTML = `
      <!-- Header -->
      <div style="display:flex;align-items:center;gap:var(--sp-3);margin-bottom:var(--sp-4)">
        <button class="icon-btn" onclick="App.navigateTo('trades')" title="Back">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><polyline points="15 18 9 12 15 6"/></svg>
        </button>
        <div style="flex:1">
          <div class="trade-detail-symbol">${App.esc(trade.instrument || '—')}</div>
          <div class="trade-detail-badges">
            <span class="badge ${trade.direction==='long'?'badge-green':'badge-red'}">${(trade.direction||'').toUpperCase()}</span>
            <span class="badge badge-muted">${App.getCategoryIcon(trade.instrumentType)} ${(trade.instrumentType||'').toUpperCase()}</span>
            ${isLocked ? `<span class="locked-badge"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="12" height="12"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg> COMPLETED</span>` : '<span class="badge badge-yellow">ACTIVE</span>'}
            ${trade.checklistPct >= 80 ? '<span class="aplus-marker">A+ Setup</span>' : ''}
          </div>
        </div>
        ${!isLocked ? `<button class="btn btn-ghost btn-sm" onclick="TradeEntry.editTrade('${App.esc(id)}')">✏️ Edit</button>` : ''}
      </div>

      <!-- P&L Hero — only for taken trades -->
      ${trade.decisionType !== 'missed' && trade.decisionType !== 'ignored' ? `
      <div class="card mb-4" style="background:linear-gradient(135deg,${!hasPnl?'#1a1c23,#121318':(pnlNum>=0?'#0d1f15,#0a2015':'#1f0d0d,#200a0a')})">
        <div class="card-padded">
          <div style="font-size:2rem;font-weight:800;font-family:var(--font-mono);color:${!hasPnl?'var(--text-muted)':(pnlNum>=0?'var(--green)':'var(--red)')}">${hasPnl ? App.pnlSign(pnlNum)+App.formatCurrency(pnlNum) : '—'}</div>
          <div style="display:flex;gap:var(--sp-4);margin-top:var(--sp-3);flex-wrap:wrap">
            ${trade.rr != null ? miniStat('Risk/Reward', `1:${trade.rr}`) : ''}
            ${trade.rMultiple != null ? miniStat('R-Multiple', (trade.rMultiple>0?'+':'')+trade.rMultiple+'R') : ''}
            ${miniStat('Entry', trade.entry ? App.formatCurrency(trade.entry) : '—')}
            ${miniStat('Exit', trade.exitPrice ? App.formatCurrency(trade.exitPrice) : '—')}
          </div>
        </div>
      </div>` : `
      <div class="card mb-4" style="background:var(--bg-elevated); border: 1px dashed var(--border);">
        <div class="card-padded" style="text-align:center; padding: var(--sp-4);">
          <div style="font-size:1.5rem; margin-bottom:var(--sp-2)">${trade.decisionType === 'ignored' ? '🚫' : '⏭️'}</div>
          <div style="font-weight:700; color:var(--text); margin-bottom:4px;">${trade.decisionType === 'ignored' ? 'Ignored Trade' : 'Missed Trade'}</div>
          <div style="font-size:0.8rem; color:var(--text-muted);">${trade.decisionType === 'ignored' ? 'Intentionally skipped — no execution data' : 'Wanted to take but did not — no execution data'}</div>
        </div>
      </div>`}

      <!-- Details accordion -->
      ${detailSection('🤖 Smart Evaluation', renderEvaluatorDetail(trade))}
      ${detailSection('📋 Trade Info', renderTradeInfo(trade))}
      ${detailSection('✅ Checklist', renderChecklistDetail(trade))}
      ${detailSection('🏷️ Behavioral Tags', renderTagsDetail(trade))}
      ${detailSection('💭 Emotions', renderEmotionsDetail(trade))}
      ${detailSection('📝 Plan vs Reality', renderPlanDetail(trade))}
      ${trade.decisionScreenshot || trade.preScreenshot || trade.postScreenshot || trade.markupImage || trade.audioNote ? detailSection('🖼️ Media', renderMediaDetail(trade)) : ''}

      <!-- Actions -->
      ${!isLocked ? `
        <div class="complete-btn-wrap mt-4">
          <div class="complete-warning">
            ⚠️ Once marked complete, this trade will be <strong>locked and read-only</strong>. All analytics will include this trade.
          </div>
          <button class="btn btn-success btn-full" onclick="TradeEntryComplete('${App.esc(id)}')">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" width="18" height="18"><polyline points="20 6 9 17 4 12"/></svg>
            Mark Trade as Complete
          </button>
        </div>
      ` : `
        <div style="margin-top:var(--sp-5);padding:var(--sp-3);background:var(--bg-elevated);border-radius:var(--radius-md);text-align:center;color:var(--text-muted);font-size:0.82rem">
          Completed on ${App.formatDateTime(trade.completedAt)}
        </div>
      `}

      <!-- Delete -->
      <div style="margin-top:var(--sp-4);text-align:center">
        <button class="btn btn-ghost btn-sm" style="color:var(--red)" onclick="TradeEntryDelete('${App.esc(id)}')">🗑 Delete Trade</button>
      </div>
    `;

    // Bind collapse headers
    el.querySelectorAll('.collapse-header').forEach(h => {
      h.addEventListener('click', () => {
        h.classList.toggle('open');
        const body = h.nextElementSibling;
        if (body) body.classList.toggle('open');
      });
    });
  }

  function miniStat(label, value) {
    return `<div><div style="font-size:0.68rem;color:rgba(255,255,255,0.5);font-weight:600;text-transform:uppercase;letter-spacing:.5px">${label}</div><div style="font-size:0.9rem;font-weight:700;font-family:var(--font-mono)">${value}</div></div>`;
  }

  function detailSection(title, content) {
    return `
      <div class="card mb-3">
        <div class="collapse-header open">
          <span class="section-title" style="margin:0">${title}</span>
          <svg class="collapse-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><polyline points="6 9 12 15 18 9"/></svg>
        </div>
        <div class="collapse-body open">
          <div class="card-body">${content}</div>
        </div>
      </div>
    `;
  }

  function renderEvaluatorDetail(t) {
    if (typeof TradeEvaluator === 'undefined') return '<p style="color:var(--text-muted);font-size:0.85rem">Evaluator module missing.</p>';
    
    // Find scan for the day (if any)
    let scanDate = t.entryTime ? t.entryTime.slice(0, 10) : '';
    let scanObj = null;
    if (scanDate && typeof Storage !== 'undefined') {
      scanObj = Storage.scans.getAll().find(s => s.date === scanDate) || null;
    }

    const evaluation = TradeEvaluator.evaluateTrade(t, scanObj);
    const colorClass = evaluation.score >= 85 ? 'text-green' : evaluation.score >= 70 ? 'text-accent' : evaluation.score >= 55 ? 'text-yellow' : 'text-red';
    
    return `
      <div style="display:flex;align-items:center;gap:var(--sp-4);margin-bottom:var(--sp-4);">
        <div class="win-rate-ring" style="width:60px;height:60px;flex-shrink:0;">
          <svg width="60" height="60" viewBox="0 0 90 90" style="position:absolute;top:0;left:0;">
            <circle class="ring-bg" cx="45" cy="45" r="38"></circle>
            <circle class="ring-fill ${evaluation.score>=70?'green':evaluation.score>=55?'yellow':'red'}" cx="45" cy="45" r="38" stroke-dasharray="${2 * Math.PI * 38 * (evaluation.score / 100)} ${2 * Math.PI * 38}" stroke-dashoffset="0"></circle>
          </svg>
          <div style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);font-size:1.3rem;font-weight:800;font-family:var(--font-mono)" class="${colorClass}">${evaluation.score}</div>
        </div>
        <div>
          <div style="font-size:1.2rem;font-weight:700" class="${colorClass}">${evaluation.verdict}</div>
          <div style="font-size:0.75rem;color:var(--text-muted)">Confidence: ${evaluation.confidence} • Engine: Rule-based</div>
        </div>
      </div>
      
      <p style="font-size:0.85rem;font-weight:600;margin-bottom:var(--sp-3);line-height:1.5;">💡 ${App.esc(evaluation.suggestion)}</p>
      
      ${evaluation.reasons.length ? `
        <p style="font-size:0.75rem;font-weight:700;color:var(--green);text-transform:uppercase;letter-spacing:.5px;margin-bottom:var(--sp-2)">Strengths</p>
        <ul style="font-size:0.8rem;color:var(--text-muted);padding-left:1.2rem;margin-bottom:var(--sp-3)">
          ${evaluation.reasons.map(r => `<li style="margin-bottom:4px">${App.esc(r)}</li>`).join('')}
        </ul>
      ` : ''}
      
      ${evaluation.warnings.length ? `
        <p style="font-size:0.75rem;font-weight:700;color:var(--red);text-transform:uppercase;letter-spacing:.5px;margin-bottom:var(--sp-2)">Weaknesses / Risks</p>
        <ul style="font-size:0.8rem;color:var(--text-muted);padding-left:1.2rem;margin-bottom:0">
          ${evaluation.warnings.map(w => `<li style="margin-bottom:4px">${App.esc(w)}</li>`).join('')}
        </ul>
      ` : ''}
    `;
  }

  function renderTradeInfo(t) {
    const decisionLabel = t.decisionType === 'missed' ? 'Missed Trade' : t.decisionType === 'ignored' ? 'Ignored Trade' : 'Taken Trade';
    const isTaken = !t.decisionType || t.decisionType === 'taken';
    
    const rows = [
      ['Decision', decisionLabel],
      ['Symbol', t.instrument || '—'],
      ['Type', t.instrumentType || '—'],
      ['Direction', t.direction || '—'],
      // Execution fields — only for taken trades
      ...(isTaken ? [
        ['Entry Price', t.entry ? '$'+t.entry : '—'],
        ['Stop Loss', t.stopLoss ? '$'+t.stopLoss : '—'],
        ['Target', t.target ? '$'+t.target : '—'],
        ['Exit Price', t.exitPrice ? '$'+t.exitPrice : '—'],
        ['Quantity', t.quantity || '—'],
        ['Risk %', t.riskPercent ? t.riskPercent+'%' : '—'],
      ] : []),
      ['Setup', t.setupType || '—'],
      ['Playbook', t.playbookName || '—'],
      ['HTF Bias', t.htfBias || '—'],
      ['Market Regime', t.marketRegime || '—'],
      ['Timeframe', t.timeframe || '—'],
      ['Entry Time', App.formatDateTime(t.entryTime)],
      ...(isTaken ? [['Exit Time', t.exitTime ? App.formatDateTime(t.exitTime) : '—']] : []),
    ];
    return rows.map(([k,v]) => `
      <div class="info-row">
        <span class="info-key">${k}</span>
        <span class="info-val">${App.esc(String(v))}</span>
      </div>
    `).join('');
  }

  function renderChecklistDetail(t) {
    const checked = Object.values(t.checklist || {}).filter(Boolean).length;
    const total = typeof Checklist !== 'undefined' ? Checklist.ITEMS.length : 22;
    const pct = t.checklistPct || 0;
    return `
      <div class="flex items-center justify-between mb-3">
        <span style="font-size:0.85rem;font-weight:600">${checked}/${total} items checked</span>
        <span class="badge ${pct>=80?'badge-blue':pct>=50?'badge-yellow':'badge-muted'}">${pct}%</span>
      </div>
      <div class="progress-bar-wrap">
        <div class="progress-bar ${pct>=80?'high':pct>=50?'medium':'low'}" style="width:${pct}%"></div>
      </div>
      ${pct >= 80 ? '<div class="aplus-marker mt-3" style="display:inline-flex">⚡ A+ Setup Criteria Met</div>' : ''}
    `;
  }

  function renderTagsDetail(t) {
    const neg = (t.negativeTags || []);
    const pos = (t.positiveTags || []);
    if (!neg.length && !pos.length) return '<p style="color:var(--text-muted);font-size:0.85rem">No behavioral tags logged</p>';
    return `
      ${neg.length ? `<div class="tag-list mb-3">${neg.map(tag=>`<span class="tag-item neg selected">${App.esc(tag)}</span>`).join('')}</div>` : ''}
      ${pos.length ? `<div class="tag-list">${pos.map(tag=>`<span class="tag-item pos selected">${App.esc(tag)}</span>`).join('')}</div>` : ''}
    `;
  }

  function renderEmotionsDetail(t) {
    const hasB = Array.isArray(t.emotionBefore) ? t.emotionBefore.length > 0 : !!t.emotionBefore;
    const hasD = Array.isArray(t.emotionDuring) ? t.emotionDuring.length > 0 : !!t.emotionDuring;
    const hasA = Array.isArray(t.emotionAfter)  ? t.emotionAfter.length > 0  : !!t.emotionAfter;

    if (!hasB && !hasD && !hasA) return '<p style="color:var(--text-muted);font-size:0.85rem">No emotions logged</p>';

    const fmt = val => Array.isArray(val) ? val.join(', ') : val;

    return `
      ${hasB ? `<div class="info-row"><span class="info-key">Before</span><span class="info-val">${App.esc(fmt(t.emotionBefore))}</span></div>` : ''}
      ${hasD ? `<div class="info-row"><span class="info-key">During</span><span class="info-val">${App.esc(fmt(t.emotionDuring))}</span></div>` : ''}
      ${hasA ? `<div class="info-row"><span class="info-key">After</span><span class="info-val">${App.esc(fmt(t.emotionAfter))}</span></div>` : ''}
    `;
  }

  function renderPlanDetail(t) {
    if (!t.originalPlan && !t.whatHappened) return '<p style="color:var(--text-muted);font-size:0.85rem">No plan logged</p>';
    return `
      ${t.originalPlan ? `<div class="mb-3"><div class="label mb-2">Original Plan</div><div style="font-size:0.85rem;background:var(--bg-elevated);border-radius:var(--radius-sm);padding:var(--sp-3);line-height:1.6">${App.esc(t.originalPlan)}</div></div>` : ''}
      ${t.whatHappened ? `<div class="mb-3"><div class="label mb-2">What Happened</div><div style="font-size:0.85rem;background:var(--bg-elevated);border-radius:var(--radius-sm);padding:var(--sp-3);line-height:1.6">${App.esc(t.whatHappened)}</div></div>` : ''}
      ${t.deviation != null ? `<div class="info-row"><span class="info-key">Deviation</span><span class="info-val ${t.deviation?'text-red':'text-green'}">${t.deviation?'YES':'NO'}</span></div>` : ''}
      ${t.deviation && t.deviationJustified != null ? `<div class="info-row"><span class="info-key">Justified</span><span class="info-val ${t.deviationJustified?'text-green':'text-orange'}">${t.deviationJustified?'YES':'NO'}</span></div>` : ''}
      ${t.planFollowedOutcome ? `<div class="mt-3"><div class="label mb-2">If Plan Was Followed</div><div style="font-size:0.85rem;background:var(--bg-elevated);border-radius:var(--radius-sm);padding:var(--sp-3);line-height:1.6">${App.esc(t.planFollowedOutcome)}</div></div>` : ''}
    `;
  }

  function renderMediaDetail(t) {
    return `
      <div style="display:flex;flex-direction:column;gap:var(--sp-3)">
        ${t.decisionScreenshot ? `<div><div class="label mb-2">Decision Screenshot</div><img src="${t.decisionScreenshot}" style="width:100%;border-radius:var(--radius-sm);max-height:200px;object-fit:cover" /></div>` : ''}
        ${t.preScreenshot ? `<div><div class="label mb-2">Pre-Trade Screenshot</div><img src="${t.preScreenshot}" style="width:100%;border-radius:var(--radius-sm);max-height:200px;object-fit:cover" /></div>` : ''}
        ${t.postScreenshot ? `<div><div class="label mb-2">Post-Trade Screenshot</div><img src="${t.postScreenshot}" style="width:100%;border-radius:var(--radius-sm);max-height:200px;object-fit:cover" /></div>` : ''}
        ${t.markupImage ? `<div><div class="label mb-2">Chart Markup</div><img src="${t.markupImage}" style="width:100%;border-radius:var(--radius-sm);max-height:200px;object-fit:cover" /></div>` : ''}
        ${t.audioNote ? `<div><div class="label mb-2">Audio Note</div><audio controls src="${t.audioNote}" style="width:100%"></audio></div>` : ''}
      </div>
    `;
  }

  /* ── Actions ── */
  window.TradeEntryComplete = function(id) {
    const trade = Storage.trades.getById(id);
    if (!trade) {
      App.toast('Trade not found.', 'error');
      return;
    }
    if (trade.status === 'completed') {
      App.toast('Already completed.', 'info');
      return;
    }
    const result = Storage.trades.complete(id);
    if (result) {
      App.toast('Trade marked as completed ✓', 'success');
      App.navigateTo('trades');
    } else {
      App.toast('Failed to complete trade.', 'error');
    }
  };

  window.TradeEntryDelete = function(id) {
    const removed = Storage.trades.remove(id);
    if (removed) {
      App.toast('Trade deleted.', 'warning');
    }
    App.navigateTo('trades');
  };

  function editTrade(id) {
    const trade = Storage.trades.getById(id);
    if (!trade) {
      App.toast('Trade not found', 'error');
      return;
    }
    App.navigateTo('trade-new', { id });
  }

  /* ── Helpers ── */
  function toLocalDatetime(iso) {
    if (!iso) return '';
    try {
      const d = new Date(iso);
      const offset = d.getTimezoneOffset();
      const local = new Date(d.getTime() - offset * 60000);
      return local.toISOString().slice(0, 16);
    } catch { return ''; }
  }

  // (renderCalcResult is defined above in file scope at line ~261)

  window.TradeEntry = { render, renderDetail, editTrade };
  return { render, renderDetail, editTrade };
})();
