/* ============================================================
   BEHAVIORAL-TAGS.JS
   ============================================================ */

const BehavioralTags = (() => {
  const NEGATIVE_TAGS = [
    'FOMO', 'Revenge Trading', 'Overtrading', 'Hesitation', 'Impulse Entry',
    'Late Entry', 'Early Exit', 'Poor Patience', 'Oversized Position',
    'Random Trade', 'Social Media Influence', 'Forced Trade',
    'Ignored Stop Loss', 'Overconfidence', 'Second Guessing',
  ];

  const POSITIVE_TAGS = [
    'A+ Setup', 'Followed Plan', 'Strong Risk Control', 'Clean Execution',
    'Good Skip', 'Waited for Confirmation', 'Discipline Maintained',
    'Stuck to Plan', 'High Quality Setup', 'Professional Exit',
    'Calm Under Pressure', 'No Overtrading', 'Respected Stop Loss',
  ];

  function renderHTML(trade) {
    const negSel  = trade.negativeTags || [];
    const posSel  = trade.positiveTags || [];

    return `
      <div class="card mb-4">
        <div class="card-header">
          <div>
            <span class="section-title" style="margin:0">🏷️ Behavioral Tags</span>
            <div style="font-size:0.72rem;color:var(--text-muted);margin-top:2px">Tag the behaviors present in this trade</div>
          </div>
        </div>
        <div class="card-body">
          <p class="label mb-3" style="color:var(--orange)">⚠ Negative Behaviors</p>
          <div class="tag-list mb-5" id="negTagList">
            ${NEGATIVE_TAGS.map(tag => `
              <div class="tag-item neg ${negSel.includes(tag)?'selected':''}" data-tag="${App.esc(tag)}" data-type="neg" onclick="BehaviorTagToggle('neg','${App.esc(tag)}')">
                ${App.esc(tag)}
              </div>
            `).join('')}
          </div>
          <p class="label mb-3" style="color:var(--green)">✓ Positive Behaviors</p>
          <div class="tag-list" id="posTagList">
            ${POSITIVE_TAGS.map(tag => `
              <div class="tag-item pos ${posSel.includes(tag)?'selected':''}" data-tag="${App.esc(tag)}" data-type="pos" onclick="BehaviorTagToggle('pos','${App.esc(tag)}')">
                ${App.esc(tag)}
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  }

  function bindEvents(trade, saveCb) {
    window._behaviorTrade = trade;
    window._behaviorSave = saveCb;
  }

  window.BehaviorTagToggle = function(type, tag) {
    const trade = window._behaviorTrade;
    if (!trade) return;

    if (type === 'neg') {
      if (!trade.negativeTags) trade.negativeTags = [];
      const idx = trade.negativeTags.indexOf(tag);
      if (idx === -1) trade.negativeTags.push(tag);
      else trade.negativeTags.splice(idx, 1);
    } else {
      if (!trade.positiveTags) trade.positiveTags = [];
      const idx = trade.positiveTags.indexOf(tag);
      if (idx === -1) trade.positiveTags.push(tag);
      else trade.positiveTags.splice(idx, 1);
    }

    // Update UI
    const el = document.querySelector(`[data-type="${type}"][data-tag="${tag}"]`);
    if (el) el.classList.toggle('selected');

    if (window._behaviorSave) window._behaviorSave();
  };

  return { renderHTML, bindEvents, NEGATIVE_TAGS, POSITIVE_TAGS };
})();
