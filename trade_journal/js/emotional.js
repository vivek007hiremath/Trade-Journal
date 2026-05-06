/* ============================================================
   EMOTIONAL.JS — Emotion tracking (before/during/after)
   ============================================================ */

const Emotional = (() => {
  const EMOTIONS = {
    positive: ['Calm', 'Confident', 'Focused', 'Patient', 'Disciplined', 'In Control', 'Clear-minded'],
    neutral:  ['Cautious', 'Alert', 'Observing', 'Slightly Uncertain'],
    negative: ['Anxious', 'Fearful', 'Frustrated', 'Impulsive', 'Hesitant', 'Overconfident'],
  };

  const PHASES = [
    { key: 'emotionBefore', label: 'Before Trade',  icon: '🎯', desc: 'How did you feel entering?' },
    { key: 'emotionDuring', label: 'During Trade',  icon: '⚡', desc: 'How did you feel while in trade?' },
    { key: 'emotionAfter',  label: 'After Trade',   icon: '🎭', desc: 'How did you feel after closing?' },
  ];

  function renderHTML(trade) {
    return `
      <div class="card mb-4">
        <div class="card-header">
          <div>
            <span class="section-title" style="margin:0">💭 Emotional Tracking</span>
            <div style="font-size:0.72rem;color:var(--text-muted);margin-top:2px">Track your emotional state across the trade lifecycle</div>
          </div>
        </div>
        <div class="card-body">
          ${PHASES.map(phase => renderPhase(phase, trade)).join('')}
        </div>
      </div>
    `;
  }

  function renderPhase(phase, trade) {
    const selected = trade[phase.key] || [];
    return `
      <div style="margin-bottom:var(--sp-5)">
        <div class="flex items-center gap-2 mb-1">
          <span style="font-size:1.1rem">${phase.icon}</span>
          <span style="font-weight:600;font-size:0.9rem">${phase.label}</span>
        </div>
        <p style="font-size:0.75rem;color:var(--text-muted);margin-bottom:var(--sp-3)">${phase.desc}</p>

        <p style="font-size:0.7rem;font-weight:700;color:var(--green);text-transform:uppercase;letter-spacing:.5px;margin-bottom:var(--sp-2)">Positive</p>
        <div class="tag-list mb-3">
          ${EMOTIONS.positive.map(e => `
            <div class="emotion-chip positive ${selected.includes(e)?'selected':''}" data-phase="${phase.key}" data-emotion="${App.esc(e)}" onclick="EmotionSelect('${phase.key}','${App.esc(e)}')">
              ${App.esc(e)}
            </div>
          `).join('')}
        </div>

        <p style="font-size:0.7rem;font-weight:700;color:var(--yellow);text-transform:uppercase;letter-spacing:.5px;margin-bottom:var(--sp-2)">Neutral</p>
        <div class="tag-list mb-3">
          ${EMOTIONS.neutral.map(e => `
            <div class="emotion-chip neutral ${selected.includes(e)?'selected':''}" data-phase="${phase.key}" data-emotion="${App.esc(e)}" onclick="EmotionSelect('${phase.key}','${App.esc(e)}')">
              ${App.esc(e)}
            </div>
          `).join('')}
        </div>

        <p style="font-size:0.7rem;font-weight:700;color:var(--red);text-transform:uppercase;letter-spacing:.5px;margin-bottom:var(--sp-2)">Negative</p>
        <div class="tag-list${phase !== PHASES[PHASES.length-1] ? ' mb-4' : ''}">
          ${EMOTIONS.negative.map(e => `
            <div class="emotion-chip negative-em ${selected.includes(e)?'selected':''}" data-phase="${phase.key}" data-emotion="${App.esc(e)}" onclick="EmotionSelect('${phase.key}','${App.esc(e)}')">
              ${App.esc(e)}
            </div>
          `).join('')}
        </div>
        ${phase.key !== 'emotionAfter' ? '<div class="divider"></div>' : ''}
      </div>
    `;
  }

  function bindEvents(trade, saveCb) {
    window._emotionTrade = trade;
    window._emotionSave = saveCb;
  }

  window.EmotionSelect = function(phase, emotion) {
    const trade = window._emotionTrade;
    if (!trade) return;

    trade[phase] = trade[phase] || [];
    const idx = trade[phase].indexOf(emotion);
    if (idx > -1) {
      trade[phase].splice(idx, 1);
    } else {
      trade[phase].push(emotion);
    }

    // Update UI
    document.querySelectorAll(`[data-phase="${phase}"]`).forEach(el => {
      const eAttr = el.getAttribute('data-emotion');
      if (trade[phase].includes(eAttr)) {
        el.classList.add('selected');
      } else {
        el.classList.remove('selected');
      }
    });

    if (window._emotionSave) window._emotionSave();
  };

  return { renderHTML, bindEvents, EMOTIONS, PHASES };
})();
