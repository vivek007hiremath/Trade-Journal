/* ============================================================
   PLAN-REALITY.JS — Plan vs Reality section
   ============================================================ */

const PlanReality = (() => {
  function renderHTML(trade) {
    return `
      <div class="card mb-4">
        <div class="card-header">
          <div>
            <span class="section-title" style="margin:0">📝 Plan vs Reality</span>
            <div style="font-size:0.72rem;color:var(--text-muted);margin-top:2px">Did you trade what you planned?</div>
          </div>
        </div>
        <div class="card-body">
          <div class="form-group">
            <label class="form-label">Original Plan</label>
            <textarea class="form-textarea" id="prOriginalPlan" placeholder="What was your plan before entering the trade? Entry rules, targets, stop, scenario..." style="min-height:90px">${App.esc(trade.originalPlan || '')}</textarea>
          </div>
          <div class="form-group">
            <label class="form-label">What Actually Happened</label>
            <textarea class="form-textarea" id="prWhatHappened" placeholder="How did the trade play out? What did you actually do vs what you planned?" style="min-height:90px">${App.esc(trade.whatHappened || '')}</textarea>
          </div>

          <div class="toggle-group" style="margin-bottom:var(--sp-4)">
            <div>
              <div class="toggle-label">Did you deviate from plan?</div>
              <div class="toggle-sublabel">Did you do anything outside of your original plan?</div>
            </div>
            <label class="toggle-switch">
              <input type="checkbox" id="prDeviation" ${trade.deviation?'checked':''} onchange="PlanRealityDeviation(this.checked)">
              <div class="toggle-track"></div>
            </label>
          </div>

          <div id="prDeviationSection" style="display:${trade.deviation?'block':'none'}">
            <div class="toggle-group mb-4">
              <div>
                <div class="toggle-label">Was the deviation justified?</div>
                <div class="toggle-sublabel">Did new market information warrant the change?</div>
              </div>
              <label class="toggle-switch">
                <input type="checkbox" id="prDeviationJustified" ${trade.deviationJustified?'checked':''} onchange="window._planTrade && (window._planTrade.deviationJustified = this.checked); window._planSave && window._planSave()">
                <div class="toggle-track"></div>
              </label>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">If You Had Followed the Plan...</label>
            <textarea class="form-textarea" id="prPlanOutcome" placeholder="What would have happened if you stuck to your original plan? Win? Loss? Same?" style="min-height:70px">${App.esc(trade.planFollowedOutcome || '')}</textarea>
          </div>
        </div>
      </div>
    `;
  }

  function bindEvents(trade, saveCb) {
    window._planTrade = trade;
    window._planSave = saveCb;

    const debouncedSave = App.debounce(saveCb, 500);

    document.getElementById('prOriginalPlan')?.addEventListener('input', function() {
      trade.originalPlan = this.value; debouncedSave();
    });
    document.getElementById('prWhatHappened')?.addEventListener('input', function() {
      trade.whatHappened = this.value; debouncedSave();
    });
    document.getElementById('prPlanOutcome')?.addEventListener('input', function() {
      trade.planFollowedOutcome = this.value; debouncedSave();
    });
    document.getElementById('prDeviationJustified')?.addEventListener('change', function() {
      trade.deviationJustified = this.checked; debouncedSave();
    });
  }

  function collect(trade) {
    trade.originalPlan         = document.getElementById('prOriginalPlan')?.value || trade.originalPlan;
    trade.whatHappened         = document.getElementById('prWhatHappened')?.value || trade.whatHappened;
    trade.planFollowedOutcome  = document.getElementById('prPlanOutcome')?.value  || trade.planFollowedOutcome;
    trade.deviationJustified   = document.getElementById('prDeviationJustified')?.checked ?? trade.deviationJustified;
  }

  window.PlanRealityDeviation = function(val) {
    const trade = window._planTrade;
    if (!trade) return;
    trade.deviation = val;
    const section = document.getElementById('prDeviationSection');
    if (section) section.style.display = val ? 'block' : 'none';
    if (window._planSave) window._planSave();
  };

  return { renderHTML, bindEvents, collect };
})();
