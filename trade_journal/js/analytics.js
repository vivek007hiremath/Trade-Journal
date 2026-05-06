/* ============================================================
   ANALYTICS.JS — Performance analytics dashboard
   ============================================================ */

const Analytics = (() => {
  function render() {
    const el = document.getElementById('view-analytics');
    if (!el) return;

    const all = Storage.trades.getCompleted();
    const stats = Storage.trades.getStats();

    el.innerHTML = `
      <div class="page-header">
        <h1 class="page-title">Analytics</h1>
        <p class="page-subtitle">Performance insights from ${stats.total} completed trades</p>
      </div>

      ${stats.total === 0 ? emptyState() : renderAnalytics(all, stats)}
    `;
  }

  function renderAnalytics(all, stats) {
    const bySetup    = groupBy(all, 'setupType');
    const byInstrumentType = groupBy(all, 'instrumentType');
    const byRegime   = groupBy(all, 'marketRegime');
    const allNegTags = all.flatMap(t => t.negativeTags || []);
    const allPosTags = all.flatMap(t => t.positiveTags || []);
    const negFreq    = frequency(allNegTags);
    const posFreq    = frequency(allPosTags);

    const bestSetup  = bestByWinRate(bySetup);
    const bestMarket = bestByWinRate(byInstrumentType);

    const avgEmotionBefore = all.flatMap(t => t.emotionBefore || []);
    const mostCommonEmotion = avgEmotionBefore.length ? frequency(avgEmotionBefore)[0]?.[0] : null;

    return `
      <!-- Win Rate Ring + Key Metrics -->
      <div class="card mb-4">
        <div class="card-padded">
          <div style="display:flex;gap:var(--sp-5);align-items:center">
            ${renderRing(stats.winRate, 'Win Rate')}
            <div style="flex:1">
              <div class="flex gap-3 mb-3" style="flex-wrap:wrap">
                ${miniMetric('Total Trades', stats.total)}
                ${miniMetric('Wins', stats.wins, 'text-green')}
                ${miniMetric('Losses', stats.losses, 'text-red')}
              </div>
              <div class="flex gap-3" style="flex-wrap:wrap">
                ${miniMetric('Avg R', stats.avgR > 0 ? '+'+stats.avgR+'R' : stats.avgR+'R', stats.avgR > 0 ? 'text-green' : 'text-red')}
                ${miniMetric('Total P&L', App.formatCurrency(stats.totalPnl), App.pnlClass(stats.totalPnl))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Quick Insights -->
      <div class="analytics-grid mb-4">
        ${insightCard('🏆 Best Setup', bestSetup ? `${bestSetup.key} (${bestSetup.rate}% WR)` : '—', 'text-green')}
        ${insightCard('📊 Best Market', bestMarket ? bestMarket.key.toUpperCase() : '—', 'text-accent')}
        ${insightCard('🧠 Common Emotion', mostCommonEmotion || '—', 'text-yellow')}
        ${insightCard('⚡ A+ Setups', all.filter(t => (t.checklistPct||0) >= 80).length + ' trades', 'text-accent')}
      </div>

      <!-- Performance by Market -->
      ${renderByGroup('📊 Performance by Market', byInstrumentType, all.length)}

      <!-- Performance by Setup -->
      ${renderByGroup('🎯 Performance by Setup', bySetup, all.length)}

      <!-- Performance by Regime -->
      ${renderByGroup('🌊 Market Regime Analysis', byRegime, all.length)}

      <!-- Behavior Analysis -->
      ${renderBehaviorChart('⚠ Most Frequent Mistakes', negFreq, 'var(--orange)')}
      ${renderBehaviorChart('✓ Best Behaviors', posFreq, 'var(--green)')}

      <!-- Emotional Analysis -->
      ${renderEmotionAnalysis(all)}

      <!-- R-Multiple Distribution -->
      ${renderRDistribution(all)}
    `;
  }

  function renderRing(pct, label) {
    const radius = 38;
    const circ = 2 * Math.PI * radius;
    const dash = circ * (pct / 100);
    return `
      <div class="win-rate-ring">
        <svg width="90" height="90" class="ring-svg" viewBox="0 0 90 90">
          <circle class="ring-bg" cx="45" cy="45" r="${radius}" />
          <circle class="ring-fill ${pct >= 50 ? 'green' : ''}" cx="45" cy="45" r="${radius}"
            stroke-dasharray="${dash} ${circ}"
            stroke-dashoffset="0"
          />
        </svg>
        <div class="ring-center">
          <div class="ring-pct ${pct>=50?'text-green':'text-red'}">${pct}%</div>
          <div class="ring-lbl">${label}</div>
        </div>
      </div>
    `;
  }

  function miniMetric(label, value, colorClass = '') {
    return `
      <div>
        <div style="font-size:1rem;font-weight:800;font-family:var(--font-mono)" class="${colorClass}">${value}</div>
        <div style="font-size:0.68rem;text-transform:uppercase;letter-spacing:.5px;color:var(--text-muted);font-weight:600">${label}</div>
      </div>
    `;
  }

  function insightCard(title, value, colorClass) {
    return `
      <div class="stat-card">
        <div style="font-size:0.72rem;color:var(--text-muted);font-weight:600;margin-bottom:var(--sp-2)">${title}</div>
        <div style="font-size:0.92rem;font-weight:700" class="${colorClass}">${value}</div>
      </div>
    `;
  }

  function renderByGroup(title, grouped, totalCount) {
    const entries = Object.entries(grouped);
    if (entries.length === 0) return '';

    return `
      <div class="analytics-big-card mb-3">
        <p class="section-title mb-3">${title}</p>
        ${entries.map(([key, trades]) => {
          const pnl = trades.reduce((s, t) => s + (parseFloat(t.pnl) || 0), 0);
          const wins = trades.filter(t => (parseFloat(t.pnl) || 0) > 0).length;
          const wr = Math.round(wins / trades.length * 100);
          const pct = Math.round(trades.length / totalCount * 100);
          return `
            <div class="behavior-row">
              <div class="behavior-bar-wrap">
                <div class="behavior-name">${key || '—'}</div>
                <div class="progress-bar-wrap" style="margin-top:4px">
                  <div class="progress-bar ${wr>=50?'high':wr>=30?'medium':'low'}" style="width:${wr}%"></div>
                </div>
              </div>
              <div style="text-align:right;flex-shrink:0;min-width:80px">
                <div class="behavior-count">${wr}% WR</div>
                <div style="font-size:0.65rem;color:var(--text-muted)">${trades.length} trades · ${pct}%</div>
                <div style="font-size:0.72rem;font-weight:700;margin-top:2px" class="${App.pnlClass(pnl)}">${pnl>=0?'+':''}${App.formatCurrency(pnl)}</div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderBehaviorChart(title, freqArr, color) {
    if (freqArr.length === 0) return '';
    const top = freqArr.slice(0, 8);
    const maxCount = top[0][1];

    return `
      <div class="analytics-big-card mb-3">
        <p class="section-title mb-3">${title}</p>
        ${top.map(([tag, count]) => `
          <div class="behavior-row">
            <div class="behavior-bar-wrap">
              <div class="behavior-name">${App.esc(tag)}</div>
              <div class="progress-bar-wrap" style="margin-top:4px">
                <div class="progress-bar" style="width:${Math.round(count/maxCount*100)}%;background:${color}"></div>
              </div>
            </div>
            <div class="behavior-count">${count}×</div>
          </div>
        `).join('')}
      </div>
    `;
  }

  function renderEmotionAnalysis(all) {
    const beforeMap = frequency(all.flatMap(t => t.emotionBefore || []));
    if (beforeMap.length === 0) return '';

    return `
      <div class="analytics-big-card mb-3">
        <p class="section-title mb-3">💭 Pre-Trade Emotions</p>
        <div style="display:flex;flex-wrap:wrap;gap:var(--sp-2)">
          ${beforeMap.map(([emo, count]) => `
            <div style="padding:6px 13px;border-radius:20px;background:var(--bg-elevated);border:1px solid var(--border);font-size:0.78rem;font-weight:600">
              ${App.esc(emo)} <span style="color:var(--text-muted)">${count}×</span>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  function renderRDistribution(all) {
    const rValues = all.filter(t => t.rMultiple != null).map(t => t.rMultiple);
    if (rValues.length === 0) return '';

    const buckets = { 'Below -2R': 0, '-2R to -1R': 0, '-1R to 0': 0, '0 to 1R': 0, '1R to 2R': 0, '2R to 3R': 0, 'Above 3R': 0 };
    rValues.forEach(r => {
      if (r < -2) buckets['Below -2R']++;
      else if (r < -1) buckets['-2R to -1R']++;
      else if (r < 0) buckets['-1R to 0']++;
      else if (r < 1) buckets['0 to 1R']++;
      else if (r < 2) buckets['1R to 2R']++;
      else if (r < 3) buckets['2R to 3R']++;
      else buckets['Above 3R']++;
    });

    const maxB = Math.max(...Object.values(buckets));

    return `
      <div class="analytics-big-card mb-3">
        <p class="section-title mb-4">📊 R-Multiple Distribution</p>
        <div style="display:flex;align-items:flex-end;gap:var(--sp-2);height:80px">
          ${Object.entries(buckets).map(([label, count]) => {
            const h = maxB > 0 ? Math.round(count / maxB * 100) : 0;
            const isPos = label.startsWith('1R') || label.startsWith('2R') || label.startsWith('Above');
            const isNeg = label.startsWith('Below') || label.startsWith('-');
            return `
              <div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px">
                <div style="font-size:0.65rem;font-weight:700;color:var(--text-muted)">${count > 0 ? count : ''}</div>
                <div style="width:100%;background:${isPos?'var(--green)':isNeg?'var(--red)':'var(--border)'};height:${Math.max(h,2)}%;border-radius:3px 3px 0 0;min-height:2px;transition:height 0.5s ease"></div>
              </div>
            `;
          }).join('')}
        </div>
        <div style="display:flex;gap:var(--sp-2);margin-top:var(--sp-2)">
          ${Object.keys(buckets).map(label => `<div style="flex:1;font-size:0.55rem;color:var(--text-muted);text-align:center;line-height:1.2">${label}</div>`).join('')}
        </div>
      </div>
    `;
  }

  /* ── Utilities ── */
  function groupBy(arr, key) {
    return arr.reduce((acc, item) => {
      const k = item[key] || 'Unknown';
      if (!acc[k]) acc[k] = [];
      acc[k].push(item);
      return acc;
    }, {});
  }

  function frequency(arr) {
    const map = {};
    arr.forEach(v => { map[v] = (map[v] || 0) + 1; });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }

  function bestByWinRate(grouped) {
    let best = null;
    Object.entries(grouped).forEach(([key, trades]) => {
      if (trades.length < 2) return;
      const wins = trades.filter(t => (parseFloat(t.pnl)||0) > 0).length;
      const rate = Math.round(wins / trades.length * 100);
      if (!best || rate > best.rate) best = { key, rate };
    });
    return best;
  }

  function emptyState() {
    return `
      <div class="empty-state">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="48" height="48"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
        <h3>No completed trades yet</h3>
        <p>Complete at least one trade to see your analytics</p>
        <button class="btn btn-primary btn-sm" onclick="App.navigateTo('trade-new')">Log a Trade</button>
      </div>
    `;
  }

  return { render };
})();
