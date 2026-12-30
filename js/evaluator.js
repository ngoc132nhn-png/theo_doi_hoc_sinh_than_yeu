/* ==========================================================================
   EduTrack KHTN - Hệ thống Tự động Tổng hợp & Đánh giá qua từng tháng
   ========================================================================== */
(function initEvaluator(global) {
  'use strict';

  function round1(num) {
    return Math.round((Number(num) || 0) * 10) / 10;
  }

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function formatMonthLabel(monthKey) {
    if (!monthKey || monthKey.indexOf('-') === -1) return monthKey || '';
    const parts = monthKey.split('-');
    return 'Tháng ' + parseInt(parts[1], 10) + '/' + parts[0];
  }

  function formatDateVN(isoDate) {
    if (!isoDate) return '';
    const parts = isoDate.split('-');
    if (parts.length !== 3) return isoDate;
    return parts[2] + '/' + parts[1] + '/' + parts[0];
  }

  function formatCurrencyVND(amount) {
    const num = Math.round(Number(amount) || 0);
    const sign = num < 0 ? '-' : '';
    const absStr = String(Math.abs(num)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return sign + absStr + ' ₫';
  }

  function stripVietnameseTones(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .replace(/[^a-zA-Z0-9\s-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function getMonthCalendarMatrix(monthKey) {
    const parts = String(monthKey || '2026-12').split('-');
    const year = parseInt(parts[0], 10) || 2026;
    const month = parseInt(parts[1], 10) || 12;
    const firstDate = new Date(year, month - 1, 1);
    const daysInMonth = new Date(year, month, 0).getDate();
    const firstMondayOffset = (firstDate.getDay() + 6) % 7;

    const now = new Date();
    const todayStr =
      now.getFullYear() +
      '-' +
      String(now.getMonth() + 1).padStart(2, '0') +
      '-' +
      String(now.getDate()).padStart(2, '0');

    const weekdayLabels = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];
    const days = [];

    for (let d = 1; d <= daysInMonth; d++) {
      const dd = String(d).padStart(2, '0');
      const mm = String(month).padStart(2, '0');
      const dateStr = year + '-' + mm + '-' + dd;
      const colIndex = (firstMondayOffset + d - 1) % 7;
      days.push({
        day: d,
        dateStr: dateStr,
        weekdayIndex: colIndex,
        weekdayLabel: weekdayLabels[colIndex],
        isWeekend: colIndex >= 5,
        isToday: dateStr === todayStr
      });
    }

    return {
      year: year,
      month: month,
      monthKey: year + '-' + String(month).padStart(2, '0'),
      daysInMonth: daysInMonth,
      firstMondayOffset: firstMondayOffset,
      weekdayLabels: weekdayLabels,
      days: days
    };
  }

  function getDayScheduleStatus(store, studentId, dateStr) {
    const markKey = studentId + '_' + dateStr;
    const mark = store.calendarMarks && store.calendarMarks[markKey];
    const ses = (store.sessions || []).find(function (s) {
      return s.studentId === studentId && s.date === dateStr;
    });

    if (mark && mark.status) {
      if (mark.status === 'none') {
        return { status: 'none', note: '', session: null };
      }
      return {
        status: mark.status,
        note: mark.note || (ses && ses.topic) || '',
        session: ses || null
      };
    }

    if (ses) {
      if (ses.attendance === 'present' || ses.attendance === 'late') {
        return {
          status: ses.isMakeup ? 'makeup' : 'taught',
          note: ses.topic || '',
          session: ses
        };
      }
      return {
        status: 'off',
        note: ses.note || 'Nghỉ / Dời lịch',
        session: ses
      };
    }

    return { status: 'none', note: '', session: null };
  }

  function computeMonthCalendarAndTuition(store, student, monthKey) {
    const matrix = getMonthCalendarMatrix(monthKey);
    let taughtDays = 0;
    let makeupDays = 0;
    let offDays = 0;

    const enrichedDays = matrix.days.map(function (d) {
      const st = getDayScheduleStatus(store, student.id, d.dateStr);
      if (st.status === 'taught') taughtDays++;
      else if (st.status === 'makeup') makeupDays++;
      else if (st.status === 'off') offDays++;
      return Object.assign({}, d, {
        status: st.status,
        note: st.note,
        hasSessionDetail: Boolean(st.session)
      });
    });

    const billableSessions = taughtDays + makeupDays;
    const feePerSession = Math.max(0, Number(student.feePerSession) || 0);
    const totalTuition = billableSessions * feePerSession;

    const payKey = student.id + '_' + monthKey;
    const payRec = (store.tuitionPayments && store.tuitionPayments[payKey]) || { paid: false, note: '' };

    const bank = (store.meta && store.meta.bankInfo) || {};
    const shortM = 'T' + matrix.month + ' ' + matrix.year;
    const transferContent = stripVietnameseTones('HP ' + shortM + ' ' + student.code).toUpperCase();

    let vietQrUrl = '';
    const cleanAcc = String(bank.accountNo || '').replace(/\s+/g, '');
    if (bank.bankCode && cleanAcc) {
      vietQrUrl =
        'https://img.vietqr.io/image/' +
        encodeURIComponent(bank.bankCode) +
        '-' +
        encodeURIComponent(cleanAcc) +
        '-compact2.png?amount=' +
        encodeURIComponent(totalTuition) +
        '&addInfo=' +
        encodeURIComponent(transferContent) +
        (bank.accountName ? '&accountName=' + encodeURIComponent(stripVietnameseTones(bank.accountName).toUpperCase()) : '');
    }

    return {
      matrix: matrix,
      days: enrichedDays,
      taughtDays: taughtDays,
      makeupDays: makeupDays,
      offDays: offDays,
      billableSessions: billableSessions,
      feePerSession: feePerSession,
      totalTuition: totalTuition,
      paid: Boolean(payRec.paid),
      paymentNote: payRec.note || '',
      transferContent: transferContent,
      vietQrUrl: vietQrUrl
    };
  }

  function getStudentMonths(store, studentId) {
    const monthSet = new Set();
    (store.sessions || []).forEach(function (s) {
      if (s.studentId === studentId && s.date && s.date.length >= 7) {
        monthSet.add(s.date.slice(0, 7));
      }
    });
    (store.tests || []).forEach(function (t) {
      if (t.studentId === studentId && t.date && t.date.length >= 7) {
        monthSet.add(t.date.slice(0, 7));
      }
    });
    Object.keys(store.calendarMarks || {}).forEach(function (key) {
      const prefix = studentId + '_';
      if (key.indexOf(prefix) === 0 && store.calendarMarks[key] && store.calendarMarks[key].status !== 'none') {
        const datePart = key.slice(prefix.length);
        if (datePart.length >= 7) monthSet.add(datePart.slice(0, 7));
      }
    });
    Object.keys(store.monthlyReviews || {}).forEach(function (key) {
      const prefix = studentId + '_';
      if (key.indexOf(prefix) === 0) {
        monthSet.add(key.slice(prefix.length));
      }
    });
    if (monthSet.size === 0) {
      const now = new Date();
      const ym = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
      monthSet.add(ym);
    }
    return Array.from(monthSet).sort();
  }

  function classifyTier(score100) {
    if (score100 >= 85) {
      return {
        code: 'excellent',
        label: 'Xuất sắc & Vững vàng',
        badgeClass: 'tier-excellent',
        shortAdvice: 'Duy trì phong độ và nâng cao các câu phân loại điểm 9-10.'
      };
    }
    if (score100 >= 73) {
      return {
        code: 'good',
        label: 'Tiến bộ Tốt',
        badgeClass: 'tier-good',
        shortAdvice: 'Đang đi đúng lộ trình, cần rèn thêm tính cẩn thận ở các dạng nâng cao.'
      };
    }
    if (score100 >= 60) {
      return {
        code: 'fair',
        label: 'Đạt yêu cầu — Cần bứt phá',
        badgeClass: 'tier-fair',
        shortAdvice: 'Cần tăng tỷ lệ hoàn thành BTVN và ôn kỹ các chuyên đề còn hổng.'
      };
    }
    return {
      code: 'warning',
      label: 'Cần sát sao & Bổ trợ gấp',
      badgeClass: 'tier-warning',
      shortAdvice: 'Gia sư và phụ huynh cần phối hợp nhắc nhở nề nếp BTVN và củng cố kiến thức gốc.'
    };
  }

  function findDefaultPlanForGap(topic, subject) {
    const presets = (global.EduTrackData && global.EduTrackData.STEM_GAP_PRESETS) || {};
    const subjectList = presets[subject] || [];
    for (let i = 0; i < subjectList.length; i++) {
      if (subjectList[i].topic.toLowerCase() === topic.toLowerCase()) {
        return subjectList[i].plan;
      }
    }
    const allKeys = Object.keys(presets);
    for (let k = 0; k < allKeys.length; k++) {
      const list = presets[allKeys[k]];
      for (let j = 0; j < list.length; j++) {
        if (list[j].topic.toLowerCase() === topic.toLowerCase()) {
          return list[j].plan;
        }
      }
    }
    return 'Ôn lại lý thuyết cốt lõi và luyện 5–10 bài tập tự luyện theo chuyên đề này vào đầu buổi tới.';
  }

  function computeRawMonthMetrics(store, student, monthKey) {
    const sessions = (store.sessions || [])
      .filter(function (s) {
        return s.studentId === student.id && s.date && s.date.slice(0, 7) === monthKey;
      })
      .sort(function (a, b) {
        return a.date.localeCompare(b.date);
      });

    const tests = (store.tests || [])
      .filter(function (t) {
        return t.studentId === student.id && t.date && t.date.slice(0, 7) === monthKey;
      })
      .sort(function (a, b) {
        return a.date.localeCompare(b.date);
      });

    const totalSessions = sessions.length;
    let presentCount = 0;
    let lateCount = 0;
    let excusedCount = 0;
    let absentCount = 0;
    let attendanceSum = 0;

    const activeSessions = [];
    sessions.forEach(function (s) {
      if (s.attendance === 'present') {
        presentCount++;
        attendanceSum += 100;
        activeSessions.push(s);
      } else if (s.attendance === 'late') {
        lateCount++;
        attendanceSum += 85;
        activeSessions.push(s);
      } else if (s.attendance === 'excused') {
        excusedCount++;
        attendanceSum += 75;
      } else {
        absentCount++;
        attendanceSum += 0;
      }
    });

    const calTuition = computeMonthCalendarAndTuition(store, student, monthKey);
    const attendedCount = Math.max(presentCount + lateCount, calTuition.billableSessions);
    const effectiveTotalSessions = Math.max(totalSessions, calTuition.billableSessions + calTuition.offDays);
    const attendanceRate = effectiveTotalSessions > 0 ? Math.round((attendedCount / effectiveTotalSessions) * 100) : 100;
    const attendanceScore100 =
      totalSessions > 0
        ? Math.round(attendanceSum / totalSessions)
        : calTuition.billableSessions > 0
        ? 95
        : 80;

    let homeworkRate = 0;
    let focusAvg = 0;
    let carefulnessAvg = 0;
    let thinkingAvg = 0;
    let understandingAvg = 0;
    let hwFull = 0, hwPartial = 0, hwNone = 0;

    if (activeSessions.length > 0) {
      let hwSum = 0, fSum = 0, cSum = 0, thSum = 0, uSum = 0;
      activeSessions.forEach(function (s) {
        const hw = Number(s.homeworkPct ?? 100);
        hwSum += hw;
        if (hw >= 90) hwFull++;
        else if (hw >= 40) hwPartial++;
        else hwNone++;

        fSum += Number(s.focus ?? 8);
        cSum += Number(s.carefulness ?? 8);
        thSum += Number(s.thinking ?? 8);
        uSum += Number(s.understanding ?? 8);
      });
      const n = activeSessions.length;
      homeworkRate = Math.round(hwSum / n);
      focusAvg = round1(fSum / n);
      carefulnessAvg = round1(cSum / n);
      thinkingAvg = round1(thSum / n);
      understandingAvg = round1(uSum / n);
    }

    const homeworkScore10 = round1(homeworkRate / 10);
    const attitudeAvg10 =
      activeSessions.length > 0
        ? round1(focusAvg * 0.25 + homeworkScore10 * 0.3 + carefulnessAvg * 0.25 + thinkingAvg * 0.2)
        : 0;

    let testAvg10 = null;
    let highestTest = null;
    let lowestTest = null;
    if (tests.length > 0) {
      let weightedSum = 0;
      let weightTotal = 0;
      tests.forEach(function (t) {
        const max = Number(t.maxScore) || 10;
        const norm10 = clamp((Number(t.score) / max) * 10, 0, 10);
        const w = Number(t.weight) || 1;
        weightedSum += norm10 * w;
        weightTotal += w;
        if (highestTest === null || norm10 > highestTest) highestTest = round1(norm10);
        if (lowestTest === null || norm10 < lowestTest) lowestTest = round1(norm10);
      });
      testAvg10 = round1(weightedSum / (weightTotal || 1));
    }

    let academicScore100 = 75;
    if (testAvg10 !== null && activeSessions.length > 0) {
      academicScore100 = Math.round((testAvg10 * 0.7 + understandingAvg * 0.3) * 10);
    } else if (testAvg10 !== null) {
      academicScore100 = Math.round(testAvg10 * 10);
    } else if (activeSessions.length > 0) {
      academicScore100 = Math.round(understandingAvg * 10);
    }

    return {
      monthKey,
      monthLabel: formatMonthLabel(monthKey),
      sessions,
      tests,
      calendarTuition: calTuition,
      totalSessions: effectiveTotalSessions,
      attendedCount,
      presentCount,
      lateCount,
      excusedCount,
      absentCount,
      attendanceRate,
      attendanceScore100,
      homeworkRate,
      homeworkBreakdown: { full: hwFull, partial: hwPartial, none: hwNone },
      homeworkScore10,
      focusAvg,
      carefulnessAvg,
      thinkingAvg,
      attitudeAvg10,
      understandingAvg,
      testAvg10,
      highestTest,
      lowestTest,
      academicScore100,
      hasData: effectiveTotalSessions > 0 || tests.length > 0
    };
  }

  function compileKnowledgeGaps(store, student, monthKey, raw) {
    const gapMap = {};
    const reviewKey = student.id + '_' + monthKey;
    const savedReview = (store.monthlyReviews && store.monthlyReviews[reviewKey]) || {};
    const savedStatuses = savedReview.gapStatuses || {};

    function registerGap(topicName, sourceText, isLowScoreTest) {
      const clean = String(topicName || '').trim();
      if (!clean) return;
      const normKey = clean.toLowerCase();
      if (!gapMap[normKey]) {
        gapMap[normKey] = {
          topic: clean,
          occurrences: 0,
          sources: [],
          lowScoreFlag: false
        };
      }
      gapMap[normKey].occurrences += 1;
      if (sourceText && gapMap[normKey].sources.indexOf(sourceText) === -1) {
        gapMap[normKey].sources.push(sourceText);
      }
      if (isLowScoreTest) {
        gapMap[normKey].lowScoreFlag = true;
      }
    }

    raw.sessions.forEach(function (s) {
      (s.gaps || []).forEach(function (g) {
        registerGap(g, 'Buổi ' + formatDateVN(s.date).slice(0, 5), Number(s.understanding) < 7);
      });
    });

    raw.tests.forEach(function (t) {
      const norm10 = (Number(t.score) / (Number(t.maxScore) || 10)) * 10;
      (t.errorTopics || []).forEach(function (g) {
        registerGap(g, 'KT ' + formatDateVN(t.date).slice(0, 5) + ' (' + round1(norm10) + 'đ)', norm10 < 7.5);
      });
    });

    (savedReview.customGaps || []).forEach(function (cg) {
      const clean = String(cg.topic || '').trim();
      if (!clean) return;
      const normKey = clean.toLowerCase();
      if (!gapMap[normKey]) {
        gapMap[normKey] = {
          topic: clean,
          occurrences: 1,
          sources: ['Gia sư bổ sung'],
          lowScoreFlag: false,
          customStatus: cg.status,
          customPlan: cg.plan
        };
      } else {
        gapMap[normKey].customStatus = cg.status;
        gapMap[normKey].customPlan = cg.plan;
      }
    });

    const list = Object.keys(gapMap).map(function (normKey) {
      const item = gapMap[normKey];
      const override = savedStatuses[item.topic] || {};
      let autoStatus = item.occurrences >= 2 || item.lowScoreFlag ? 'high' : 'improving';
      const finalStatus = override.status || item.customStatus || autoStatus;
      const finalPlan =
        override.plan || item.customPlan || findDefaultPlanForGap(item.topic, student.subject);

      return {
        topic: item.topic,
        occurrences: item.occurrences,
        sources: item.sources,
        status: finalStatus,
        plan: finalPlan
      };
    });

    const orderWeight = { high: 0, improving: 1, resolved: 2 };
    list.sort(function (a, b) {
      const wDiff = (orderWeight[a.status] ?? 1) - (orderWeight[b.status] ?? 1);
      if (wDiff !== 0) return wDiff;
      return b.occurrences - a.occurrences;
    });

    return list;
  }

  function generateAutoReviewText(student, report) {
    const mLabel = report.monthLabel;
    const highlightsParts = [];
    const concernsParts = [];
    const nextPlanParts = [];

    if (report.totalSessions > 0) {
      if (report.attendanceRate >= 95) {
        highlightsParts.push(
          'Trong ' + mLabel.toLowerCase() + ', ' + student.name + ' duy trì chuyên cần rất nghiêm túc (' +
          report.attendedCount + '/' + report.totalSessions + ' buổi)'
        );
      } else {
        highlightsParts.push(
          'Trong ' + mLabel.toLowerCase() + ', ' + student.name + ' đã tham gia ' +
          report.attendedCount + '/' + report.totalSessions + ' buổi học'
        );
      }

      if (report.homeworkRate >= 85) {
        highlightsParts.push('ý thức chuẩn bị bài tập về nhà đạt mức cao (' + report.homeworkRate + '%)');
      } else if (report.progress && report.progress.homeworkDelta > 10) {
        highlightsParts.push(
          'tỷ lệ hoàn thành BTVN tiến bộ rõ rệt (+' + report.progress.homeworkDelta + '% so với tháng trước)'
        );
      }
    }

    if (report.testAvg10 !== null) {
      let testSentence = 'Điểm kiểm tra trung bình tháng đạt ' + report.testAvg10 + '/10';
      if (report.progress && report.progress.testDelta !== null) {
        if (report.progress.testDelta >= 0.3) {
          testSentence += ' (tăng +' + report.progress.testDelta + ' điểm so với ' + report.progress.prevMonthLabel.toLowerCase() + ')';
        } else if (report.progress.testDelta > -0.2) {
          testSentence += ' (giữ phong độ ổn định so với tháng trước)';
        }
      }
      highlightsParts.push(testSentence);
    }

    if (report.focusAvg >= 8.2) {
      highlightsParts.push('Trong giờ học môn ' + student.subject + ', con tập trung tốt (' + report.focusAvg + '/10) và chủ động trao đổi với gia sư');
    }
    if (report.carefulnessAvg >= 8.2) {
      highlightsParts.push('kỹ năng trình bày và tính toán cẩn thận (' + report.carefulnessAvg + '/10), hạn chế đáng kể lỗi mất điểm đáng tiếc');
    }

    if (report.homeworkRate < 75 && report.sessions.length > 0) {
      concernsParts.push(
        'Tỷ lệ hoàn thành bài tập về nhà mới đạt ' + report.homeworkRate + '%, cần dành thời gian ôn bài cố định giữa hai buổi học để không quên dạng bài.'
      );
    }
    if (report.carefulnessAvg > 0 && report.carefulnessAvg < 7.8) {
      concernsParts.push(
        'Độ cẩn thận khi biến đổi, tính toán và trình bày đang ở mức ' + report.carefulnessAvg + '/10 — đôi khi hiểu đúng hướng giải nhưng vẫn mất điểm thành phần do vội vàng.'
      );
    }
    const activeGaps = (report.knowledgeGaps || []).filter(function (g) {
      return g.status !== 'resolved';
    });
    if (activeGaps.length > 0) {
      const topTopics = activeGaps.slice(0, 2).map(function (g) {
        return '"' + g.topic + '"';
      });
      concernsParts.push('Các mảng kiến thức cần ưu tiên củng cố thêm gồm: ' + topTopics.join('; ') + '.');
    }
    if (concernsParts.length === 0) {
      concernsParts.push(
        'Nền tảng cơ bản đã nắm vững; cần thử sức thêm với các câu hỏi vận dụng cao để rèn tốc độ và tâm lý phòng thi.'
      );
    }

    if (activeGaps.length > 0) {
      nextPlanParts.push('Dành 15–20 phút đầu mỗi buổi tháng tới để rà soát và luyện chuyên sâu phần ' + activeGaps[0].topic.toLowerCase() + '.');
    }
    if (report.testAvg10 !== null) {
      const nextTarget = round1(Math.min(9.5, Math.max(8.0, report.testAvg10 + 0.5)));
      nextPlanParts.push('Mục tiêu điểm kiểm tra định kỳ tháng tới hướng tới mốc ' + nextTarget + '+/10 gắn với lộ trình "' + (student.goal || 'nắm chắc kiến thức trên lớp') + '".');
    } else {
      nextPlanParts.push('Tổ chức bài kiểm tra đánh giá chuyên đề định kỳ để đo lường khả năng tự giải độc lập.');
    }

    return {
      highlights: highlightsParts.length > 0 ? highlightsParts.join('; ') + '.' : 'Học sinh giữ thái độ học tập tích cực trong các buổi học.',
      concerns: concernsParts.join(' '),
      nextPlan: nextPlanParts.join(' ')
    };
  }

  function evaluateStudentTimeline(store, studentId) {
    const student = (store.students || []).find(function (s) {
      return s.id === studentId;
    });
    if (!student) return { months: [], byMonth: {} };

    const months = getStudentMonths(store, studentId);
    const rawList = months.map(function (m) {
      return computeRawMonthMetrics(store, student, m);
    });

    const byMonth = {};
    let prevActiveRaw = null;

    rawList.forEach(function (raw) {
      let progress = {
        hasPrev: false,
        prevMonthKey: null,
        prevMonthLabel: null,
        testDelta: null,
        attitudeDelta: null,
        homeworkDelta: null,
        carefulnessDelta: null,
        understandingDelta: null,
        overallDelta: null,
        progressScore100: 78,
        summaryLabel: 'Tháng cơ sở đầu tiên'
      };

      if (prevActiveRaw && raw.hasData) {
        const testDelta =
          raw.testAvg10 !== null && prevActiveRaw.testAvg10 !== null
            ? round1(raw.testAvg10 - prevActiveRaw.testAvg10)
            : null;
        const attitudeDelta = round1(raw.attitudeAvg10 - prevActiveRaw.attitudeAvg10);
        const homeworkDelta = raw.homeworkRate - prevActiveRaw.homeworkRate;
        const carefulnessDelta = round1(raw.carefulnessAvg - prevActiveRaw.carefulnessAvg);
        const understandingDelta = round1(raw.understandingAvg - prevActiveRaw.understandingAvg);

        let pScore = 76;
        if (testDelta !== null) {
          pScore += testDelta * 14;
          if (raw.testAvg10 >= 8.5 && testDelta >= -0.2) pScore = Math.max(pScore, 88);
        } else {
          pScore += understandingDelta * 10;
        }
        pScore += attitudeDelta * 5 + (homeworkDelta / 10) * 2;
        pScore = Math.round(clamp(pScore, 45, 100));

        let summaryLabel = 'Giữ nhịp độ ổn định';
        if ((testDelta !== null && testDelta >= 0.4) || pScore >= 86) {
          summaryLabel = 'Tiến bộ rõ rệt';
        } else if ((testDelta !== null && testDelta <= -0.4) || pScore < 66) {
          summaryLabel = 'Có dấu hiệu chững lại';
        } else if (attitudeDelta >= 0.4 || homeworkDelta >= 15) {
          summaryLabel = 'Thái độ & nề nếp khởi sắc';
        }

        progress = {
          hasPrev: true,
          prevMonthKey: prevActiveRaw.monthKey,
          prevMonthLabel: prevActiveRaw.monthLabel,
          testDelta,
          attitudeDelta,
          homeworkDelta,
          carefulnessDelta,
          understandingDelta,
          overallDelta: null,
          progressScore100: pScore,
          summaryLabel
        };
      } else if (raw.hasData && raw.academicScore100 >= 85) {
        progress.progressScore100 = 86;
      }

      const attitudeScore100 = raw.sessions.length > 0 ? Math.round(raw.attitudeAvg10 * 10) : 80;
      const overallScore100 = raw.hasData
        ? Math.round(
            raw.attendanceScore100 * 0.2 +
              attitudeScore100 * 0.3 +
              raw.academicScore100 * 0.35 +
              progress.progressScore100 * 0.15
          )
        : 0;

      if (prevActiveRaw && byMonth[prevActiveRaw.monthKey]) {
        progress.overallDelta = overallScore100 - byMonth[prevActiveRaw.monthKey].overallScore100;
      }

      const tier = classifyTier(overallScore100);
      const knowledgeGaps = compileKnowledgeGaps(store, student, raw.monthKey, raw);

      const report = Object.assign({}, raw, {
        attitudeScore100,
        overallScore100,
        tier,
        progress,
        knowledgeGaps
      });

      const autoReview = generateAutoReviewText(student, report);
      const savedReview = (store.monthlyReviews && store.monthlyReviews[student.id + '_' + raw.monthKey]) || null;

      report.autoReview = autoReview;
      report.review = {
        approved: Boolean(savedReview && savedReview.approved),
        highlights: (savedReview && savedReview.highlights) || autoReview.highlights,
        concerns: (savedReview && savedReview.concerns) || autoReview.concerns,
        nextPlan: (savedReview && savedReview.nextPlan) || autoReview.nextPlan,
        isCustomized: Boolean(savedReview && (savedReview.highlights || savedReview.concerns || savedReview.nextPlan))
      };

      byMonth[raw.monthKey] = report;
      if (raw.hasData) {
        prevActiveRaw = raw;
      }
    });

    return {
      student,
      months,
      byMonth
    };
  }

  global.EduTrackEvaluator = {
    __factory: initEvaluator,
    round1,
    formatMonthLabel,
    formatDateVN,
    formatCurrencyVND,
    stripVietnameseTones,
    getMonthCalendarMatrix,
    getDayScheduleStatus,
    computeMonthCalendarAndTuition,
    getStudentMonths,
    classifyTier,
    findDefaultPlanForGap,
    generateAutoReviewText,
    evaluateStudentTimeline
  };
})(window);
