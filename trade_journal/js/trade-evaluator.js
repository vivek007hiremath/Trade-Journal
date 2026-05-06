/* ============================================================
   TRADE-EVALUATOR.JS — Rule-based smart trade evaluation
   ============================================================ */

const TradeEvaluator = (() => {

  /**
   * Evaluates a trade object deterministically using a fixed ruleset.
   * @param {Object} trade - The trade dictionary from Storage.
   * @param {Object} currentScan - The market scan config for the trade's date (optional).
   * @returns {Object} Deterministic evaluation summary output.
   */
  function evaluateTrade(trade, currentScan = null) {
    if (!trade) return defaultResponse();

    let score = 30; // Baseline score
    const reasons = [];
    const warnings = [];

    // --- 1. Setup & Context (Max +15) ---
    if (trade.setupType && trade.setupType.trim() !== '') {
      score += 5;
      reasons.push(`Setup type defined (${trade.setupType}).`);
    }
    
    if (trade.direction && trade.htfBias) {
      const d = trade.direction.toLowerCase();
      const b = trade.htfBias.toLowerCase();
      if ((d === 'long' && b === 'bullish') || (d === 'short' && b === 'bearish')) {
        score += 10;
        reasons.push('Trade direction strongly aligned with HTF bias.');
      } else if ((d === 'long' && b === 'bearish') || (d === 'short' && b === 'bullish')) {
        score -= 10;
        warnings.push('Trade direction is counter to HTF bias.');
      }
    }

    // --- 2. Risk/Reward Edge (Max +20) ---
    const rr = parseFloat(trade.rr);
    if (!isNaN(rr) && rr > 0) {
      if (rr >= 3) {
        score += 20;
        reasons.push('Excellent Risk/Reward profile (≥ 3R).');
      } else if (rr >= 2) {
        score += 15;
        reasons.push('Solid Risk/Reward ratio (≥ 2R).');
      } else if (rr >= 1) {
        score += 5;
        reasons.push('Acceptable but marginal Risk/Reward (≥ 1R).');
      } else {
        score -= 10;
        warnings.push('Negative edge: Risk/Reward is less than 1.');
      }
    } else {
      warnings.push('Risk/Reward not defined or calculable.');
    }

    // --- 3. Checklist Confluence (Max +20) ---
    const pct = parseInt(trade.checklistPct, 10) || 0;
    if (pct > 0) {
      const added = Math.round(pct * 0.20);
      score += added;
      if (pct >= 80) reasons.push('Exceptional checklist confluence (A+ Setup tier).');
      else if (pct >= 50) reasons.push('Good checklist confluence.');
    } else {
      warnings.push('No checklist criteria marked or fulfilled.');
    }

    // --- 4. Discipline & Plan (Max +15) ---
    if (trade.originalPlan && trade.originalPlan.trim() !== '') {
      score += 10;
      reasons.push('Pre-trade plan documented.');
    } else {
      warnings.push('Missing documentation of original plan.');
    }

    if (trade.deviation) {
      if (trade.deviationJustified) {
        score -= 5;
        warnings.push('Deviated from plan, though marked justified.');
      } else {
        score -= 15;
        warnings.push('Unjustified deviation from plan (discipline breach).');
      }
    } else if (trade.originalPlan) { // Only reward if they actually made a plan and strictly followed it
      score += 5;
      reasons.push('Flawlessly executed according to plan (no deviations).');
    }

    // --- 5. Behavioral Tracking (Max +10, Min -15) ---
    const negTags = Array.isArray(trade.negativeTags) ? trade.negativeTags : [];
    const posTags = Array.isArray(trade.positiveTags) ? trade.positiveTags : [];
    
    if (posTags.length > 0) {
      const pts = Math.min(posTags.length * 2, 10);
      score += pts;
      reasons.push(`Reflected ${posTags.length} positive physiological/behavioral traits.`);
    }
    
    if (negTags.length > 0) {
      const pen = Math.min(negTags.length * 3, 15);
      score -= pen;
      warnings.push(`Reflected ${negTags.length} negative physiological/behavioral traits.`);
    }

    // --- 6. Emotional Stability (Max +10, Min -15) ---
    const getEmotions = (val) => Array.isArray(val) ? val : (typeof val === 'string' && val.trim() !== '' ? [val] : []);
    const eB = getEmotions(trade.emotionBefore);
    const eD = getEmotions(trade.emotionDuring);
    const eA = getEmotions(trade.emotionAfter);
    const allEmotions = [...eB, ...eD, ...eA];
    
    const negativeEmotionsList = ['Anxious', 'Fearful', 'Frustrated', 'Impulsive', 'Hesitant', 'Overconfident'];
    const positiveEmotionsList = ['Calm', 'Confident', 'Focused', 'Patient', 'Disciplined', 'In Control', 'Clear-minded'];

    let negEmotionsFound = 0;
    let posEmotionsFound = 0;

    allEmotions.forEach(em => {
      // Normalize comparison
      const matchWord = String(em).trim();
      if (negativeEmotionsList.includes(matchWord)) negEmotionsFound++;
      if (positiveEmotionsList.includes(matchWord)) posEmotionsFound++;
    });

    if (posEmotionsFound > 0) {
      score += Math.min(posEmotionsFound * 2, 10);
      reasons.push(`Stable/Positive emotional state observed (${posEmotionsFound} tags).`);
    }
    if (negEmotionsFound > 0) {
      score -= Math.min(negEmotionsFound * 3, 15);
      warnings.push(`Volatile/Negative emotional state observed (${negEmotionsFound} tags).`);
    }

    // --- 7. Market Scan Alignment (Max +10) ---
    if (currentScan && currentScan.categories && trade.instrumentType) {
      const scanCat = currentScan.categories[trade.instrumentType.toLowerCase()];
      if (scanCat) {
        if (scanCat.opportunity) {
          score += 5;
          reasons.push('Trade instrument aligns with flagged daily opportunities in scan.');
        }

        if (trade.direction && scanCat.bias) {
          const tDir = trade.direction.toLowerCase();
          const sBias = scanCat.bias.toLowerCase();
          
          if ((tDir === 'long' && sBias === 'bullish') || (tDir === 'short' && sBias === 'bearish')) {
            score += 5;
            reasons.push('Aligned with pre-market directional bias.');
          } else if ((tDir === 'long' && sBias === 'bearish') || (tDir === 'short' && sBias === 'bullish')) {
            score -= 5;
            warnings.push('Conflicts with today’s market scan context.');
          }
        }
      }
    }

    // --- BOUNDS ENFORCEMENT ---
    score = Math.max(0, Math.min(100, score));

    // --- VERDICT ---
    let verdict = '';
    let suggestion = '';
    if (score >= 85) {
      verdict = 'Elite Setup';
      suggestion = 'Exceptional alignment of edge, discipline, and context. Push size strictly if rules permit.';
    } else if (score >= 70) {
      verdict = 'Good Setup';
      suggestion = 'Solid systematic entry. Maintain standard risk protocols and manage the trade smoothly.';
    } else if (score >= 55) {
      verdict = 'Tradable but weak';
      suggestion = 'Marginal criteria met. Consider sizing down proactively or tightening management parameters.';
    } else {
      verdict = 'Avoid / Low-quality';
      suggestion = 'Severely lacks edge or discipline. Highly recommended to step away or scale out immediately.';
    }

    // --- CONFIDENCE (Based on Data Completeness) ---
    let totalInputs = 0;
    let givenInputs = 0;
    const essential = ['direction', 'setupType', 'entry', 'stopLoss', 'target', 'originalPlan', 'timeframe', 'htfBias', 'marketRegime'];
    
    essential.forEach(k => {
      totalInputs++;
      if (trade[k] && trade[k].toString().trim() !== '') givenInputs++;
    });

    const completeness = givenInputs / totalInputs;
    let confidence = 'Low';
    if (completeness >= 0.8) confidence = 'High';
    else if (completeness >= 0.5) confidence = 'Moderate';

    // Blank trade baseline exit
    if (givenInputs === 0) return defaultResponse();

    return {
      score,
      verdict,
      confidence,
      reasons,
      warnings,
      suggestion
    };
  }

  function defaultResponse() {
    return {
      score: 0,
      verdict: 'Incomplete Data',
      confidence: 'None',
      reasons: [],
      warnings: ['Not enough fundamental setup data to generate an evaluation.'],
      suggestion: 'Fill out core trade details for an evaluation.'
    };
  }

  return { evaluateTrade };
})();
