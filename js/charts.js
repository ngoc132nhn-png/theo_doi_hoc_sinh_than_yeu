/* ==========================================================================
   EduTrack KHTN - Hệ thống Biểu đồ SVG Trực quan (Không phụ thuộc thư viện ngoài)
   ========================================================================== */
(function initCharts(global) {
  'use strict';

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function shortMonth(monthKey) {
    if (!monthKey || monthKey.indexOf('-') === -1) return monthKey || '';
    const p = monthKey.split('-');
    return 'T' + parseInt(p[1], 10) + '/' + p[0].slice(2);
  }

  function renderMonthlyOverviewChart(container, reportsList, activeMonthKey) {
    if (!container) return;
    const valid = (reportsList || []).filter(function (r) {
      return r && r.hasData;
    });
    if (valid.length === 0) {
      container.innerHTML = '<div class="helper-small">Chưa có dữ liệu buổi dạy hoặc kiểm tra để vẽ biểu đồ tháng.</div>';
      return;
    }

    const W = 440;
    const H = 215;
    const padL = 38;
    const padR = 20;
    const padT = 26;
    const padB = 36;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    function yPos(val) {
      const clamped = Math.max(0, Math.min(100, Number(val) || 0));
      return padT + plotH - (clamped / 100) * plotH;
    }

    const gridValues = [0, 50, 75, 100];
    let gridSvg = '';
    gridValues.forEach(function (gv) {
      const y = yPos(gv);
      const isRef = gv === 75;
      gridSvg +=
        '<line x1="' + padL + '" y1="' + y + '" x2="' + (W - padR) + '" y2="' + y + '" ' +
        'stroke="' + (isRef ? '#93c5fd' : '#e2e8f0') + '" stroke-width="1" ' +
        (isRef ? 'stroke-dasharray="4 3"' : '') + ' />' +
        '<text x="' + (padL - 7) + '" y="' + (y + 4) + '" text-anchor="end" font-size="10.5" fill="#64748b">' + gv + '</text>';
    });

    const n = valid.length;
    const slotW = plotW / Math.max(n, 1);
    const barW = Math.min(44, Math.max(22, slotW * 0.48));

    let barsSvg = '';
    const linePts = [];

    valid.forEach(function (rep, idx) {
      const cx = padL + slotW * idx + slotW / 2;
      const y = yPos(rep.overallScore100);
      const h = Math.max(4, padT + plotH - y);
      const isActive = rep.monthKey === activeMonthKey;
      const fill = isActive ? 'url(#gradBarActive)' : '#bfdbfe';
      const stroke = isActive ? '#1d4ed8' : '#93c5fd';

      linePts.push(cx.toFixed(1) + ',' + y.toFixed(1));

      barsSvg +=
        '<g>' +
        '<rect x="' + (cx - barW / 2).toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="6" fill="' + fill + '" stroke="' + stroke + '" stroke-width="1" />' +
        '<text x="' + cx.toFixed(1) + '" y="' + (y - 7).toFixed(1) + '" text-anchor="middle" font-size="11.5" font-weight="' + (isActive ? '800' : '600') + '" fill="' + (isActive ? '#1e3a8a' : '#475569') + '">' + rep.overallScore100 + '</text>' +
        '<text x="' + cx.toFixed(1) + '" y="' + (H - 13) + '" text-anchor="middle" font-size="11" font-weight="' + (isActive ? '800' : '500') + '" fill="' + (isActive ? '#2563eb' : '#64748b') + '">' + esc(shortMonth(rep.monthKey)) + '</text>' +
        '</g>';
    });

    let polylineSvg = '';
    if (linePts.length >= 2) {
      polylineSvg =
        '<polyline points="' + linePts.join(' ') + '" fill="none" stroke="#059669" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />';
      valid.forEach(function (rep, idx) {
        const cx = padL + slotW * idx + slotW / 2;
        const y = yPos(rep.overallScore100);
        polylineSvg += '<circle cx="' + cx.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="3.8" fill="#ffffff" stroke="#059669" stroke-width="2.2" />';
      });
    }

    container.innerHTML =
      '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" height="210" role="img" aria-label="Biểu đồ điểm đánh giá qua từng tháng">' +
      '<defs>' +
      '<linearGradient id="gradBarActive" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#2563eb" />' +
      '<stop offset="100%" stop-color="#4f46e5" />' +
      '</linearGradient>' +
      '</defs>' +
      gridSvg +
      barsSvg +
      polylineSvg +
      '</svg>';
  }

  function renderAttitudeRadarChart(container, report) {
    if (!container) return;
    if (!report || report.sessions.length === 0) {
      container.innerHTML = '<div class="helper-small">Chưa có nhật ký chi tiết thái độ buổi học trong tháng này.</div>';
      return;
    }

    const W = 400;
    const H = 250;
    const cx = W / 2;
    const cy = H / 2 + 4;
    const maxR = 82;

    const axes = [
      { label: 'Tập trung', val: report.focusAvg, angle: -Math.PI / 2, lx: cx, ly: cy - maxR - 18, anchor: 'middle' },
      { label: 'BTVN', val: report.homeworkScore10, angle: 0, lx: cx + maxR + 14, ly: cy + 4, anchor: 'start' },
      { label: 'Cẩn thận KHTN', val: report.carefulnessAvg, angle: Math.PI / 2, lx: cx, ly: cy + maxR + 24, anchor: 'middle' },
      { label: 'Tư duy vận dụng', val: report.thinkingAvg, angle: Math.PI, lx: cx - maxR - 14, ly: cy + 4, anchor: 'end' }
    ];

    let ringsSvg = '';
    [2.5, 5, 7.5, 10].forEach(function (step) {
      const r = (step / 10) * maxR;
      const pts = axes
        .map(function (ax) {
          return (cx + Math.cos(ax.angle) * r).toFixed(1) + ',' + (cy + Math.sin(ax.angle) * r).toFixed(1);
        })
        .join(' ');
      ringsSvg += '<polygon points="' + pts + '" fill="none" stroke="' + (step === 10 ? '#cbd5e1' : '#e2e8f0') + '" stroke-width="1" />';
    });

    let spokesSvg = '';
    axes.forEach(function (ax) {
      const x2 = cx + Math.cos(ax.angle) * maxR;
      const y2 = cy + Math.sin(ax.angle) * maxR;
      spokesSvg += '<line x1="' + cx + '" y1="' + cy + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '" stroke="#cbd5e1" stroke-width="1" stroke-dasharray="3 3" />';
    });

    const dataPts = axes
      .map(function (ax) {
        const v = Math.max(0, Math.min(10, Number(ax.val) || 0));
        const r = (v / 10) * maxR;
        return (cx + Math.cos(ax.angle) * r).toFixed(1) + ',' + (cy + Math.sin(ax.angle) * r).toFixed(1);
      })
      .join(' ');

    let dotsAndLabels = '';
    axes.forEach(function (ax) {
      const v = Math.max(0, Math.min(10, Number(ax.val) || 0));
      const r = (v / 10) * maxR;
      const px = cx + Math.cos(ax.angle) * r;
      const py = cy + Math.sin(ax.angle) * r;
      dotsAndLabels +=
        '<circle cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="4.5" fill="#2563eb" stroke="#ffffff" stroke-width="2" />' +
        '<text x="' + ax.lx.toFixed(1) + '" y="' + ax.ly.toFixed(1) + '" text-anchor="' + ax.anchor + '" font-size="11.5" font-weight="700" fill="#1e293b">' +
        esc(ax.label) + ' (' + v + ')' +
        '</text>';
    });

    container.innerHTML =
      '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" height="248" role="img" aria-label="Biểu đồ thái độ học tập">' +
      ringsSvg +
      spokesSvg +
      '<polygon points="' + dataPts + '" fill="rgba(37, 99, 235, 0.20)" stroke="#2563eb" stroke-width="2.4" />' +
      dotsAndLabels +
      '</svg>';
  }

  function renderTestTrendChart(container, allStudentTests, activeMonthKey) {
    if (!container) return;
    const sorted = (allStudentTests || []).slice().sort(function (a, b) {
      return (a.date || '').localeCompare(b.date || '');
    });

    if (sorted.length === 0) {
      container.innerHTML = '<div class="helper-small">Chưa có bài kiểm tra nào được ghi nhận cho học sinh này.</div>';
      return;
    }

    const W = 460;
    const H = 205;
    const padL = 36;
    const padR = 24;
    const padT = 26;
    const padB = 38;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    let minScore = 4;
    sorted.forEach(function (t) {
      const s10 = (Number(t.score) / (Number(t.maxScore) || 10)) * 10;
      if (s10 < 4.5) minScore = 0;
    });
    const maxScore = 10;

    function yPos(val) {
      const clamped = Math.max(minScore, Math.min(maxScore, val));
      return padT + plotH - ((clamped - minScore) / (maxScore - minScore)) * plotH;
    }

    function xPos(idx) {
      if (sorted.length === 1) return padL + plotW / 2;
      return padL + (idx / (sorted.length - 1)) * plotW;
    }

    const yTicks = minScore === 0 ? [0, 5, 7, 8.5, 10] : [4, 6, 7.5, 8.5, 10];
    let gridSvg = '';
    yTicks.forEach(function (tv) {
      const y = yPos(tv);
      const isGoal = tv === 8.5;
      gridSvg +=
        '<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + y.toFixed(1) + '" stroke="' + (isGoal ? '#a7f3d0' : '#e2e8f0') + '" stroke-width="1" ' + (isGoal ? 'stroke-dasharray="4 3"' : '') + ' />' +
        '<text x="' + (padL - 7) + '" y="' + (y + 3.5).toFixed(1) + '" text-anchor="end" font-size="10.5" fill="#64748b">' + tv + '</text>';
    });

    const pts = [];
    sorted.forEach(function (t, i) {
      const s10 = Math.round(((Number(t.score) / (Number(t.maxScore) || 10)) * 10) * 10) / 10;
      pts.push({ x: xPos(i), y: yPos(s10), s10: s10, test: t });
    });

    let areaSvg = '';
    let lineSvg = '';
    if (pts.length >= 2) {
      const polyLine = pts.map(function (p) { return p.x.toFixed(1) + ',' + p.y.toFixed(1); }).join(' ');
      const areaPts =
        pts[0].x.toFixed(1) + ',' + (padT + plotH).toFixed(1) + ' ' +
        polyLine + ' ' +
        pts[pts.length - 1].x.toFixed(1) + ',' + (padT + plotH).toFixed(1);
      areaSvg = '<polygon points="' + areaPts + '" fill="url(#gradTestArea)" />';
      lineSvg = '<polyline points="' + polyLine + '" fill="none" stroke="#059669" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />';
    }

    let dotsSvg = '';
    pts.forEach(function (p) {
      const inActiveMonth = p.test.date && p.test.date.slice(0, 7) === activeMonthKey;
      const dateShort = p.test.date ? p.test.date.slice(8, 10) + '/' + p.test.date.slice(5, 7) : '';
      dotsSvg +=
        '<g>' +
        '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="' + (inActiveMonth ? '5.5' : '4') + '" fill="' + (inActiveMonth ? '#059669' : '#ffffff') + '" stroke="' + (inActiveMonth ? '#065f46' : '#059669') + '" stroke-width="2.2" />' +
        '<text x="' + p.x.toFixed(1) + '" y="' + (p.y - 10).toFixed(1) + '" text-anchor="middle" font-size="11" font-weight="' + (inActiveMonth ? '800' : '600') + '" fill="' + (inActiveMonth ? '#065f46' : '#475569') + '">' + p.s10 + '</text>' +
        '<text x="' + p.x.toFixed(1) + '" y="' + (H - 12) + '" text-anchor="middle" font-size="10" font-weight="' + (inActiveMonth ? '700' : '400') + '" fill="' + (inActiveMonth ? '#0f172a' : '#64748b') + '">' + esc(dateShort) + '</text>' +
        '</g>';
    });

    container.innerHTML =
      '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" height="205" role="img" aria-label="Biểu đồ xu hướng điểm kiểm tra">' +
      '<defs>' +
      '<linearGradient id="gradTestArea" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#10b981" stop-opacity="0.26" />' +
      '<stop offset="100%" stop-color="#10b981" stop-opacity="0.01" />' +
      '</linearGradient>' +
      '</defs>' +
      gridSvg +
      areaSvg +
      lineSvg +
      dotsSvg +
      '</svg>';
  }

  global.EduTrackCharts = {
    __factory: initCharts,
    renderMonthlyOverviewChart,
    renderAttitudeRadarChart,
    renderTestTrendChart
  };
})(window);
