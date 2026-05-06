/* ============================================================
   MISSED-TRADE.JS — Missed trade journal
   ============================================================ */

const MissedTrades = (() => {
  const EMOTIONS_LIST = ['Calm', 'Focused', 'Cautious', 'Anxious', 'Fearful', 'Hesitant', 'Overconfident', 'Distracted', 'FOMO', 'Uncertain'];
  const SETUP_TYPES   = ['Breakout', 'Pullback', 'Reversal', 'FVG', 'BoS', 'Harmonic', 'Range Play', 'Continuation', 'Other'];
  const WHY_MISSED    = ['Missed the entry signal', 'Was in another trade', 'Afraid of losing', 'Setup invalidated before entry', 'Screen time missed', 'Second-guessed setup', 'Risk too high', 'Did not see it', 'Other'];

  let addingNew = false;
  let draft = null;

  function render() {
    const el = document.getElementById('view-missed');
    if (!el) return;

    draft = Storage.draft.getMissed() || Storage.defaultMissed();
    const all = Storage.missed.getAll();

    el.innerHTML = `
      <div class="page-header">
        <div class="flex items-center justify-between">
          <div>
            <h1 class="page-title">Missed Trades</h1>
            <p class="page-subtitle">${all.length} missed trade${all.length!==1?'s':''} logged</p>
          </div>
          <button class="btn btn-primary btn-sm" onclick="MissedTradeNew()">+ Log Missed Trade</button>
        </div>
      </div>

      <!-- Form (hidden by default) -->
      <div id="missedForm" style="display:${addingNew?'block':'none'}">
        ${renderForm(draft)}
      </div>

      <!-- List -->
      <div id="missedList">
        ${all.length === 0 ? emptyState() : all.map(renderItem).join('')}
      </div>
    `;

    if (addingNew) bindFormEvents(draft);
  }

  function renderForm(item) {
    return `
      <div class="card mb-4">
        <div class="card-header">
          <span class="section-title" style="margin:0">Log Missed Trade</span>
          <button class="icon-btn" onclick="MissedTradeCancel()" title="Cancel">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        <div class="card-body">
          <div class="form-row mb-3">
            <div class="form-group" style="margin:0">
              <label class="form-label">Instrument</label>
              <input class="form-input" id="mtInstrument" value="${App.esc(item.instrument)}" placeholder="e.g. BTCUSD" />
            </div>
            <div class="form-group" style="margin:0">
              <label class="form-label">Setup Type</label>
              <select class="form-select" id="mtSetup">
                <option value="">Select...</option>
                ${SETUP_TYPES.map(s => `<option ${item.setupType===s?'selected':''}>${s}</option>`).join('')}
              </select>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Why Did You Miss It?</label>
            <select class="form-select" id="mtWhyMissed">
              <option value="">Select reason...</option>
              ${WHY_MISSED.map(w => `<option ${item.whyMissed===w?'selected':''}>${w}</option>`).join('')}
            </select>
          </div>

          <div class="form-group">
            <label class="form-label">Was It a Valid Setup?</label>
            <div class="segmented" style="max-width:180px">
              <div class="segmented-btn ${item.wasValid===true?'active yes':''}" onclick="MissedValidSet(true)">YES — Valid</div>
              <div class="segmented-btn ${item.wasValid===false?'active':''}" onclick="MissedValidSet(false)">NO — Invalid</div>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Emotion at That Time</label>
            <div class="tag-list" id="mtEmotionList">
              ${EMOTIONS_LIST.map(e => `
                <div class="emotion-chip neutral ${item.emotion===e?'selected':''}" style="cursor:pointer" onclick="MissedEmotionSelect('${App.esc(e)}')">
                  ${App.esc(e)}
                </div>
              `).join('')}
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Lesson Learned</label>
            <textarea class="form-textarea" id="mtLesson" placeholder="What would you do differently? What is the insight from missing this trade?">${App.esc(item.lesson)}</textarea>
          </div>

          <button class="btn btn-primary btn-full" onclick="MissedTradeSave()">Save Missed Trade</button>
        </div>
      </div>
    `;
  }

  function renderItem(item) {
    return `
      <div class="card mb-3">
        <div class="card-padded">
          <div class="flex items-center justify-between mb-3">
            <div>
              <div style="font-size:1rem;font-weight:700;font-family:var(--font-mono)">${App.esc(item.instrument || '—')}</div>
              <div style="font-size:0.75rem;color:var(--text-muted);margin-top:2px">${App.formatDate(item.createdAt)}</div>
            </div>
            <div class="flex gap-2 items-center">
              ${item.setupType ? `<span class="badge badge-blue">${App.esc(item.setupType)}</span>` : ''}
              ${item.wasValid === true ? '<span class="badge badge-green">VALID</span>' : item.wasValid === false ? '<span class="badge badge-muted">INVALID</span>' : ''}
              <button class="icon-btn" onclick="MissedTradeDelete('${App.esc(item.id)}')" title="Delete" style="width:30px;height:30px">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="15" height="15"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
              </button>
            </div>
          </div>
          ${item.whyMissed ? `<div class="info-row"><span class="info-key">Why Missed</span><span class="info-val">${App.esc(item.whyMissed)}</span></div>` : ''}
          ${item.emotion ? `<div class="info-row"><span class="info-key">Emotion</span><span class="info-val">${App.esc(item.emotion)}</span></div>` : ''}
          ${item.lesson ? `<div style="margin-top:var(--sp-3);padding:var(--sp-3);background:var(--bg-elevated);border-radius:var(--radius-sm);font-size:0.82rem;color:var(--text-secondary);line-height:1.5">${App.esc(item.lesson)}</div>` : ''}
        </div>
      </div>
    `;
  }

  function bindFormEvents(item) {
    const debouncedSave = App.debounce(() => Storage.draft.saveMissed(item), 600);

    document.getElementById('mtInstrument')?.addEventListener('input', function() { item.instrument = this.value; debouncedSave(); });
    document.getElementById('mtSetup')?.addEventListener('change', function() { item.setupType = this.value; debouncedSave(); });
    document.getElementById('mtWhyMissed')?.addEventListener('change', function() { item.whyMissed = this.value; debouncedSave(); });
    document.getElementById('mtLesson')?.addEventListener('input', function() { item.lesson = this.value; debouncedSave(); });
  }

  function emptyState() {
    return `
      <div class="empty-state">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="48" height="48"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
        <h3>No missed trades logged</h3>
        <p>Missed trade journaling helps you spot patterns in what you're avoiding</p>
      </div>
    `;
  }

  /* ── Global actions ── */
  window.MissedTradeNew = function() {
    addingNew = true;
    draft = Storage.draft.getMissed() || Storage.defaultMissed();
    render();
    document.getElementById('missedForm')?.scrollIntoView({ behavior: 'smooth' });
  };

  window.MissedTradeCancel = function() {
    addingNew = false;
    Storage.draft.clearMissed();
    render();
  };

  window.MissedTradeSave = function() {
    const item = draft;
    item.instrument = document.getElementById('mtInstrument')?.value || item.instrument;
    item.setupType  = document.getElementById('mtSetup')?.value || item.setupType;
    item.whyMissed  = document.getElementById('mtWhyMissed')?.value || item.whyMissed;
    item.lesson     = document.getElementById('mtLesson')?.value || item.lesson;

    if (!item.instrument) { App.toast('Please enter an instrument', 'warning'); return; }
    Storage.missed.add(item);
    Storage.draft.clearMissed();
    addingNew = false;
    App.toast('Missed trade logged', 'success');
    render();
  };

  window.MissedTradeDelete = function(id) {
    App.confirm('Delete Missed Trade', 'This will permanently delete this missed trade entry.', () => {
      Storage.missed.remove(id);
      App.toast('Deleted', 'info');
      render();
    }, '🗑️', true);
  };

  window.MissedValidSet = function(val) {
    draft.wasValid = val;
    document.querySelectorAll('#missedForm .segmented-btn').forEach(b => {
      b.classList.toggle('active', b.textContent.trim().startsWith('YES') ? val === true : val === false);
      b.classList.toggle('yes', b.textContent.trim().startsWith('YES') && val === true);
    });
    Storage.draft.saveMissed(draft);
  };

  window.MissedEmotionSelect = function(emo) {
    draft.emotion = (draft.emotion === emo) ? '' : emo;
    document.querySelectorAll('#mtEmotionList .emotion-chip').forEach(el => {
      el.classList.toggle('selected', el.textContent.trim() === draft.emotion);
    });
    Storage.draft.saveMissed(draft);
  };

  return { render };
})();
