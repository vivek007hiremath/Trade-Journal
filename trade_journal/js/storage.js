/* ============================================================
   STORAGE.JS — localStorage wrapper, data models, auto-save
   ============================================================ */

const Storage = (() => {
  const KEYS = {
    TRADES: 'tf_trades',
    SCANS: 'tf_scans',
    MISSED: 'tf_missed',
    SETTINGS: 'tf_settings',
    DRAFT_TRADE: 'tf_draft_trade',
    DRAFT_MISSED: 'tf_draft_missed',
  };

  /* ── Helpers ── */
  function _get(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key);
      return raw !== null ? JSON.parse(raw) : fallback;
    } catch { return fallback; }
  }

  function _set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      console.warn('Storage write failed:', e);
      // Storage full guard
      if (e.name === 'QuotaExceededError') {
        if (typeof App !== 'undefined') App.toast('Storage almost full. Consider exporting data.', 'warning');
      }
      return false;
    }
  }

  /* ── UUID generator ── */
  function uid() {
    return 'tf_' + Date.now().toString(36) + '_' + Math.random().toString(36).substr(2, 9);
  }

  /* ── Default objects ── */
  function defaultTrade() {
    return {
      id: uid(),
      status: 'active',          // active | completed
      createdAt: new Date().toISOString(),
      completedAt: null,
      completedDate: null,       // YYYY-MM-DD, set on completion
      // Decision type
      decisionType: 'taken',     // taken | missed | ignored
      // Basic
      instrumentType: '',
      instrument: '',
      direction: '',
      // Execution
      entry: '',
      exitPrice: '',
      stopLoss: '',
      target: '',
      quantity: '',
      riskPercent: '',
      // Calculated (auto)
      rr: null,
      pnl: null,
      rMultiple: null,
      // Time
      entryTime: new Date().toISOString(),
      exitTime: null,
      timeframe: '',
      // Setup
      setupType: '',
      playbookName: '',
      htfBias: '',
      entryTimeframe: '',
      marketRegime: '',
      // Checklist
      checklist: {},
      checklistPct: 0,
      // Tags
      negativeTags: [],
      positiveTags: [],
      // Emotions
      emotionBefore: [],
      emotionDuring: [],
      emotionAfter: [],
      // Plan vs Reality
      originalPlan: '',
      whatHappened: '',
      deviation: false,
      deviationJustified: false,
      planFollowedOutcome: '',
      // Notes
      notes: '',
      // Media
      preScreenshot: null,
      postScreenshot: null,
      markupImage: null,
      audioNote: null,
    };
  }

  function defaultScan(date) {
    return {
      id: uid(),
      date: date || todayStr(),
      categories: {
        crypto:      { opportunity: false, bias: 'neutral', notes: '', planToTrade: false, setupType: '', keyLevels: '', alertFlag: false },
        forex:       { opportunity: false, bias: 'neutral', notes: '', planToTrade: false, setupType: '', keyLevels: '', alertFlag: false },
        commodities: { opportunity: false, bias: 'neutral', notes: '', planToTrade: false, setupType: '', keyLevels: '', alertFlag: false },
        stocks:      { opportunity: false, bias: 'neutral', notes: '', planToTrade: false, setupType: '', keyLevels: '', alertFlag: false },
        futures:     { opportunity: false, bias: 'neutral', notes: '', planToTrade: false, setupType: '', keyLevels: '', alertFlag: false },
      }
    };
  }

  function defaultMissed() {
    return {
      id: uid(),
      createdAt: new Date().toISOString(),
      instrument: '',
      setupType: '',
      whyMissed: '',
      wasValid: null,
      emotion: '',
      lesson: '',
    };
  }

  function defaultSettings() {
    return {
      theme: 'dark',
      accountSize: '',
      traderName: '',
      currency: 'USD',
    };
  }

  function todayStr() {
    return new Date().toISOString().slice(0, 10);
  }

  /* ── Trades API ── */
  const trades = {
    getAll() { return _get(KEYS.TRADES, []); },
    save(all) { return _set(KEYS.TRADES, all); },
    getById(id) { return this.getAll().find(t => t.id === id) || null; },
    add(trade) {
      const all = this.getAll();
      all.unshift(trade);
      return this.save(all);
    },
    update(updated) {
      const all = this.getAll();
      const idx = all.findIndex(t => t.id === updated.id);
      if (idx !== -1) { all[idx] = updated; this.save(all); return true; }
      return false;
    },
    remove(id) {
      const all = this.getAll().filter(t => t.id !== id);
      return this.save(all);
    },
    complete(id) {
      const all = this.getAll();
      let updated = false;
      let match = null;
      for (let i = 0; i < all.length; i++) {
        if (all[i].id === id) {
          all[i].status = 'completed';
          const now = new Date();
          all[i].completedAt = now.toISOString();
          all[i].completedDate = now.toISOString().substring(0, 10);
          updated = true;
          match = all[i];
        }
      }
      if (updated) {
        this.save(all);
        return match;
      }
      return null;
    },
    getActive() { return this.getAll().filter(t => t.status === 'active'); },
    getCompleted() { return this.getAll().filter(t => t.status === 'completed'); },
    getForDate(dateStr) {
      return this.getAll().filter(t => {
        const d = t.entryTime || t.createdAt;
        return d && d.slice(0, 10) === dateStr;
      });
    },
    getStats() {
      const all = this.getCompleted();
      if (all.length === 0) return { total: 0, wins: 0, losses: 0, winRate: 0, totalPnl: 0, avgR: 0 };
      const wins = all.filter(t => (t.pnl || 0) > 0);
      const losses = all.filter(t => (t.pnl || 0) < 0);
      const totalPnl = all.reduce((s, t) => s + (parseFloat(t.pnl) || 0), 0);
      const rMultiples = all.filter(t => t.rMultiple != null).map(t => t.rMultiple);
      const avgR = rMultiples.length ? rMultiples.reduce((a, b) => a + b, 0) / rMultiples.length : 0;
      return {
        total: all.length,
        wins: wins.length,
        losses: losses.length,
        winRate: Math.round((wins.length / all.length) * 100),
        totalPnl,
        avgR: parseFloat(avgR.toFixed(2)),
      };
    }
  };

  /* ── Market Scans API ── */
  const scans = {
    getAll() { return _get(KEYS.SCANS, []); },
    save(all) { return _set(KEYS.SCANS, all); },
    getTodayScan() {
      const all = this.getAll();
      const today = todayStr();
      return all.find(s => s.date === today) || null;
    },
    saveTodayScan(scanData) {
      const all = this.getAll();
      const today = todayStr();
      const idx = all.findIndex(s => s.date === today);
      if (idx !== -1) { all[idx] = scanData; }
      else { all.unshift(scanData); }
      return this.save(all);
    },
    getOrCreateToday() {
      return this.getTodayScan() || defaultScan();
    }
  };

  /* ── Missed Trades API ── */
  const missed = {
    getAll() { return _get(KEYS.MISSED, []); },
    save(all) { return _set(KEYS.MISSED, all); },
    add(item) {
      const all = this.getAll();
      all.unshift(item);
      return this.save(all);
    },
    remove(id) {
      const all = this.getAll().filter(m => m.id !== id);
      return this.save(all);
    },
    update(updated) {
      const all = this.getAll();
      const idx = all.findIndex(m => m.id === updated.id);
      if (idx !== -1) { all[idx] = updated; this.save(all); return true; }
      return false;
    }
  };

  /* ── Settings API ── */
  const settings = {
    get() { return { ...defaultSettings(), ..._get(KEYS.SETTINGS, {}) }; },
    save(data) { return _set(KEYS.SETTINGS, data); },
    update(patch) { return this.save({ ...this.get(), ...patch }); }
  };

  /* ── Draft API ── */
  const draft = {
    getTrade() { return _get(KEYS.DRAFT_TRADE, null); },
    saveTrade(data) { return _set(KEYS.DRAFT_TRADE, data); },
    clearTrade() { localStorage.removeItem(KEYS.DRAFT_TRADE); },
    getMissed() { return _get(KEYS.DRAFT_MISSED, null); },
    saveMissed(data) { return _set(KEYS.DRAFT_MISSED, data); },
    clearMissed() { localStorage.removeItem(KEYS.DRAFT_MISSED); },
  };

  /* ── Export / Import ── */
  function exportAll() {
    const data = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      trades: trades.getAll(),
      scans: scans.getAll(),
      missed: missed.getAll(),
      settings: settings.get(),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tradeflow-backup-${todayStr()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function importAll(jsonStr) {
    try {
      const data = JSON.parse(jsonStr);
      if (data.trades) _set(KEYS.TRADES, data.trades);
      if (data.scans)  _set(KEYS.SCANS,  data.scans);
      if (data.missed) _set(KEYS.MISSED,  data.missed);
      if (data.settings) _set(KEYS.SETTINGS, data.settings);
      return true;
    } catch { return false; }
  }

  function clearAll() {
    Object.values(KEYS).forEach(k => localStorage.removeItem(k));
  }

  return { trades, scans, missed, settings, draft, defaultTrade, defaultScan, defaultMissed, exportAll, importAll, clearAll, uid, todayStr };
})();
