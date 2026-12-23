/* ==========================================================================
   Email Intelligence — Zero-Dependency Crisp SVG Chart Suite
   ========================================================================== */
window.MailPulse = window.MailPulse || {};

(function (MP) {
  function esc(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /**
   * Compact circular priority score ring
   */
  MP.scoreRingSVG = function (score, color, size = 44, stroke = 4) {
    const r = (size - stroke) / 2;
    const c = 2 * Math.PI * r;
    const pct = Math.max(0, Math.min(100, score)) / 100;
    const offset = c * (1 - pct);
    const fontSize = size >= 64 ? 20 : size >= 44 ? 13 : 11;
    return `
      <svg class="score-ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-label="Priority score ${score}">
        <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--border-subtle)" stroke-width="${stroke}" />
        <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}"
          stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"
          transform="rotate(-90 ${size / 2} ${size / 2})" />
        <text x="50%" y="50%" dominant-baseline="central" text-anchor="middle"
          fill="var(--text-primary)" font-size="${fontSize}" font-weight="700" font-family="var(--font-mono)">${score}</text>
      </svg>`;
  };

  /**
   * Donut chart with legend
   */
  MP.donutChartSVG = function (items, centerLabel = 'Emails', size = 168) {
    const total = items.reduce((s, i) => s + i.value, 0) || 1;
    const stroke = 22;
    const r = (size - stroke) / 2;
    const circ = 2 * Math.PI * r;
    let cumulative = 0;

    const segments = items.filter((i) => i.value > 0).map((item) => {
      const len = (item.value / total) * circ;
      const seg = `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${item.color}"
        stroke-width="${stroke}" stroke-dasharray="${len.toFixed(2)} ${circ.toFixed(2)}"
        stroke-dashoffset="${(-cumulative).toFixed(2)}" transform="rotate(-90 ${size / 2} ${size / 2})">
        <title>${esc(item.label)}: ${item.value} (${Math.round((item.value / total) * 100)}%)</title></circle>`;
      cumulative += len;
      return seg;
    }).join('');

    const legend = items.map((item) => {
      const pct = Math.round((item.value / total) * 100);
      return `
        <div class="chart-legend-row">
          <span class="legend-dot" style="background:${item.color}"></span>
          <span class="legend-label">${esc(item.label)}</span>
          <span class="legend-value">${item.value} <small>(${pct}%)</small></span>
        </div>`;
    }).join('');

    return `
      <div class="donut-layout">
        <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" class="donut-svg">
          <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--bg-muted)" stroke-width="${stroke}" />
          ${segments}
          <text x="50%" y="46%" text-anchor="middle" dominant-baseline="central" fill="var(--text-primary)" font-size="24" font-weight="700">${total}</text>
          <text x="50%" y="62%" text-anchor="middle" dominant-baseline="central" fill="var(--text-muted)" font-size="11" font-weight="500">${esc(centerLabel)}</text>
        </svg>
        <div class="donut-legend">${legend}</div>
      </div>`;
  };

  /**
   * Smooth area trend chart (dual series: Incoming vs Orchestrated)
   */
  MP.areaTrendSVG = function (labels, seriesA, seriesB, labelA = 'Incoming', labelB = 'Auto-Orchestrated') {
    const W = 560, H = 190, padL = 32, padR = 16, padT = 18, padB = 30;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const maxVal = Math.max(10, ...seriesA, ...seriesB) * 1.18;
    const n = labels.length;

    const pt = (val, i) => ({
      x: padL + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW),
      y: padT + plotH - (val / maxVal) * plotH
    });

    const ptsA = seriesA.map(pt);
    const ptsB = seriesB.map(pt);

    const smoothPath = (pts) => {
      if (pts.length < 2) return '';
      let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i];
        const p1 = pts[i + 1];
        const cx = (p0.x + p1.x) / 2;
        d += ` C ${cx.toFixed(1)} ${p0.y.toFixed(1)}, ${cx.toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
      }
      return d;
    };

    const lineA = smoothPath(ptsA);
    const areaA = `${lineA} L ${ptsA[ptsA.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${ptsA[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;
    const lineB = smoothPath(ptsB);

    const gridLines = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const y = padT + plotH - t * plotH;
      const val = Math.round(t * maxVal);
      return `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="var(--border-subtle)" stroke-dasharray="${t === 0 ? '' : '3 4'}" />
              <text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="var(--text-muted)" font-size="10">${val}</text>`;
    }).join('');

    const xLabels = labels.map((lbl, i) => {
      const x = ptsA[i].x;
      return `<text x="${x.toFixed(1)}" y="${H - 8}" text-anchor="middle" fill="var(--text-muted)" font-size="10">${esc(lbl)}</text>`;
    }).join('');

    const dotsA = ptsA.map((p, i) => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.2" fill="#4f46e5" stroke="var(--bg-card)" stroke-width="1.5"><title>${esc(labels[i])} — ${labelA}: ${seriesA[i]}</title></circle>`).join('');
    const dotsB = ptsB.map((p, i) => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.2" fill="#10b981" stroke="var(--bg-card)" stroke-width="1.5"><title>${esc(labels[i])} — ${labelB}: ${seriesB[i]}</title></circle>`).join('');

    return `
      <div class="trend-wrap">
        <svg viewBox="0 0 ${W} ${H}" class="trend-svg" preserveAspectRatio="xMidYMid meet">
          <defs>
            <linearGradient id="mpGradA" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#4f46e5" stop-opacity="0.28" />
              <stop offset="100%" stop-color="#4f46e5" stop-opacity="0.01" />
            </linearGradient>
          </defs>
          ${gridLines}
          <path d="${areaA}" fill="url(#mpGradA)" />
          <path d="${lineA}" fill="none" stroke="#4f46e5" stroke-width="2.4" stroke-linecap="round" />
          <path d="${lineB}" fill="none" stroke="#10b981" stroke-width="2.2" stroke-dasharray="5 3" stroke-linecap="round" />
          ${dotsA}
          ${dotsB}
          ${xLabels}
        </svg>
        <div class="trend-legend">
          <span><i style="background:#4f46e5"></i> ${esc(labelA)}</span>
          <span><i style="background:#10b981"></i> ${esc(labelB)}</span>
        </div>
      </div>`;
  };

  /**
   * Horizontal bar list (Category breakdown / Explainable AI factors)
   */
  MP.horizontalBarsHTML = function (items) {
    const max = Math.max(1, ...items.map((i) => Math.abs(i.value)));
    return items.map((item) => {
      const pct = Math.max(4, Math.round((Math.abs(item.value) / max) * 100));
      const valText = item.displayValue !== undefined ? item.displayValue : item.value;
      return `
        <div class="hbar-row">
          <div class="hbar-meta">
            <span class="hbar-label">${esc(item.label)}</span>
            <span class="hbar-val" style="color:${item.color || 'var(--text-primary)'}">${esc(valText)}</span>
          </div>
          <div class="hbar-track">
            <div class="hbar-fill" style="width:${pct}%;background:${item.color || '#4f46e5'}"></div>
          </div>
          ${item.sub ? `<div class="hbar-sub">${esc(item.sub)}</div>` : ''}
        </div>`;
    }).join('');
  };

  /**
   * Semi-circular gauge for SLA compliance / model accuracy
   */
  MP.gaugeSVG = function (percent, label, color = '#10b981') {
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    const r = 56, cx = 74, cy = 72;
    const len = Math.PI * r;
    const dash = (clamped / 100) * len;
    return `
      <div class="gauge-wrap">
        <svg viewBox="0 0 148 92" class="gauge-svg">
          <path d="M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}" fill="none" stroke="var(--bg-muted)" stroke-width="12" stroke-linecap="round" />
          <path d="M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}" fill="none" stroke="${color}" stroke-width="12" stroke-linecap="round"
            stroke-dasharray="${dash.toFixed(1)} ${len.toFixed(1)}" />
          <text x="${cx}" y="${cy - 10}" text-anchor="middle" fill="var(--text-primary)" font-size="24" font-weight="700" font-family="var(--font-mono)">${clamped}%</text>
          <text x="${cx}" y="${cy + 11}" text-anchor="middle" fill="var(--text-muted)" font-size="11" font-weight="500">${esc(label)}</text>
        </svg>
      </div>`;
  };
})(window.MailPulse);
