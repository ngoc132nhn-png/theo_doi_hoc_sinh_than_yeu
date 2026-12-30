/* ==========================================================================
   EduTrack KHTN - Điều khiển Ứng dụng (Cổng Phụ huynh & Trang Quản lý Gia sư)
   ========================================================================== */
(function initApp(global) {
  'use strict';

  const Data = global.EduTrackData;
  const Eval = global.EduTrackEvaluator;
  const Charts = global.EduTrackCharts;

  const IS_READONLY_PARENT = Boolean(global.__EDUTRACK_READONLY_PARENT__);
  const TUTOR_SESSION_KEY = 'edutrack_khtn_tutor_unlocked';

  const initialActiveSlug =
    !IS_READONLY_PARENT && typeof Data.getActiveTutorSlug === 'function' ? Data.getActiveTutorSlug() : '';
  let store = Data.loadStore(initialActiveSlug || undefined);
  let publicMetaOverride = null;
  let autoSyncTimer = null;
  let isCloudSyncing = false;

  const state = {
    mode: 'parent',
    classroomSlug: '',
    activeTutorSlug: initialActiveSlug,
    tutorUnlocked:
      !IS_READONLY_PARENT &&
      sessionStorage.getItem(TUTOR_SESSION_KEY) === '1' &&
      Boolean(initialActiveSlug || !(typeof Data.isSupabaseConfigured === 'function' && Data.isSupabaseConfigured())),
    tutorTab: 'students',
    activeStudentId: null,
    activeMonthKey: null,
    sessionDraftGaps: [],
    testDraftGaps: [],
    evalDraftGaps: {}
  };

  function getBasePageUrl() {
    return window.location.href.split('?')[0].split('#')[0];
  }

  function getClassroomShareUrl(slug) {
    const clean = typeof Data.normalizeTutorSlug === 'function' ? Data.normalizeTutorSlug(slug) : String(slug || '').trim().toLowerCase();
    const base = getBasePageUrl();
    return clean ? base + '?lop=' + encodeURIComponent(clean) : base;
  }

  function copyTextToClipboard(text, okMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        showToast(okMsg || ('Đã sao chép: ' + text));
      });
    } else {
      window.prompt('Sao chép đường dẫn:', text);
    }
  }

  function $(id) {
    return document.getElementById(id);
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function uid(prefix) {
    return prefix + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function todayISO() {
    const d = new Date();
    return (
      d.getFullYear() +
      '-' +
      String(d.getMonth() + 1).padStart(2, '0') +
      '-' +
      String(d.getDate()).padStart(2, '0')
    );
  }

  function currentMonthISO() {
    return todayISO().slice(0, 7);
  }

  function showToast(msg) {
    const box = $('toast-container');
    if (!box) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 3400);
  }

  function openModal(id) {
    const m = $(id);
    if (m) m.classList.remove('hidden');
  }

  function closeModal(id) {
    const m = $(id);
    if (m) m.classList.add('hidden');
  }

  function syncBrandAndNav() {
    const meta = publicMetaOverride || store.meta || {};
    if ($('brand-title')) {
      $('brand-title').textContent = meta.centerTitle || 'Hệ Thống Theo Dõi Tiến Độ Học Tập';
    }
    if ($('brand-subtitle')) {
      $('brand-subtitle').textContent =
        (meta.tutorName ? meta.tutorName + ' • ' : '') + 'Toán & Khoa Học Tự Nhiên';
    }

    if (IS_READONLY_PARENT) {
      if ($('btn-switch-tutor')) $('btn-switch-tutor').classList.add('hidden');
    } else {
      const lbl = $('label-switch-tutor');
      if (lbl) {
        lbl.textContent = state.tutorUnlocked ? 'Quản lý Gia sư (Đang mở)' : 'Dành cho Gia sư';
      }
    }

    if ($('btn-switch-parent')) {
      $('btn-switch-parent').classList.toggle('active', state.mode === 'parent');
    }
    if ($('btn-switch-tutor')) {
      $('btn-switch-tutor').classList.toggle('active', state.mode === 'tutor');
    }
    if ($('view-parent')) {
      $('view-parent').classList.toggle('hidden', state.mode !== 'parent');
    }
    if ($('view-tutor')) {
      $('view-tutor').classList.toggle('hidden', state.mode !== 'tutor');
    }
  }

  function getEffectiveTutorProfile() {
    const def = (Data.DEFAULT_TUTOR_PROFILE) || {};
    const localProf = (store.meta && store.meta.tutorProfile) || {};
    const cloudProf = (!state.tutorUnlocked && publicMetaOverride && publicMetaOverride.tutorProfile) || {};
    const base = Object.assign({}, def, localProf, cloudProf);
    ['stats', 'achievements', 'experiences', 'commitments'].forEach(function (k) {
      if (!Array.isArray(base[k]) || base[k].length === 0) {
        base[k] = Array.isArray(def[k]) ? def[k] : [];
      }
    });
    return base;
  }

  function sanitizeHttpUrl(rawUrl) {
    const s = String(rawUrl || '').trim();
    if (!s) return '';
    if (/^(javascript|data|vbscript):/i.test(s)) return '';
    if (/^https?:\/\//i.test(s)) return s;
    return 'https://' + s.replace(/^\/+/, '');
  }

  function splitTitleAndDesc(line) {
    const txt = String(line || '').trim();
    const idx = txt.indexOf('|');
    if (idx !== -1) {
      return {
        title: txt.slice(0, idx).trim(),
        desc: txt.slice(idx + 1).trim()
      };
    }
    return { title: txt, desc: '' };
  }

  function renderPublicTutorShowcase(forceShow) {
    const container = $('public-tutor-showcase');
    if (!container) return;
    const prof = getEffectiveTutorProfile();
    const shouldShow = Boolean(forceShow) || prof.showPublicProfile !== false;
    container.classList.toggle('hidden', !shouldShow);
    if (!shouldShow) {
      container.innerHTML = '';
      return;
    }

    const displayName = prof.displayName || (store.meta && store.meta.tutorName) || 'Gia sư Toán & KHTN';
    const phoneDisplay = String(prof.phone || (store.meta && store.meta.tutorPhone) || '').trim();
    const phoneDigits = phoneDisplay.replace(/[^0-9+]/g, '');
    const zaloDigits = String(prof.zalo || phoneDisplay || '').replace(/[^0-9]/g, '');
    const fbUrl = sanitizeHttpUrl(prof.facebookUrl);
    const emailClean = String(prof.email || '').trim();

    const initials = displayName
      .split(/\s+/)
      .slice(-2)
      .map(function (w) { return w.charAt(0).toUpperCase(); })
      .join('');

    const avatarHtml = prof.avatarDataUrl
      ? '<img class="tutor-avatar-lg" src="' + esc(prof.avatarDataUrl) + '" alt="' + esc(displayName) + '" />'
      : '<div class="tutor-avatar-lg">' + esc(initials || 'GS') + '</div>';

    const ctaParts = [];
    if (zaloDigits) {
      ctaParts.push(
        '<a class="btn btn-sm btn-cta-zalo" href="https://zalo.me/' + esc(zaloDigits) + '" target="_blank" rel="noopener noreferrer">💬 Nhắn Zalo tư vấn</a>'
      );
    }
    if (phoneDigits) {
      ctaParts.push(
        '<a class="btn btn-sm btn-emerald" href="tel:' + esc(phoneDigits) + '">📞 Gọi: ' + esc(phoneDisplay) + '</a>'
      );
    }
    if (fbUrl) {
      ctaParts.push(
        '<a class="btn btn-sm btn-cta-light" href="' + esc(fbUrl) + '" target="_blank" rel="noopener noreferrer">🌐 Facebook Gia sư</a>'
      );
    }
    if (emailClean && emailClean.indexOf('@') !== -1) {
      ctaParts.push(
        '<a class="btn btn-sm btn-cta-light" href="mailto:' + esc(emailClean) + '">✉️ ' + esc(emailClean) + '</a>'
      );
    }

    const statsHtml = (prof.stats || [])
      .slice(0, 4)
      .map(function (st) {
        return (
          '<div class="tutor-stat-card">' +
          '<div class="tutor-stat-val">' + esc(st.value || '') + '</div>' +
          '<div class="tutor-stat-lbl">' + esc(st.label || '') + '</div>' +
          '</div>'
        );
      })
      .join('');

    const achHtml = (prof.achievements || [])
      .map(function (line) {
        return (
          '<li class="achievement-item">' +
          '<span class="ach-icon">✔</span>' +
          '<span>' + esc(line) + '</span>' +
          '</li>'
        );
      })
      .join('');

    const expHtml = (prof.experiences || [])
      .map(function (line) {
        const parts = splitTitleAndDesc(line);
        return (
          '<div class="exp-item">' +
          '<div class="exp-title">' + esc(parts.title) + '</div>' +
          (parts.desc ? '<p class="exp-desc">' + esc(parts.desc) + '</p>' : '') +
          '</div>'
        );
      })
      .join('');

    const commitHtml = (prof.commitments || [])
      .map(function (line) {
        const parts = splitTitleAndDesc(line);
        return (
          '<div class="commitment-card">' +
          '<strong>🤝 ' + esc(parts.title) + '</strong>' +
          (parts.desc ? '<p>' + esc(parts.desc) + '</p>' : '') +
          '</div>'
        );
      })
      .join('');

    container.innerHTML =
      '<div class="tutor-profile-card">' +
      '<div class="tutor-hero-banner">' +
      '<div class="tutor-avatar-frame">' +
      avatarHtml +
      '<span class="tutor-verified-pill">✓ Gia sư tận tâm</span>' +
      '</div>' +
      '<div class="tutor-hero-info">' +
      '<span class="tutor-hero-eyebrow">HỒ SƠ &amp; UY TÍN GIA SƯ</span>' +
      '<h2 class="tutor-hero-name">' + esc(displayName) + '</h2>' +
      (prof.headline ? '<p class="tutor-hero-headline">' + esc(prof.headline) + '</p>' : '') +
      '<div class="tutor-hero-tags">' +
      (prof.education ? '<span class="tutor-hero-tag">🎓 ' + esc(prof.education) + '</span>' : '') +
      (prof.subjectsText ? '<span class="tutor-hero-tag">📘 ' + esc(prof.subjectsText) + '</span>' : '') +
      '</div>' +
      (ctaParts.length > 0 ? '<div class="tutor-hero-ctas">' + ctaParts.join('') + '</div>' : '') +
      '</div>' +
      '</div>' +

      '<div class="tutor-showcase-body">' +
      (prof.bio ? '<blockquote class="tutor-bio-quote">“' + esc(prof.bio) + '”</blockquote>' : '') +
      (statsHtml ? '<div class="tutor-stats-grid">' + statsHtml + '</div>' : '') +

      '<div class="tutor-cred-grid">' +
      '<div class="tutor-cred-panel">' +
      '<h3 class="tutor-cred-title">🏅 Thành tích &amp; Kết quả học sinh</h3>' +
      '<ul class="achievement-list">' + achHtml + '</ul>' +
      '</div>' +
      '<div class="tutor-cred-panel">' +
      '<h3 class="tutor-cred-title">📚 Kinh nghiệm giảng dạy</h3>' +
      '<div class="exp-timeline">' + expHtml + '</div>' +
      '</div>' +
      '</div>' +

      (commitHtml
        ? '<h3 class="tutor-cred-title" style="margin-bottom:12px">🛡️ Phương pháp &amp; Cam kết đồng hành cùng Phụ huynh</h3>' +
          '<div class="tutor-commitments-grid">' + commitHtml + '</div>'
        : '') +

      '<div class="tutor-contact-strip">' +
      '<div class="tutor-contact-meta">' +
      '<strong>📞 Liên hệ trao đổi học tập &amp; đăng ký học thử cùng Gia sư</strong>' +
      (prof.teachingMode ? '<span>🖥️ Hình thức: ' + esc(prof.teachingMode) + '</span>' : '') +
      (prof.locationText ? '<span>📍 Khu vực / Lịch: ' + esc(prof.locationText) + '</span>' : '') +
      (phoneDisplay ? '<span>📱 SĐT / Zalo: <strong>' + esc(phoneDisplay) + '</strong></span>' : '') +
      '</div>' +
      '<div class="toolbar-btns">' +
      (zaloDigits
        ? '<a class="btn btn-primary btn-sm" href="https://zalo.me/' + esc(zaloDigits) + '" target="_blank" rel="noopener noreferrer">💬 Nhắn Zalo ngay</a>'
        : '') +
      (phoneDigits
        ? '<a class="btn btn-emerald btn-sm" href="tel:' + esc(phoneDigits) + '">📞 Gọi điện tư vấn</a>'
        : '') +
      '</div>' +
      '</div>' +
      '</div>' +
      '</div>';
  }

  function renderReportTutorContactCard() {
    const box = $('report-tutor-contact-card');
    if (!box) return;
    const prof = getEffectiveTutorProfile();
    const displayName = prof.displayName || (store.meta && store.meta.tutorName) || 'Gia sư phụ trách';
    const phoneDisplay = String(prof.phone || (store.meta && store.meta.tutorPhone) || '').trim();
    const phoneDigits = phoneDisplay.replace(/[^0-9+]/g, '');
    const zaloDigits = String(prof.zalo || phoneDisplay || '').replace(/[^0-9]/g, '');

    const avatarMini = prof.avatarDataUrl
      ? '<img src="' + esc(prof.avatarDataUrl) + '" alt="' + esc(displayName) + '" style="width:54px;height:54px;border-radius:14px;object-fit:cover;border:2px solid #93c5fd" />'
      : '<div style="width:54px;height:54px;border-radius:14px;background:#eff6ff;border:2px solid #93c5fd;display:flex;align-items:center;justify-content:center;font-size:1.5rem">👨‍🏫</div>';

    box.innerHTML =
      '<div class="report-tutor-mini">' +
      '<div class="report-tutor-mini-left">' +
      avatarMini +
      '<div>' +
      '<span class="section-eyebrow" style="margin:0">GIA SƯ PHỤ TRÁCH</span>' +
      '<strong style="font-size:1rem;color:#0f172a">' + esc(displayName) + '</strong>' +
      '<div class="helper-tiny" style="margin:2px 0 0">' + esc(prof.headline || prof.teachingMode || '') + '</div>' +
      '</div>' +
      '</div>' +
      '<div class="toolbar-btns">' +
      (zaloDigits
        ? '<a class="btn btn-primary btn-sm" href="https://zalo.me/' + esc(zaloDigits) + '" target="_blank" rel="noopener noreferrer">💬 Nhắn Zalo trao đổi</a>'
        : '') +
      (phoneDigits
        ? '<a class="btn btn-emerald btn-sm" href="tel:' + esc(phoneDigits) + '">📞 ' + esc(phoneDisplay) + '</a>'
        : '') +
      '<button type="button" class="btn btn-outline btn-sm" data-open-full-bio="1">👨‍🏫 Xem Hồ sơ &amp; Thành tích</button>' +
      '</div>' +
      '</div>';
  }

  function jumpToTutorBioPage() {
    const hasBioContext = Boolean(IS_READONLY_PARENT || state.classroomSlug || state.tutorUnlocked || publicMetaOverride);
    state.mode = 'parent';
    syncBrandAndNav();
    $('parent-report-container').classList.add('hidden');
    $('parent-lookup-wrapper').classList.remove('hidden');
    renderParentLanding();
    if (!hasBioContext) {
      const cta = $('public-platform-tutor-cta');
      if (cta) cta.scrollIntoView({ behavior: 'smooth', block: 'center' });
      showToast('Mỗi gia sư có 1 trang Hồ sơ riêng tại link ?lop=<mã-lớp>. Hãy đăng nhập hoặc tạo tài khoản!');
      return;
    }
    renderPublicTutorShowcase(true);
    setTimeout(function () {
      const target = $('public-tutor-showcase');
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }

  // ==================== CỔNG TRA CỨU PHỤ HUYNH ====================
  function renderParentLanding() {
    const isMultiCloud = !IS_READONLY_PARENT && typeof Data.isSupabaseConfigured === 'function' && Data.isSupabaseConfigured();
    const ctaBox = $('public-platform-tutor-cta');
    if (ctaBox) {
      const showPlatformCta = isMultiCloud && !state.classroomSlug;
      ctaBox.classList.toggle('hidden', !showPlatformCta);
    }

    const ctxBanner = $('classroom-context-banner');
    const ctxText = $('classroom-context-text');
    if (ctxBanner && ctxText) {
      if (state.classroomSlug && !IS_READONLY_PARENT) {
        const clsName =
          (publicMetaOverride && (publicMetaOverride.centerTitle || publicMetaOverride.tutorName)) ||
          state.classroomSlug;
        ctxText.textContent = '🏫 Phòng tra cứu của: ' + clsName + ' (@' + state.classroomSlug + ')';
        ctxBanner.classList.remove('hidden');
      } else {
        ctxBanner.classList.add('hidden');
      }
    }

    const demoBox = $('demo-codes-box');
    const chipsContainer = $('demo-code-chips');
    if (demoBox && chipsContainer) {
      const hasDemoContext = !isMultiCloud || Boolean(state.classroomSlug) || state.tutorUnlocked;
      const shouldShowDemo =
        !IS_READONLY_PARENT &&
        hasDemoContext &&
        Boolean(
          (publicMetaOverride ? publicMetaOverride.showDemoCodesOnLanding : store.meta && store.meta.showDemoCodesOnLanding)
        );

      const chipsList =
        publicMetaOverride && Array.isArray(publicMetaOverride.demoChips)
          ? publicMetaOverride.demoChips
          : store.students.slice(0, 6);

      demoBox.classList.toggle('hidden', !shouldShowDemo || chipsList.length === 0);
      if (shouldShowDemo && chipsList.length > 0) {
        chipsContainer.innerHTML = chipsList
          .map(function (st) {
            return (
              '<button type="button" class="demo-chip" data-demo-code="' +
              esc(st.code) +
              '">' +
              esc(st.code) +
              ' — ' +
              esc(st.name) +
              ' (' +
              esc(st.subject) +
              ')</button>'
            );
          })
          .join('');
      }
    }

    const shouldShowShowcase = !isMultiCloud || Boolean(state.classroomSlug) || state.tutorUnlocked || Boolean(publicMetaOverride);
    if (shouldShowShowcase) {
      renderPublicTutorShowcase(false);
    } else if ($('public-tutor-showcase')) {
      $('public-tutor-showcase').classList.add('hidden');
      $('public-tutor-showcase').innerHTML = '';
    }
  }

  function mergeStudentSliceIntoStore(slice) {
    if (!slice || !slice.student) return null;
    const stu = slice.student;
    if (slice.meta) {
      store.meta = Object.assign({}, store.meta || {}, {
        centerTitle: slice.meta.centerTitle || (store.meta && store.meta.centerTitle),
        tutorName: slice.meta.tutorName || (store.meta && store.meta.tutorName),
        tutorPhone: slice.meta.tutorPhone !== undefined ? slice.meta.tutorPhone : (store.meta && store.meta.tutorPhone),
        bankInfo: slice.meta.bankInfo || (store.meta && store.meta.bankInfo),
        tutorProfile: slice.meta.tutorProfile || (store.meta && store.meta.tutorProfile)
      });
    }
    const existingIdx = (store.students || []).findIndex(function (s) {
      return s.id === stu.id || String(s.code || '').toUpperCase() === String(stu.code || '').toUpperCase();
    });
    if (existingIdx !== -1) {
      store.students[existingIdx] = stu;
    } else {
      store.students.push(stu);
    }

    const prefix = stu.id + '_';
    store.sessions = (store.sessions || []).filter(function (s) { return s.studentId !== stu.id; }).concat(slice.sessions || []);
    store.tests = (store.tests || []).filter(function (t) { return t.studentId !== stu.id; }).concat(slice.tests || []);

    ['monthlyReviews', 'calendarMarks', 'tuitionPayments'].forEach(function (mapName) {
      store[mapName] = store[mapName] || {};
      Object.keys(store[mapName]).forEach(function (k) {
        if (k.indexOf(prefix) === 0) delete store[mapName][k];
      });
      const incoming = slice[mapName] || {};
      Object.keys(incoming).forEach(function (k) {
        store[mapName][k] = incoming[k];
      });
    });

    return stu;
  }

  let pendingDisambiguationMatches = [];

  function openMatchedStudentSlice(match, preferredMonthKey) {
    if (!match || !match.slice) return;
    if (match.publicMeta) {
      publicMetaOverride = match.publicMeta;
    }
    if (match.tutorSlug && !state.classroomSlug) {
      state.classroomSlug = match.tutorSlug;
    }
    const found = mergeStudentSliceIntoStore(match.slice);
    if (!found) return;
    syncBrandAndNav();
    $('lookup-error').classList.add('hidden');
    if ($('lookup-disambiguation-box')) $('lookup-disambiguation-box').classList.add('hidden');
    openStudentReport(found, preferredMonthKey);
  }

  async function lookupAndOpenStudentByCode(rawCode, preferredMonthKey) {
    const cleanCode = String(rawCode || '').trim().toUpperCase().replace(/\s+/g, '');
    if (!cleanCode) return;

    const btn = $('btn-lookup-submit');
    const prevTxt = btn ? btn.textContent : '';
    const disBox = $('lookup-disambiguation-box');
    if (disBox) disBox.classList.add('hidden');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Đang tải dữ liệu...';
    }

    let foundLocal = null;
    try {
      if (!IS_READONLY_PARENT && typeof Data.lookupStudentMultiTenant === 'function') {
        const res = await Data.lookupStudentMultiTenant(cleanCode, state.classroomSlug || null);
        const matches = (res && Array.isArray(res.matches)) ? res.matches : [];
        if (matches.length === 1) {
          if (btn) {
            btn.disabled = false;
            btn.textContent = prevTxt || 'Xem báo cáo học tập';
          }
          openMatchedStudentSlice(matches[0], preferredMonthKey);
          return;
        }
        if (matches.length > 1 && disBox) {
          pendingDisambiguationMatches = matches;
          disBox.innerHTML =
            '<div class="disambiguation-title">🔎 Có ' + matches.length + ' gia sư cùng sử dụng mã <code>' + esc(cleanCode) + '</code>. Vui lòng chọn đúng Gia sư của con:</div>' +
            '<div class="disambiguation-list">' +
            matches
              .map(function (m, idx) {
                return (
                  '<button type="button" class="tutor-pick-btn" data-pick-match-idx="' + idx + '">' +
                  '<div><strong>' + esc(m.centerTitle || m.tutorDisplayName) + '</strong><br/><small style="color:#64748b">Gia sư: ' + esc(m.tutorDisplayName) + ' • Mã lớp: @' + esc(m.tutorSlug) + '</small></div>' +
                  '<span style="color:#2563eb;font-weight:700">Chọn →</span>' +
                  '</button>'
                );
              })
              .join('') +
            '</div>';
          disBox.classList.remove('hidden');
          $('lookup-error').classList.add('hidden');
          if (btn) {
            btn.disabled = false;
            btn.textContent = prevTxt || 'Xem báo cáo học tập';
          }
          return;
        }
      }
    } catch (e) {}

    if (state.tutorUnlocked || IS_READONLY_PARENT || !(typeof Data.isSupabaseConfigured === 'function' && Data.isSupabaseConfigured())) {
      foundLocal = findStudentByCode(cleanCode);
    }

    if (btn) {
      btn.disabled = false;
      btn.textContent = prevTxt || 'Xem báo cáo học tập';
    }

    if (!foundLocal) {
      $('lookup-error').textContent =
        'Không tìm thấy Mã học sinh "' + String(rawCode).trim() + '"' + (state.classroomSlug ? (' trong lớp @' + state.classroomSlug) : '') + '. Vui lòng kiểm tra lại mã do gia sư cung cấp.';
      $('lookup-error').classList.remove('hidden');
      return;
    }

    $('lookup-error').classList.add('hidden');
    openStudentReport(foundLocal, preferredMonthKey);
  }

  function updateCloudSyncUi(statusText) {
    const hdrBtn = $('btn-sync-cloud-header');
    const stEl = $('gh-sync-status-text');
    const cfg = typeof Data.getCloudConfig === 'function' ? Data.getCloudConfig() : null;
    const isMultiCloud = typeof Data.isSupabaseConfigured === 'function' && Data.isSupabaseConfigured() && Boolean(state.activeTutorSlug);
    const hasTok = isMultiCloud || (typeof Data.getCloudToken === 'function' && Boolean(Data.getCloudToken()));

    if (hdrBtn) {
      if (isCloudSyncing) {
        hdrBtn.textContent = '⏳ Đang đồng bộ...';
        hdrBtn.disabled = true;
      } else if (hasTok) {
        hdrBtn.textContent = '☁️ Đồng bộ lên Web';
        hdrBtn.disabled = false;
      } else {
        hdrBtn.textContent = '☁️ Đồng bộ lên Web';
        hdrBtn.disabled = false;
      }
    }

    if (stEl) {
      if (statusText) {
        stEl.textContent = statusText;
      } else if (isMultiCloud) {
        const lastStr = cfg && cfg.lastSyncedAt ? new Date(cfg.lastSyncedAt).toLocaleString('vi-VN') : 'Chưa rõ';
        stEl.textContent = '✅ Đang kết nối đám mây riêng của tài khoản @' + state.activeTutorSlug + ' • Lần đồng bộ gần nhất: ' + lastStr;
      } else if (hasTok && cfg) {
        const lastStr = cfg.lastSyncedAt ? new Date(cfg.lastSyncedAt).toLocaleString('vi-VN') : 'Chưa rõ';
        stEl.textContent = '✅ Đã kết nối kho ' + cfg.owner + '/' + cfg.repo + ' • Lần đồng bộ gần nhất: ' + lastStr;
      } else {
        stEl.textContent = 'ℹ️ Vui lòng đăng nhập tài khoản Gia sư để bật tự động đồng bộ đám mây.';
      }
    }
  }

  async function runCloudSyncNow(silent) {
    if (IS_READONLY_PARENT) return { ok: false };
    const pushFn = typeof Data.pushStoreToCloud === 'function' ? Data.pushStoreToCloud : Data.pushStoreToGitHub;
    if (typeof pushFn !== 'function') return { ok: false };
    if (isCloudSyncing) return { ok: false, busy: true };

    isCloudSyncing = true;
    updateCloudSyncUi('⏳ Đang mã hóa & đồng bộ dữ liệu lên đám mây...');
    const res = await pushFn(store);
    isCloudSyncing = false;

    if (res && res.ok) {
      updateCloudSyncUi('✅ Đã đồng bộ lên đám mây lúc ' + new Date(res.syncedAt).toLocaleTimeString('vi-VN') + ' — Phụ huynh F5 là thấy ngay!');
      if (!silent) {
        showToast('✅ Đã đồng bộ lên Web thành công! Phụ huynh mở link lớp bấm F5 sẽ thấy dữ liệu mới.');
      }
    } else {
      updateCloudSyncUi('⚠️ ' + ((res && res.error) || 'Không đồng bộ được.'));
      if (!silent) {
        showToast('⚠️ ' + ((res && res.error) || 'Lỗi đồng bộ đám mây.'));
      }
    }
    return res;
  }

  function scheduleAutoCloudSync() {
    if (IS_READONLY_PARENT || !state.tutorUnlocked) return;
    const isMultiCloud = typeof Data.isSupabaseConfigured === 'function' && Data.isSupabaseConfigured() && Boolean(state.activeTutorSlug);
    if (!isMultiCloud && (typeof Data.getCloudToken !== 'function' || !Data.getCloudToken())) return;
    const cfg = Data.getCloudConfig();
    if (!cfg || !cfg.autoSync) return;
    if (autoSyncTimer) clearTimeout(autoSyncTimer);
    updateCloudSyncUi('⏳ Đã lưu tạm trên máy — sẽ tự đồng bộ lên đám mây sau 2 giây...');
    autoSyncTimer = setTimeout(function () {
      autoSyncTimer = null;
      runCloudSyncNow(true);
    }, 2000);
  }

  function findStudentByCode(rawCode) {
    const target = String(rawCode || '').trim().toUpperCase();
    if (!target) return null;
    return (
      (store.students || []).find(function (s) {
        return String(s.code || '').trim().toUpperCase() === target;
      }) || null
    );
  }

  function openStudentReport(student, preferredMonthKey) {
    state.mode = 'parent';
    state.activeStudentId = student.id;
    const timeline = Eval.evaluateStudentTimeline(store, student.id);
    const months = timeline.months;
    if (preferredMonthKey && months.indexOf(preferredMonthKey) !== -1) {
      state.activeMonthKey = preferredMonthKey;
    } else {
      state.activeMonthKey = months[months.length - 1];
    }

    syncBrandAndNav();
    $('parent-lookup-wrapper').classList.add('hidden');
    $('parent-report-container').classList.remove('hidden');
    renderStudentDashboard(student, timeline);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function formatDeltaBadge(val, suffix, digits) {
    if (val === null || val === undefined || isNaN(val)) {
      return '<span class="delta-badge delta-flat">Kỳ cơ sở</span>';
    }
    const num = digits ? Eval.round1(val) : Math.round(val);
    if (num > 0) {
      return '<span class="delta-badge delta-up">▲ +' + num + (suffix || '') + '</span>';
    }
    if (num < 0) {
      return '<span class="delta-badge delta-down">▼ ' + num + (suffix || '') + '</span>';
    }
    return '<span class="delta-badge delta-flat">▬ Ổn định</span>';
  }

  function renderStudentDashboard(student, timeline) {
    const monthKey = state.activeMonthKey;
    const report = timeline.byMonth[monthKey];
    if (!report) return;

    const initials = student.name
      .split(/\s+/)
      .slice(-2)
      .map(function (w) { return w.charAt(0).toUpperCase(); })
      .join('');

    $('report-student-header').innerHTML =
      '<div class="student-banner-inner">' +
      '<div class="stu-avatar-row">' +
      '<div class="stu-avatar">' + esc(initials || 'HS') + '</div>' +
      '<div>' +
      '<div class="stu-meta-pills">' +
      '<span class="stu-pill stu-pill-code">Mã HS: ' + esc(student.code) + '</span>' +
      '<span class="stu-pill">' + esc(student.grade) + '</span>' +
      '<span class="stu-pill">Môn: ' + esc(student.subject) + '</span>' +
      '</div>' +
      '<h1 class="stu-banner-name">' + esc(student.name) + '</h1>' +
      '<p class="stu-banner-sub">' +
      (student.schedule ? '🗓️ Lịch học: ' + esc(student.schedule) : '') +
      (student.parentName ? ' • 👨‍👩‍👦 ' + esc(student.parentName) : '') +
      '</p>' +
      '</div>' +
      '</div>' +
      '<div class="stu-goal-box">' +
      '<span class="stu-goal-label">🎯 Mục tiêu học tập trọng tâm</span>' +
      '<p class="stu-goal-text">' + esc(student.goal || 'Nắm vững kiến thức nền tảng và nâng cao điểm số định kỳ.') + '</p>' +
      '</div>' +
      '</div>';

    $('report-month-tabs').innerHTML = timeline.months
      .map(function (mk) {
        const activeCls = mk === monthKey ? ' active' : '';
        return (
          '<button type="button" class="month-tab-btn' +
          activeCls +
          '" data-report-month="' +
          esc(mk) +
          '">' +
          esc(Eval.formatMonthLabel(mk)) +
          '</button>'
        );
      })
      .join('');

    const testValHtml =
      report.testAvg10 !== null
        ? report.testAvg10 + ' <small>/ 10</small>'
        : 'Chưa KT';
    const testFootHtml =
      report.testAvg10 !== null
        ? (report.progress.hasPrev && report.progress.testDelta !== null
            ? formatDeltaBadge(report.progress.testDelta, 'đ', true) + '<span>so với ' + esc(report.progress.prevMonthLabel) + '</span>'
            : '<span>Qua ' + report.tests.length + ' bài kiểm tra</span>')
        : '<span>Độ hiểu bài lớp: ' + report.understandingAvg + '/10</span>';

    $('report-kpi-grid').innerHTML =
      '<div class="kpi-card">' +
      '<div class="kpi-top"><span class="kpi-label">Điểm Đánh giá Tháng</span><span class="kpi-icon icon-blue">🏆</span></div>' +
      '<div class="kpi-value">' + report.overallScore100 + ' <small>/ 100</small></div>' +
      '<div class="kpi-foot">' +
      (report.progress.hasPrev && report.progress.overallDelta !== null
        ? formatDeltaBadge(report.progress.overallDelta, ' điểm', false)
        : '<span class="delta-badge delta-flat">' + esc(report.tier.label) + '</span>') +
      '</div>' +
      '</div>' +

      '<div class="kpi-card">' +
      '<div class="kpi-top"><span class="kpi-label">Tiến trình &amp; Chuyên cần</span><span class="kpi-icon icon-emerald">📅</span></div>' +
      '<div class="kpi-value">' + report.attendedCount + '/' + report.totalSessions + ' <small>buổi</small></div>' +
      '<div class="kpi-foot"><span class="delta-badge delta-up">' + report.attendanceRate + '% tham gia</span><span>Hiểu bài: ' + report.understandingAvg + '/10</span></div>' +
      '</div>' +

      '<div class="kpi-card">' +
      '<div class="kpi-top"><span class="kpi-label">Thái độ &amp; BTVN</span><span class="kpi-icon icon-amber">✍️</span></div>' +
      '<div class="kpi-value">' + report.attitudeAvg10 + ' <small>/ 10</small></div>' +
      '<div class="kpi-foot"><span>Hoàn thành BTVN: <strong>' + report.homeworkRate + '%</strong></span></div>' +
      '</div>' +

      '<div class="kpi-card">' +
      '<div class="kpi-top"><span class="kpi-label">Điểm Kiểm tra TB</span><span class="kpi-icon icon-emerald">📈</span></div>' +
      '<div class="kpi-value">' + testValHtml + '</div>' +
      '<div class="kpi-foot">' + testFootHtml + '</div>' +
      '</div>';

    renderParentCalendarAndTuition(student, report);

    $('title-monthly-eval').textContent =
      'Đánh giá tổng hợp ' + report.monthLabel + ' & Nhận xét của Gia sư';
    $('badge-monthly-tier').innerHTML =
      '<span class="tier-badge ' + report.tier.badgeClass + '">' +
      '🏅 Xếp loại: ' + esc(report.tier.label) +
      (report.review.approved ? ' • ✓ Gia sư đã duyệt' : '') +
      '</span>';

    $('report-monthly-review').innerHTML =
      '<div class="review-item review-positive">' +
      '<div class="review-item-title"><span>🌟 Điểm sáng &amp; Sự tiến bộ trong tháng</span></div>' +
      '<p>' + esc(report.review.highlights) + '</p>' +
      '</div>' +
      '<div class="review-item review-concern">' +
      '<div class="review-item-title"><span>⚠️ Vấn đề cần lưu ý &amp; khắc phục</span></div>' +
      '<p>' + esc(report.review.concerns) + '</p>' +
      '</div>' +
      '<div class="review-item review-plan">' +
      '<div class="review-item-title"><span>🚀 Định hướng &amp; Mục tiêu tháng tới</span></div>' +
      '<p>' + esc(report.review.nextPlan) + '</p>' +
      '</div>';

    const allMonthReports = timeline.months.map(function (m) {
      return timeline.byMonth[m];
    });
    Charts.renderMonthlyOverviewChart($('chart-monthly-overview'), allMonthReports, monthKey);

    $('table-monthly-history').innerHTML =
      '<table class="data-table">' +
      '<thead><tr>' +
      '<th>Kỳ tháng</th>' +
      '<th>Số buổi</th>' +
      '<th>Hoàn thành BTVN</th>' +
      '<th>Thái độ &amp; Cẩn thận</th>' +
      '<th>Điểm TB Kiểm tra</th>' +
      '<th>Điểm Tổng hợp</th>' +
      '<th>Xếp loại tháng</th>' +
      '<th>Sự tiến bộ</th>' +
      '</tr></thead><tbody>' +
      allMonthReports
        .slice()
        .reverse()
        .map(function (rep) {
          const rowCls = rep.monthKey === monthKey ? ' class="highlight-row"' : '';
          return (
            '<tr' + rowCls + '>' +
            '<td><strong>' + esc(rep.monthLabel) + '</strong></td>' +
            '<td>' + rep.attendedCount + '/' + rep.totalSessions + ' buổi</td>' +
            '<td>' + rep.homeworkRate + '%</td>' +
            '<td>' + rep.attitudeAvg10 + '/10 <small>(Cẩn thận: ' + rep.carefulnessAvg + ')</small></td>' +
            '<td><strong>' + (rep.testAvg10 !== null ? rep.testAvg10 + '/10' : '—') + '</strong></td>' +
            '<td><strong>' + rep.overallScore100 + '/100</strong></td>' +
            '<td><span class="tier-badge ' + rep.tier.badgeClass + '" style="padding:3px 10px;font-size:0.76rem">' + esc(rep.tier.label) + '</span></td>' +
            '<td>' + esc(rep.progress.summaryLabel) + '</td>' +
            '</tr>'
          );
        })
        .join('') +
      '</tbody></table>';

    Charts.renderAttitudeRadarChart($('chart-attitude-radar'), report);

    const attItems = [
      { label: 'Mức độ tập trung & chủ động trong giờ', score: report.focusAvg, cls: '' },
      { label: 'Ý thức hoàn thành Bài tập về nhà (' + report.homeworkRate + '%)', score: report.homeworkScore10, cls: 'fill-emerald' },
      { label: 'Tính cẩn thận khi biến đổi, tính toán & trình bày', score: report.carefulnessAvg, cls: report.carefulnessAvg < 7.5 ? 'fill-amber' : '' },
      { label: 'Tư duy vận dụng công thức & tự đặt câu hỏi', score: report.thinkingAvg, cls: '' }
    ];

    $('attitude-details').innerHTML =
      '<div class="attitude-bars-list">' +
      attItems
        .map(function (it) {
          const pct = Math.min(100, Math.round((Number(it.score) || 0) * 10));
          return (
            '<div class="att-bar-row">' +
            '<div class="att-bar-head"><span>' + esc(it.label) + '</span><strong>' + it.score + ' / 10</strong></div>' +
            '<div class="progress-track"><div class="progress-fill ' + it.cls + '" style="width:' + pct + '%"></div></div>' +
            '</div>'
          );
        })
        .join('') +
      '</div>';

    const prog = report.progress;
    $('progress-deltas').innerHTML =
      '<div class="delta-mini-card">' +
      '<span class="delta-mini-label">Nhận định tiến bộ</span>' +
      '<div class="delta-mini-val">' + esc(prog.summaryLabel) + '</div>' +
      '</div>' +
      '<div class="delta-mini-card">' +
      '<span class="delta-mini-label">Biến động Điểm KT</span>' +
      '<div class="delta-mini-val">' +
      (prog.hasPrev && prog.testDelta !== null
        ? formatDeltaBadge(prog.testDelta, ' điểm', true)
        : '<span class="delta-badge delta-flat">Kỳ đầu / Chưa đối chiếu</span>') +
      '</div>' +
      '</div>' +
      '<div class="delta-mini-card">' +
      '<span class="delta-mini-label">Biến động Độ cẩn thận</span>' +
      '<div class="delta-mini-val">' +
      (prog.hasPrev
        ? formatDeltaBadge(prog.carefulnessDelta, 'đ', true)
        : '<span class="delta-badge delta-flat">' + report.carefulnessAvg + '/10</span>') +
      '</div>' +
      '</div>';

    const allStudentTests = (store.tests || []).filter(function (t) {
      return t.studentId === student.id;
    });
    Charts.renderTestTrendChart($('chart-test-trend'), allStudentTests, monthKey);

    if (report.tests.length === 0) {
      $('report-test-list').innerHTML =
        '<p class="helper-small mt-12">Trong ' + esc(report.monthLabel.toLowerCase()) + ' chưa có bài kiểm tra định kỳ riêng.</p>';
    } else {
      $('report-test-list').innerHTML =
        '<div class="mt-12">' +
        '<h4 class="panel-subtitle">Chi tiết bài kiểm tra trong ' + esc(report.monthLabel) + '</h4>' +
        report.tests
          .map(function (t) {
            return (
              '<div class="history-item" style="margin-bottom:8px">' +
              '<div class="history-item-top">' +
              '<div><span class="history-item-title">' + esc(t.title) + '</span>' +
              '<div class="history-item-meta">' + esc(Eval.formatDateVN(t.date)) + ' • ' + esc(t.type) + '</div></div>' +
              '<span class="tier-badge tier-good">' + esc(t.score) + '/' + esc(t.maxScore || 10) + ' đ</span>' +
              '</div>' +
              (t.comment ? '<div style="font-size:0.83rem;color:#334155">' + esc(t.comment) + '</div>' : '') +
              '</div>'
            );
          })
          .join('') +
        '</div>';
    }

    const gaps = report.knowledgeGaps || [];
    const highCount = gaps.filter(function (g) { return g.status === 'high'; }).length;
    const impCount = gaps.filter(function (g) { return g.status === 'improving'; }).length;
    const resCount = gaps.filter(function (g) { return g.status === 'resolved'; }).length;

    $('gaps-summary-badges').innerHTML =
      '<span class="gap-status-pill pill-high">🔴 Cần ưu tiên: ' + highCount + '</span>' +
      '<span class="gap-status-pill pill-improving">🟡 Đang cải thiện: ' + impCount + '</span>' +
      '<span class="gap-status-pill pill-resolved">🟢 Đã khắc phục: ' + resCount + '</span>';

    if (gaps.length === 0) {
      $('report-knowledge-gaps').innerHTML =
        '<div class="alert alert-success">Tuyệt vời! Trong ' + esc(report.monthLabel.toLowerCase()) + ', học sinh nắm chắc toàn bộ kiến thức đã học, chưa phát hiện lỗ hổng đáng chú ý.</div>';
    } else {
      const statusMeta = {
        high: { cls: 'gap-high', pillCls: 'pill-high', text: '🔴 Cần ưu tiên bổ sung' },
        improving: { cls: 'gap-improving', pillCls: 'pill-improving', text: '🟡 Đang cải thiện — luyện thêm' },
        resolved: { cls: 'gap-resolved', pillCls: 'pill-resolved', text: '🟢 Đã khắc phục tốt' }
      };
      $('report-knowledge-gaps').innerHTML = gaps
        .map(function (g) {
          const sm = statusMeta[g.status] || statusMeta.improving;
          return (
            '<div class="gap-card ' + sm.cls + '">' +
            '<div>' +
            '<div class="gap-top">' +
            '<span class="gap-status-pill ' + sm.pillCls + '">' + sm.text + '</span>' +
            '<span class="gap-sources">Ghi nhận ' + g.occurrences + ' lần</span>' +
            '</div>' +
            '<div class="gap-topic">' + esc(g.topic) + '</div>' +
            '<div class="gap-sources">Nguồn phát hiện: ' + esc(g.sources.join(', ')) + '</div>' +
            '</div>' +
            '<div class="gap-plan-box"><strong>🛠️ Hướng bù đắp của Gia sư:</strong> ' + esc(g.plan) + '</div>' +
            '</div>'
          );
        })
        .join('');
    }

    const curriculum = student.curriculum || [];
    if (curriculum.length === 0) {
      $('report-curriculum-list').innerHTML =
        '<p class="helper-small">Đang cập nhật danh mục chuyên đề cho học sinh.</p>';
    } else {
      $('report-curriculum-list').innerHTML = curriculum
        .map(function (c) {
          const pct = Math.max(0, Math.min(100, Number(c.progress) || 0));
          const barCls = pct >= 85 ? 'fill-emerald' : pct < 60 ? 'fill-amber' : '';
          return (
            '<div class="curr-card">' +
            '<div class="curr-head"><span>' + esc(c.title) + '</span><strong>' + pct + '%</strong></div>' +
            '<div class="progress-track"><div class="progress-fill ' + barCls + '" style="width:' + pct + '%"></div></div>' +
            '</div>'
          );
        })
        .join('');
    }

    $('title-session-log').textContent =
      'Nhật ký chi tiết từng buổi dạy trong ' + report.monthLabel + ' (' + report.sessions.length + ' buổi)';

    const attMap = {
      present: '<span class="delta-badge delta-up">Có mặt</span>',
      late: '<span class="delta-badge delta-flat">Đi muộn</span>',
      excused: '<span class="delta-badge delta-flat">Nghỉ có phép</span>',
      absent: '<span class="delta-badge delta-down">Nghỉ KP</span>'
    };

    if (report.sessions.length === 0) {
      $('report-session-list').innerHTML =
        '<p class="helper-small">Chưa có nhật ký chi tiết buổi học nào trong tháng này.</p>';
    } else {
      $('report-session-list').innerHTML =
        '<table class="data-table">' +
        '<thead><tr>' +
        '<th>Ngày học</th>' +
        '<th>Nội dung / Chuyên đề</th>' +
        '<th>Chuyên cần</th>' +
        '<th>BTVN</th>' +
        '<th>Hiểu bài &amp; Cẩn thận</th>' +
        '<th>Nhận xét buổi học &amp; Lưu ý</th>' +
        '</tr></thead><tbody>' +
        report.sessions
          .slice()
          .reverse()
          .map(function (s) {
            const gapNote =
              s.gaps && s.gaps.length > 0
                ? '<div style="margin-top:4px;font-size:0.78rem;color:#be123c">🎯 Cần lưu ý: ' + esc(s.gaps.join('; ')) + '</div>'
                : '';
            return (
              '<tr>' +
              '<td style="white-space:nowrap"><strong>' + esc(Eval.formatDateVN(s.date)) + '</strong></td>' +
              '<td><strong>' + esc(s.topic) + '</strong></td>' +
              '<td>' + (attMap[s.attendance] || 'Có mặt') + '</td>' +
              '<td><strong>' + Number(s.homeworkPct ?? 100) + '%</strong></td>' +
              '<td style="white-space:nowrap">Hiểu: <strong>' + s.understanding + '</strong>/10<br/><small>Cẩn thận: ' + s.carefulness + '/10</small></td>' +
              '<td>' + esc(s.note || 'Hoàn thành nội dung theo kế hoạch.') + gapNote + '</td>' +
              '</tr>'
            );
          })
          .join('') +
        '</tbody></table>';
    }

    renderReportTutorContactCard();

    const meta = store.meta || {};
    $('report-footer-contact').textContent =
      'Phiếu đánh giá được tổng hợp từ dữ liệu học tập thực tế • ' +
      (meta.tutorName || 'Gia sư phụ trách') +
      (meta.tutorPhone ? ' • Liên hệ trao đổi: ' + meta.tutorPhone : '');
  }

  function renderParentCalendarAndTuition(student, report) {
    const cal = report.calendarTuition || Eval.computeMonthCalendarAndTuition(store, student, report.monthKey);
    if ($('title-parent-calendar')) {
      $('title-parent-calendar').textContent =
        'Bảng lịch dạy chi tiết ' + report.monthLabel + ' & Học phí cần đóng';
    }

    if ($('badge-parent-payment-status')) {
      if (cal.paid) {
        $('badge-parent-payment-status').innerHTML =
          '<span class="tier-badge tier-excellent">✅ Đã hoàn thành học phí ' + esc(report.monthLabel) + '</span>';
      } else if (cal.totalTuition > 0) {
        $('badge-parent-payment-status').innerHTML =
          '<span class="tier-badge tier-fair">💳 Học phí cần đóng: ' + esc(Eval.formatCurrencyVND(cal.totalTuition)) + '</span>';
      } else {
        $('badge-parent-payment-status').innerHTML =
          '<span class="delta-badge delta-flat">Chưa phát sinh buổi tính phí</span>';
      }
    }

    if ($('parent-calendar-legend')) {
      $('parent-calendar-legend').innerHTML =
        '<span class="legend-chip"><i class="legend-dot dot-taught"></i> Đã học chính khóa: <strong>' + cal.taughtDays + ' buổi</strong></span>' +
        '<span class="legend-chip"><i class="legend-dot dot-makeup"></i> Học bù: <strong>' + cal.makeupDays + ' buổi</strong></span>' +
        '<span class="legend-chip"><i class="legend-dot dot-off"></i> Nghỉ / Dời lịch: <strong>' + cal.offDays + '</strong> <small>(không tính phí)</small></span>' +
        '<span class="legend-chip" style="margin-left:auto;color:#047857">👉 Tổng tính học phí: <strong>' + cal.billableSessions + ' buổi</strong></span>';
    }

    if ($('parent-calendar-grid')) {
      let cellsHtml = '';
      for (let e = 0; e < cal.matrix.firstMondayOffset; e++) {
        cellsHtml += '<div class="cal-cell cal-empty"></div>';
      }
      cal.days.forEach(function (d) {
        const cls = ['cal-cell'];
        if (d.isWeekend) cls.push('cal-weekend');
        if (d.isToday) cls.push('cal-today');
        if (d.status !== 'none') cls.push('status-' + d.status);

        let badgeHtml = '';
        if (d.status === 'taught') {
          badgeHtml = '<div class="cal-status-badge badge-cal-taught">☑️ Đã học</div>';
        } else if (d.status === 'makeup') {
          badgeHtml = '<div class="cal-status-badge badge-cal-makeup">🔄 Học bù</div>';
        } else if (d.status === 'off') {
          badgeHtml = '<div class="cal-status-badge badge-cal-off">⏸️ Nghỉ/Dời</div>';
        }

        cellsHtml +=
          '<div class="' + cls.join(' ') + '" title="' + esc(d.note || '') + '">' +
          '<div class="cal-cell-top">' +
          '<span class="cal-day-num">' + d.day + (d.isToday ? ' <span class="cal-today-dot">Nay</span>' : '') + '</span>' +
          (d.status === 'taught' || d.status === 'makeup'
            ? '<span style="color:#059669;font-size:0.85rem;font-weight:800">✓</span>'
            : '') +
          '</div>' +
          badgeHtml +
          (d.note ? '<div class="cal-cell-note">' + esc(d.note) + '</div>' : '<div></div>') +
          '</div>';
      });
      $('parent-calendar-grid').innerHTML = cellsHtml;
    }

    const bank = (store.meta && store.meta.bankInfo) || {};
    const useCustomImg =
      (bank.qrMode === 'image' && bank.customQrDataUrl) || (!cal.vietQrUrl && bank.customQrDataUrl);
    const qrSrc = useCustomImg ? bank.customQrDataUrl : cal.vietQrUrl;

    let qrSectionHtml = '';
    if (qrSrc) {
      qrSectionHtml =
        '<div class="qr-payment-box">' +
        '<div style="font-size:0.82rem;font-weight:700;color:#1e293b">📲 Quét mã QR để nộp học phí cho Gia sư</div>' +
        '<div class="qr-image-frame">' +
        '<img src="' + esc(qrSrc) + '" alt="Mã QR nộp học phí" />' +
        '</div>' +
        '<div class="bank-details-list">' +
        (bank.bankName
          ? '<div class="bank-detail-row"><span>Ngân hàng:</span><strong>' + esc(bank.bankName) + '</strong></div>'
          : '') +
        (bank.accountNo
          ? '<div class="bank-detail-row"><span>Số tài khoản:</span><span><strong>' + esc(bank.accountNo) + '</strong> <button type="button" class="btn-cal-mini no-print" data-copy-text="' + esc(bank.accountNo) + '">Copy</button></span></div>'
          : '') +
        (bank.accountName
          ? '<div class="bank-detail-row"><span>Chủ tài khoản:</span><strong>' + esc(bank.accountName) + '</strong></div>'
          : '') +
        '<div class="bank-detail-row"><span>Nội dung CK:</span><span><code>' + esc(cal.transferContent) + '</code> <button type="button" class="btn-cal-mini no-print" data-copy-text="' + esc(cal.transferContent) + '">Copy</button></span></div>' +
        '</div>' +
        '</div>';
    } else {
      qrSectionHtml =
        '<div class="qr-payment-box">' +
        '<div class="helper-small mb-0">' +
        (state.tutorUnlocked && !IS_READONLY_PARENT
          ? '💡 Bạn chưa nhập Số tài khoản hoặc tải ảnh QR. Hãy vào mục <strong>📅 Lịch dạy &amp; Học phí / QR</strong> của Gia sư để cài đặt mã QR hiển thị tại đây.'
          : 'Thông tin mã QR chuyển khoản đang được gia sư cập nhật. Phụ huynh vui lòng liên hệ trực tiếp gia sư để nộp học phí.') +
        '</div>' +
        '</div>';
    }

    const sessionDetailNote =
      cal.makeupDays > 0
        ? ' (' + cal.taughtDays + ' chính khóa + ' + cal.makeupDays + ' học bù)'
        : '';

    $('parent-tuition-card').innerHTML =
      '<div class="tuition-bill-header">' +
      '<div><span class="section-eyebrow" style="margin:0">PHIẾU BÁO HỌC PHÍ</span><strong>' + esc(report.monthLabel) + '</strong></div>' +
      (cal.paid
        ? '<span class="delta-badge delta-up">✅ Đã thanh toán</span>'
        : '<span class="delta-badge delta-flat">⏳ Chờ thanh toán</span>') +
      '</div>' +

      '<div class="tuition-rows">' +
      '<div class="tuition-row"><span>Mức học phí mỗi buổi:</span><strong>' + esc(Eval.formatCurrencyVND(cal.feePerSession)) + ' / buổi</strong></div>' +
      '<div class="tuition-row"><span>Số buổi đã học trên lịch:</span><strong>' + cal.billableSessions + ' buổi' + esc(sessionDetailNote) + '</strong></div>' +
      '</div>' +

      '<div class="tuition-total-box">' +
      '<div>' +
      '<span class="tuition-total-label">TỔNG HỌC PHÍ CẦN ĐÓNG</span>' +
      '<span class="tuition-total-formula">' + esc(Eval.formatCurrencyVND(cal.feePerSession)) + ' × ' + cal.billableSessions + ' buổi</span>' +
      '</div>' +
      '<div class="tuition-total-amount">' + esc(Eval.formatCurrencyVND(cal.totalTuition)) + '</div>' +
      '</div>' +

      (cal.paymentNote
        ? '<div class="alert alert-info" style="padding:8px 12px;font-size:0.81rem;margin-bottom:12px">📌 ' + esc(cal.paymentNote) + '</div>'
        : '') +
      qrSectionHtml;
  }

  // ==================== ĐĂNG NHẬP & ĐĂNG KÝ TÀI KHOẢN GIA SƯ ====================
  function switchAuthModalTab(tab) {
    const isReg = tab === 'register';
    if ($('tab-auth-login')) $('tab-auth-login').classList.toggle('active', !isReg);
    if ($('tab-auth-register')) $('tab-auth-register').classList.toggle('active', isReg);
    if ($('form-tutor-login')) $('form-tutor-login').classList.toggle('hidden', isReg);
    if ($('form-tutor-register')) $('form-tutor-register').classList.toggle('hidden', !isReg);
    if ($('modal-auth-title')) {
      $('modal-auth-title').textContent = isReg
        ? '✨ Tạo tài khoản Gia sư miễn phí'
        : '🔐 Đăng nhập Quản lý Gia sư';
    }
    if ($('login-error')) $('login-error').classList.add('hidden');
    if ($('register-error')) $('register-error').classList.add('hidden');
    if (isReg && $('input-reg-slug')) {
      setTimeout(function () { $('input-reg-slug').focus(); }, 60);
    } else if (!isReg && $('input-login-slug')) {
      setTimeout(function () {
        if ($('input-login-slug').value) {
          $('input-tutor-password').focus();
        } else {
          $('input-login-slug').focus();
        }
      }, 60);
    }
  }

  function openAuthModal(preferredMode) {
    if (IS_READONLY_PARENT) return;
    if ($('input-login-slug')) {
      $('input-login-slug').value = state.classroomSlug || state.activeTutorSlug || '';
    }
    if ($('login-password-hint')) $('login-password-hint').classList.add('hidden');
    if ($('login-error')) $('login-error').classList.add('hidden');
    if ($('register-error')) $('register-error').classList.add('hidden');
    if ($('input-tutor-password')) $('input-tutor-password').value = '';
    openModal('modal-tutor-login');
    switchAuthModalTab(preferredMode === 'register' ? 'register' : 'login');
  }

  function promptOrOpenTutorPortal() {
    if (IS_READONLY_PARENT) return;
    if (state.tutorUnlocked && state.activeTutorSlug) {
      state.mode = 'tutor';
      syncBrandAndNav();
      renderTutorPortal();
      return;
    }
    openAuthModal('login');
  }

  function switchTutorTab(tabName) {
    state.tutorTab = tabName;
    document.querySelectorAll('.tutor-tab-btn').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-tab') === tabName);
    });
    ['students', 'calendar', 'sessions', 'tests', 'evaluations', 'profile', 'settings'].forEach(function (t) {
      const panel = $('tutor-panel-' + t);
      if (panel) panel.classList.toggle('hidden', t !== tabName);
    });

    if (tabName === 'students') renderTutorStudentsTab();
    if (tabName === 'calendar') renderTutorCalendarTab();
    if (tabName === 'sessions') renderTutorSessionsTab();
    if (tabName === 'tests') renderTutorTestsTab();
    if (tabName === 'evaluations') renderTutorEvaluationsTab();
    if (tabName === 'profile') renderTutorProfileTab();
    if (tabName === 'settings') renderTutorSettingsTab();
  }

  function renderTutorProfileTab() {
    const prof = getEffectiveTutorProfile();
    const meta = store.meta || {};

    if ($('prof-show-public')) $('prof-show-public').checked = prof.showPublicProfile !== false;
    if ($('prof-display-name')) $('prof-display-name').value = prof.displayName || meta.tutorName || '';
    if ($('prof-center-title')) $('prof-center-title').value = meta.centerTitle || '';
    if ($('prof-headline')) $('prof-headline').value = prof.headline || '';
    if ($('prof-education')) $('prof-education').value = prof.education || '';
    if ($('prof-subjects')) $('prof-subjects').value = prof.subjectsText || '';
    if ($('prof-phone')) $('prof-phone').value = prof.phone || meta.tutorPhone || '';
    if ($('prof-zalo')) $('prof-zalo').value = prof.zalo || '';
    if ($('prof-facebook')) $('prof-facebook').value = prof.facebookUrl || '';
    if ($('prof-email')) $('prof-email').value = prof.email || '';
    if ($('prof-teaching-mode')) $('prof-teaching-mode').value = prof.teachingMode || '';
    if ($('prof-location')) $('prof-location').value = prof.locationText || '';
    if ($('prof-bio')) $('prof-bio').value = prof.bio || '';

    const statsArr = Array.isArray(prof.stats) ? prof.stats : [];
    for (let i = 1; i <= 4; i++) {
      const sObj = statsArr[i - 1] || { value: '', label: '' };
      if ($('prof-stat-' + i + '-val')) $('prof-stat-' + i + '-val').value = sObj.value || '';
      if ($('prof-stat-' + i + '-lbl')) $('prof-stat-' + i + '-lbl').value = sObj.label || '';
    }

    if ($('prof-achievements')) $('prof-achievements').value = (prof.achievements || []).join('\n');
    if ($('prof-experiences')) $('prof-experiences').value = (prof.experiences || []).join('\n');
    if ($('prof-commitments')) $('prof-commitments').value = (prof.commitments || []).join('\n');

    const prevBox = $('prof-avatar-preview');
    if (prevBox) {
      prevBox.innerHTML = prof.avatarDataUrl
        ? '<img src="' + esc(prof.avatarDataUrl) + '" alt="Avatar" />'
        : '👨‍🏫';
    }
    if ($('btn-remove-tutor-avatar')) {
      $('btn-remove-tutor-avatar').classList.toggle('hidden', !prof.avatarDataUrl);
    }
  }

  function renderTutorPortal() {
    const authCfg = Data.getAuthConfig();
    $('banner-change-default-pwd').classList.toggle('hidden', !authCfg.isDefault);

    if ($('badge-active-tutor-slug')) {
      $('badge-active-tutor-slug').textContent = state.activeTutorSlug
        ? 'Tài khoản: @' + state.activeTutorSlug
        : 'Chế độ cục bộ';
    }
    if ($('text-classroom-share-url')) {
      $('text-classroom-share-url').textContent = getClassroomShareUrl(state.activeTutorSlug);
    }

    const curMonth = currentMonthISO();
    const totalStudents = store.students.length;
    let sessionsThisMonth = 0;
    let tuitionThisMonth = 0;
    let sumOverall = 0;
    let countEvaluated = 0;
    let urgentStudents = 0;

    store.students.forEach(function (st) {
      const calCur = Eval.computeMonthCalendarAndTuition(store, st, curMonth);
      sessionsThisMonth += calCur.billableSessions;
      tuitionThisMonth += calCur.totalTuition;

      const tl = Eval.evaluateStudentTimeline(store, st.id);
      const latestM = tl.months[tl.months.length - 1];
      const rep = tl.byMonth[latestM];
      if (rep && rep.hasData) {
        sumOverall += rep.overallScore100;
        countEvaluated++;
        const hasHighGap = (rep.knowledgeGaps || []).some(function (g) {
          return g.status === 'high';
        });
        if (hasHighGap) urgentStudents++;
      }
    });

    const avgScore = countEvaluated > 0 ? Math.round(sumOverall / countEvaluated) : 0;

    $('tutor-overview-stats').innerHTML =
      '<div class="kpi-card">' +
      '<div class="kpi-top"><span class="kpi-label">Tổng số Học sinh</span><span class="kpi-icon icon-blue">👨‍🎓</span></div>' +
      '<div class="kpi-value">' + totalStudents + ' <small>học sinh</small></div>' +
      '<div class="kpi-foot"><span>Mỗi học sinh 1 mã tra cứu riêng</span></div>' +
      '</div>' +
      '<div class="kpi-card">' +
      '<div class="kpi-top"><span class="kpi-label">Lịch dạy &amp; Học phí ' + esc(Eval.formatMonthLabel(curMonth)) + '</span><span class="kpi-icon icon-emerald">💳</span></div>' +
      '<div class="kpi-value">' + sessionsThisMonth + ' <small>buổi</small></div>' +
      '<div class="kpi-foot"><span>Tổng thu dự kiến: <strong>' + esc(Eval.formatCurrencyVND(tuitionThisMonth)) + '</strong></span></div>' +
      '</div>' +
      '<div class="kpi-card">' +
      '<div class="kpi-top"><span class="kpi-label">Điểm Đánh giá TB Lớp</span><span class="kpi-icon icon-blue">📊</span></div>' +
      '<div class="kpi-value">' + avgScore + ' <small>/ 100</small></div>' +
      '<div class="kpi-foot"><span>Tính trên kỳ đánh giá gần nhất</span></div>' +
      '</div>' +
      '<div class="kpi-card">' +
      '<div class="kpi-top"><span class="kpi-label">Cần bổ sung kiến thức gấp</span><span class="kpi-icon icon-amber">🎯</span></div>' +
      '<div class="kpi-value">' + urgentStudents + ' <small>học sinh</small></div>' +
      '<div class="kpi-foot"><span>Có chuyên đề mức ưu tiên đỏ</span></div>' +
      '</div>';

    populateAllStudentSelects();
    switchTutorTab(state.tutorTab);
  }

  function populateAllStudentSelects(preferredId) {
    const selects = ['cal-student-select', 'session-student-select', 'test-student-select', 'eval-student-select', 'print-student-select'];
    selects.forEach(function (selId) {
      const sel = $(selId);
      if (!sel) return;
      const prevVal = preferredId || sel.value;
      if (store.students.length === 0) {
        sel.innerHTML = '<option value="">-- Chưa có học sinh nào --</option>';
        return;
      }
      sel.innerHTML = store.students
        .map(function (st) {
          return (
            '<option value="' +
            esc(st.id) +
            '">[' +
            esc(st.code) +
            '] ' +
            esc(st.name) +
            ' (' +
            esc(st.subject) +
            ' - ' +
            esc(st.grade) +
            ')</option>'
          );
        })
        .join('');
      if (prevVal && store.students.some(function (s) { return s.id === prevVal; })) {
        sel.value = prevVal;
      }
    });
  }

  // ==================== TAB 1: QUẢN LÝ HỌC SINH & MÃ ====================
  function renderTutorStudentsTab() {
    const q = String(($('input-filter-students') && $('input-filter-students').value) || '')
      .trim()
      .toLowerCase();

    const filtered = store.students.filter(function (st) {
      if (!q) return true;
      return (
        st.code.toLowerCase().indexOf(q) !== -1 ||
        st.name.toLowerCase().indexOf(q) !== -1 ||
        st.subject.toLowerCase().indexOf(q) !== -1 ||
        st.grade.toLowerCase().indexOf(q) !== -1
      );
    });

    const box = $('tutor-students-list');
    if (filtered.length === 0) {
      box.innerHTML =
        '<div class="alert alert-info" style="grid-column:1/-1">' +
        (store.students.length === 0
          ? 'Danh sách đang trống. Hãy bấm <strong>"+ Thêm học sinh & Mã riêng"</strong> hoặc <strong>"📋 Nhập nhanh danh sách Mã HS"</strong> để tạo mã học sinh của bạn!'
          : 'Không tìm thấy học sinh nào khớp với từ khóa tìm kiếm.') +
        '</div>';
      return;
    }

    box.innerHTML = filtered
      .map(function (st) {
        const tl = Eval.evaluateStudentTimeline(store, st.id);
        const latestM = tl.months[tl.months.length - 1];
        const rep = tl.byMonth[latestM];
        const sesCount = store.sessions.filter(function (s) { return s.studentId === st.id; }).length;
        const overallTxt = rep && rep.hasData ? rep.overallScore100 + '/100' : 'Mới';

        return (
          '<div class="stu-admin-card">' +
          '<div>' +
          '<div class="stu-admin-head">' +
          '<span class="code-tag" title="Mã tra cứu dành cho phụ huynh">🔑 ' + esc(st.code) + '</span>' +
          (rep && rep.hasData
            ? '<span class="tier-badge ' + rep.tier.badgeClass + '" style="padding:3px 9px;font-size:0.74rem">' + esc(rep.tier.label) + '</span>'
            : '<span class="delta-badge delta-flat">Chưa có buổi học</span>') +
          '</div>' +
          '<h3 class="stu-admin-name">' + esc(st.name) + '</h3>' +
          '<div class="stu-admin-meta">' + esc(st.grade) + ' • Môn <strong>' + esc(st.subject) + '</strong>' +
          ' • Học phí: <strong>' + esc(Eval.formatCurrencyVND(st.feePerSession || 0)) + '/buổi</strong>' +
          '</div>' +
          '</div>' +

          '<div class="stu-admin-stats">' +
          '<div><strong>' + (rep && rep.calendarTuition ? rep.calendarTuition.billableSessions : sesCount) + ' buổi</strong><span>Lịch ' + esc(latestM.slice(5) + '/' + latestM.slice(2, 4)) + '</span></div>' +
          '<div><strong>' + (rep && rep.calendarTuition ? esc(Eval.formatCurrencyVND(rep.calendarTuition.totalTuition)) : '0 ₫') + '</strong><span>Học phí ' + esc(latestM.slice(5) + '/' + latestM.slice(2, 4)) + '</span></div>' +
          '<div><strong>' + overallTxt + '</strong><span>Điểm đánh giá</span></div>' +
          '</div>' +

          '<div class="stu-admin-actions">' +
          '<button type="button" class="btn btn-primary btn-xs" data-stu-action="preview" data-id="' + esc(st.id) + '">👁️ Xem như PH</button>' +
          '<button type="button" class="btn btn-emerald btn-xs" data-stu-action="open-calendar" data-id="' + esc(st.id) + '">📅 Tích lịch &amp; Học phí</button>' +
          '<button type="button" class="btn btn-outline btn-xs" data-stu-action="print-slip" data-id="' + esc(st.id) + '">🖨️ In phiếu</button>' +
          '<button type="button" class="btn btn-outline btn-xs" data-stu-action="log-session" data-id="' + esc(st.id) + '">📝 Ghi buổi dạy</button>' +
          '<button type="button" class="btn btn-outline btn-xs" data-stu-action="copy-zalo" data-id="' + esc(st.id) + '">💬 Copy mã</button>' +
          '<button type="button" class="btn btn-outline btn-xs" data-stu-action="edit" data-id="' + esc(st.id) + '">✏️ Sửa</button>' +
          '<button type="button" class="btn btn-danger-outline btn-xs" data-stu-action="delete" data-id="' + esc(st.id) + '">🗑️</button>' +
          '</div>' +
          '</div>'
        );
      })
      .join('');
  }

  function defaultCurriculumForSubject(subject) {
    const map = {
      'Toán': [
        { id: uid('c'), title: 'Chuyên đề 1: Đại số & Biến đổi biểu thức trọng tâm', progress: 60 },
        { id: uid('c'), title: 'Chuyên đề 2: Phương trình, Hệ phương trình & Hàm số', progress: 30 },
        { id: uid('c'), title: 'Chuyên đề 3: Hình học & Kỹ năng trình bày chứng minh', progress: 20 }
      ],
      'Vật Lý': [
        { id: uid('c'), title: 'Chuyên đề 1: Nắm vững bản chất hiện tượng & Hệ đơn vị SI', progress: 60 },
        { id: uid('c'), title: 'Chuyên đề 2: Giải bài toán cơ bản & Đồ thị Vật Lý', progress: 30 },
        { id: uid('c'), title: 'Chuyên đề 3: Tổng ôn & Luyện đề kiểm tra định kỳ', progress: 15 }
      ],
      'Hóa Học': [
        { id: uid('c'), title: 'Chuyên đề 1: Cấu tạo chất, Hóa trị & Cân bằng PTHH', progress: 60 },
        { id: uid('c'), title: 'Chuyên đề 2: Các định luật Bảo toàn (Khối lượng, Nguyên tố, Electron)', progress: 30 },
        { id: uid('c'), title: 'Chuyên đề 3: Chuỗi phản ứng, Nhận biết & Luyện đề', progress: 15 }
      ]
    };
    return map[subject] || [
      { id: uid('c'), title: 'Chuyên đề 1: Củng cố kiến thức nền tảng SGK', progress: 50 },
      { id: uid('c'), title: 'Chuyên đề 2: Rèn kỹ năng giải bài tập tự luận & trắc nghiệm', progress: 25 },
      { id: uid('c'), title: 'Chuyên đề 3: Ôn tập tổng hợp & Luyện đề kiểm tra', progress: 10 }
    ];
  }

  function renderCurriculumEditorRows(items) {
    const container = $('stu-curriculum-rows');
    container.innerHTML = (items || [])
      .map(function (c) {
        return (
          '<div class="curr-edit-row">' +
          '<input type="text" class="curr-row-title" placeholder="Tên chương / chuyên đề..." value="' + esc(c.title) + '" required />' +
          '<input type="number" class="curr-row-pct" min="0" max="100" value="' + Number(c.progress || 0) + '" title="% hoàn thành" />' +
          '<button type="button" class="btn btn-danger-outline btn-xs btn-remove-curr">&times;</button>' +
          '</div>'
        );
      })
      .join('');
  }

  function openStudentModal(studentToEdit) {
    $('stu-form-error').classList.add('hidden');
    if (studentToEdit) {
      $('modal-student-title').textContent = 'Chỉnh sửa Học sinh & Mã tra cứu';
      $('stu-edit-id').value = studentToEdit.id;
      $('stu-code').value = studentToEdit.code;
      $('stu-name').value = studentToEdit.name;
      $('stu-grade').value = studentToEdit.grade;
      $('stu-subject').value = studentToEdit.subject;
      $('stu-parent').value = studentToEdit.parentName || '';
      if ($('stu-fee')) $('stu-fee').value = Number(studentToEdit.feePerSession ?? 250000);
      $('stu-schedule').value = studentToEdit.schedule || '';
      $('stu-goal').value = studentToEdit.goal || '';
      renderCurriculumEditorRows(studentToEdit.curriculum || []);
    } else {
      $('modal-student-title').textContent = 'Thêm học sinh mới & Đặt mã tra cứu riêng';
      $('stu-edit-id').value = '';
      $('stu-code').value = '';
      $('stu-name').value = '';
      $('stu-grade').value = 'Lớp 9';
      $('stu-subject').value = 'Toán';
      $('stu-parent').value = '';
      if ($('stu-fee')) $('stu-fee').value = 250000;
      $('stu-schedule').value = '';
      $('stu-goal').value = '';
      renderCurriculumEditorRows(defaultCurriculumForSubject('Toán'));
    }
    openModal('modal-student-form');
  }

  // ==================== TAB 2: BẢNG LỊCH THẾ GIỚI & HỌC PHÍ / QR ====================
  function populateBankDropdown() {
    const sel = $('bank-code-select');
    if (!sel || sel.options.length > 0) return;
    const banks = Data.VIETQR_BANKS || [];
    sel.innerHTML = banks
      .map(function (b) {
        return '<option value="' + esc(b.code) + '">' + esc(b.name) + '</option>';
      })
      .join('');
  }

  function shiftMonthISO(monthKey, deltaMonths) {
    const parts = String(monthKey || currentMonthISO()).split('-');
    let y = parseInt(parts[0], 10) || 2026;
    let m = (parseInt(parts[1], 10) || 12) + deltaMonths;
    while (m < 1) {
      m += 12;
      y -= 1;
    }
    while (m > 12) {
      m -= 12;
      y += 1;
    }
    return y + '-' + String(m).padStart(2, '0');
  }

  function renderTutorCalendarTab() {
    populateBankDropdown();
    if (!$('cal-month-picker').value) {
      $('cal-month-picker').value = currentMonthISO();
    }

    const bank = (store.meta && store.meta.bankInfo) || {};
    $('bank-qr-mode').value = bank.qrMode || 'auto';
    if (bank.bankCode) $('bank-code-select').value = bank.bankCode;
    $('bank-account-no').value = bank.accountNo || '';
    $('bank-account-name').value = bank.accountName || '';
    $('btn-remove-custom-qr').classList.toggle('hidden', !bank.customQrDataUrl);

    renderActiveStudentCalendarAndTuition();
  }

  function renderActiveStudentCalendarAndTuition() {
    const stuId = $('cal-student-select').value;
    const monthKey = $('cal-month-picker').value || currentMonthISO();
    const student = store.students.find(function (s) { return s.id === stuId; });

    if (!student) {
      $('tutor-calendar-grid').innerHTML =
        '<div style="grid-column:1/-1;padding:20px" class="helper-small">Hãy thêm học sinh ở tab đầu tiên trước khi tích lịch dạy.</div>';
      $('tutor-tuition-breakdown').innerHTML = '';
      return;
    }

    $('cal-fee-input').value = Number(student.feePerSession || 0);
    const cal = Eval.computeMonthCalendarAndTuition(store, student, monthKey);

    $('cal-grid-heading').textContent =
      'Lịch dạy ' + Eval.formatMonthLabel(monthKey) + ' — ' + student.name + ' (' + student.code + ')';

    $('tutor-calendar-legend').innerHTML =
      '<span class="legend-chip"><i class="legend-dot dot-taught"></i> Đã dạy: <strong>' + cal.taughtDays + '</strong></span>' +
      '<span class="legend-chip"><i class="legend-dot dot-makeup"></i> Học bù: <strong>' + cal.makeupDays + '</strong></span>' +
      '<span class="legend-chip"><i class="legend-dot dot-off"></i> Bận / Dời lịch: <strong>' + cal.offDays + '</strong></span>' +
      '<span class="legend-chip" style="margin-left:auto;color:#047857">💰 Tổng tính phí: <strong>' + cal.billableSessions + ' buổi</strong></span>';

    let html = '';
    for (let e = 0; e < cal.matrix.firstMondayOffset; e++) {
      html += '<div class="cal-cell cal-empty"></div>';
    }

    cal.days.forEach(function (d) {
      const cls = ['cal-cell'];
      if (d.isWeekend) cls.push('cal-weekend');
      if (d.isToday) cls.push('cal-today');
      if (d.status !== 'none') cls.push('status-' + d.status);

      const isChecked = d.status === 'taught' || d.status === 'makeup';
      let statusLabel = '+ Chế độ';
      let badgeCls = '';
      if (d.status === 'taught') {
        statusLabel = '☑️ Đã dạy';
        badgeCls = 'badge-cal-taught';
      } else if (d.status === 'makeup') {
        statusLabel = '🔄 Học bù';
        badgeCls = 'badge-cal-makeup';
      } else if (d.status === 'off') {
        statusLabel = '⏸️ Bận/Dời';
        badgeCls = 'badge-cal-off';
      }

      html +=
        '<div class="' + cls.join(' ') + '">' +
        '<div class="cal-cell-top">' +
        '<span class="cal-day-num">' + d.day + (d.isToday ? ' <span class="cal-today-dot">Nay</span>' : '') + '</span>' +
        '<label class="cal-tick-label" title="Tích ô này để đánh dấu hôm đã dạy">' +
        '<input type="checkbox" class="cal-day-checkbox" data-cal-check="' + d.dateStr + '"' + (isChecked ? ' checked' : '') + ' />' +
        '</label>' +
        '</div>' +

        (d.status !== 'none'
          ? '<div class="cal-status-badge ' + badgeCls + '">' + statusLabel + '</div>'
          : '<div style="height:18px"></div>') +

        (d.note ? '<div class="cal-cell-note" title="' + esc(d.note) + '">' + esc(d.note) + '</div>' : '') +

        '<div class="cal-cell-actions">' +
        '<button type="button" class="btn-cal-mini" data-cal-cycle="' + d.dateStr + '" title="Đổi giữa: Đã dạy / Học bù / Bận dời lịch / Trống">Đổi TT</button>' +
        '<button type="button" class="btn-cal-mini" data-cal-note="' + d.dateStr + '" title="Ghi chú buổi bù hoặc lý do dời lịch">📝</button>' +
        '</div>' +
        '</div>';
    });

    $('tutor-calendar-grid').innerHTML = html;

    $('tutor-tuition-breakdown').innerHTML =
      '<div class="tuition-bill-header">' +
      '<div><span class="section-eyebrow" style="margin:0">TẠM TÍNH HỌC PHÍ</span><strong>' + esc(student.name) + ' • ' + esc(Eval.formatMonthLabel(monthKey)) + '</strong></div>' +
      (cal.paid
        ? '<span class="delta-badge delta-up">✅ Đã đóng</span>'
        : '<span class="delta-badge delta-flat">⏳ Chưa đóng</span>') +
      '</div>' +
      '<div class="tuition-rows">' +
      '<div class="tuition-row"><span>Đơn giá mỗi buổi:</span><strong>' + esc(Eval.formatCurrencyVND(cal.feePerSession)) + '</strong></div>' +
      '<div class="tuition-row"><span>Số buổi đã tích trên lịch:</span><strong>' + cal.billableSessions + ' buổi (' + cal.taughtDays + ' chính + ' + cal.makeupDays + ' bù)</strong></div>' +
      '</div>' +
      '<div class="tuition-total-box" style="margin-bottom:4px">' +
      '<div><span class="tuition-total-label">PHỤ HUYNH CẦN ĐÓNG</span><span class="tuition-total-formula">' + esc(Eval.formatCurrencyVND(cal.feePerSession)) + ' × ' + cal.billableSessions + ' buổi</span></div>' +
      '<div class="tuition-total-amount">' + esc(Eval.formatCurrencyVND(cal.totalTuition)) + '</div>' +
      '</div>';

    $('cal-paid-toggle').checked = cal.paid;
    $('cal-paid-note').value = cal.paymentNote || '';

    renderTutorQrPreview(cal);
  }

  function renderTutorQrPreview(cal) {
    const box = $('tutor-qr-preview-box');
    if (!box) return;
    const bank = (store.meta && store.meta.bankInfo) || {};
    const useImg = (bank.qrMode === 'image' && bank.customQrDataUrl) || (!cal.vietQrUrl && bank.customQrDataUrl);
    const src = useImg ? bank.customQrDataUrl : cal.vietQrUrl;
    if (src) {
      box.innerHTML =
        '<div class="helper-tiny" style="margin-bottom:6px">Xem trước mã QR hiển thị bên Phụ huynh:</div>' +
        '<img src="' + esc(src) + '" alt="QR Preview" />' +
        '<div class="helper-tiny">Nội dung CK tự động: <code>' + esc(cal.transferContent) + '</code></div>';
    } else {
      box.innerHTML =
        '<div class="helper-tiny">Nhập Số tài khoản ngân hàng (hoặc tải ảnh QR từ máy) và bấm Lưu để tạo mã QR cho phụ huynh.</div>';
    }
  }

  // ==================== TAB 3: GHI NHẬN BUỔI DẠY ====================
  function getPresetGapsForStudent(studentId) {
    const st = store.students.find(function (s) { return s.id === studentId; });
    const subj = (st && st.subject) || 'Toán';
    const presets = Data.STEM_GAP_PRESETS;
    if (presets[subj]) return presets[subj];
    if (subj.indexOf('Lý') !== -1) return presets['Vật Lý'];
    if (subj.indexOf('Hóa') !== -1) return presets['Hóa Học'];
    if (subj.indexOf('Toán') !== -1) return presets['Toán'];
    return presets['KHTN'];
  }

  function renderDraftGapTags(containerId, arr, kind) {
    const box = $(containerId);
    if (!box) return;
    box.innerHTML = arr
      .map(function (g, idx) {
        return (
          '<span class="tag-removable">' +
          esc(g) +
          '<button type="button" data-remove-gap="' + kind + '" data-idx="' + idx + '" title="Gỡ thẻ">&times;</button>' +
          '</span>'
        );
      })
      .join('');
  }

  function refreshSessionPresets() {
    const stuId = $('session-student-select').value;
    const list = getPresetGapsForStudent(stuId);
    $('session-gap-presets').innerHTML = list
      .map(function (item) {
        return (
          '<button type="button" class="preset-chip" data-pick-session-gap="' +
          esc(item.topic) +
          '">+ ' +
          esc(item.topic) +
          '</button>'
        );
      })
      .join('');
  }

  function renderTutorSessionsTab() {
    if (!$('session-date').value) $('session-date').value = todayISO();
    if (!$('session-month-filter').value) $('session-month-filter').value = currentMonthISO();
    refreshSessionPresets();
    renderDraftGapTags('session-selected-gaps', state.sessionDraftGaps, 'session');
    renderSessionHistoryList();
  }

  function renderSessionHistoryList() {
    const stuId = $('session-student-select').value;
    const mFilter = $('session-month-filter').value;
    const items = store.sessions
      .filter(function (s) {
        if (stuId && s.studentId !== stuId) return false;
        if (mFilter && (!s.date || s.date.slice(0, 7) !== mFilter)) return false;
        return true;
      })
      .sort(function (a, b) {
        return b.date.localeCompare(a.date);
      });

    const box = $('tutor-sessions-list');
    if (items.length === 0) {
      box.innerHTML = '<p class="helper-small">Chưa có buổi dạy nào của học sinh này trong tháng đang lọc.</p>';
      return;
    }

    box.innerHTML = items
      .map(function (s) {
        return (
          '<div class="history-item">' +
          '<div class="history-item-top">' +
          '<div>' +
          '<div class="history-item-title">' + esc(Eval.formatDateVN(s.date)) + ' — ' + esc(s.topic) + '</div>' +
          '<div class="history-item-meta">BTVN: <strong>' + s.homeworkPct + '%</strong> • Hiểu bài: <strong>' + s.understanding + '</strong> • Tập trung: ' + s.focus + ' • Cẩn thận: ' + s.carefulness + '</div>' +
          '</div>' +
          '<div class="inline-add-row">' +
          '<button type="button" class="btn btn-outline btn-xs" data-edit-session="' + esc(s.id) + '">Sửa</button>' +
          '<button type="button" class="btn btn-danger-outline btn-xs" data-del-session="' + esc(s.id) + '">&times;</button>' +
          '</div>' +
          '</div>' +
          (s.gaps && s.gaps.length
            ? '<div style="font-size:0.78rem;color:#be123c;margin-bottom:4px">🎯 Lỗ hổng: ' + esc(s.gaps.join('; ')) + '</div>'
            : '') +
          (s.note ? '<div style="font-size:0.82rem;color:#334155">' + esc(s.note) + '</div>' : '') +
          '</div>'
        );
      })
      .join('');
  }

  // ==================== TAB 4: ĐIỂM KIỂM TRA ====================
  function refreshTestPresets() {
    const stuId = $('test-student-select').value;
    const list = getPresetGapsForStudent(stuId);
    $('test-gap-presets').innerHTML = list
      .map(function (item) {
        return (
          '<button type="button" class="preset-chip" data-pick-test-gap="' +
          esc(item.topic) +
          '">+ ' +
          esc(item.topic) +
          '</button>'
        );
      })
      .join('');
  }

  function renderTutorTestsTab() {
    if (!$('test-date').value) $('test-date').value = todayISO();
    refreshTestPresets();
    renderDraftGapTags('test-selected-gaps', state.testDraftGaps, 'test');
    renderTestHistoryList();
  }

  function renderTestHistoryList() {
    const stuId = $('test-student-select').value;
    const items = store.tests
      .filter(function (t) {
        return !stuId || t.studentId === stuId;
      })
      .sort(function (a, b) {
        return b.date.localeCompare(a.date);
      });

    const box = $('tutor-tests-list');
    if (items.length === 0) {
      box.innerHTML = '<p class="helper-small">Chưa có bài kiểm tra nào cho học sinh này.</p>';
      return;
    }

    box.innerHTML = items
      .map(function (t) {
        return (
          '<div class="history-item">' +
          '<div class="history-item-top">' +
          '<div>' +
          '<div class="history-item-title">' + esc(t.title) + '</div>' +
          '<div class="history-item-meta">' + esc(Eval.formatDateVN(t.date)) + ' • ' + esc(t.type) + ' • Điểm: <strong>' + t.score + '/' + (t.maxScore || 10) + '</strong></div>' +
          '</div>' +
          '<div class="inline-add-row">' +
          '<button type="button" class="btn btn-outline btn-xs" data-edit-test="' + esc(t.id) + '">Sửa</button>' +
          '<button type="button" class="btn btn-danger-outline btn-xs" data-del-test="' + esc(t.id) + '">&times;</button>' +
          '</div>' +
          '</div>' +
          (t.errorTopics && t.errorTopics.length
            ? '<div style="font-size:0.78rem;color:#be123c;margin-bottom:4px">🎯 Mất điểm phần: ' + esc(t.errorTopics.join('; ')) + '</div>'
            : '') +
          (t.comment ? '<div style="font-size:0.82rem;color:#334155">' + esc(t.comment) + '</div>' : '') +
          '</div>'
        );
      })
      .join('');
  }

  // ==================== TAB 5: STUDIO ĐÁNH GIÁ THÁNG ====================
  function renderTutorEvaluationsTab() {
    const stuId = $('eval-student-select').value;
    if (!stuId) {
      $('eval-auto-scorecard').innerHTML = '<p class="helper-small">Hãy thêm học sinh trước để thực hiện đánh giá tháng.</p>';
      $('eval-gaps-manager').innerHTML = '';
      return;
    }

    const tl = Eval.evaluateStudentTimeline(store, stuId);
    if (!$('eval-month-select').value || tl.months.indexOf($('eval-month-select').value) === -1) {
      $('eval-month-select').value = tl.months[tl.months.length - 1];
    }
    loadEvaluationMonthIntoEditor();
  }

  function loadEvaluationMonthIntoEditor() {
    const stuId = $('eval-student-select').value;
    const monthKey = $('eval-month-select').value || currentMonthISO();
    if (!stuId) return;

    const student = store.students.find(function (s) { return s.id === stuId; });
    if (!student) return;

    let tl = Eval.evaluateStudentTimeline(store, stuId);
    let rep = tl.byMonth[monthKey];
    if (!rep) {
      store.monthlyReviews[stuId + '_' + monthKey] = store.monthlyReviews[stuId + '_' + monthKey] || {
        approved: false
      };
      tl = Eval.evaluateStudentTimeline(store, stuId);
      rep = tl.byMonth[monthKey];
    }

    $('eval-auto-scorecard').innerHTML =
      '<div class="flex-between">' +
      '<div>' +
      '<strong>Bảng tính điểm tự động ' + esc(rep.monthLabel) + ' — ' + esc(student.name) + ' (' + esc(student.code) + ')</strong>' +
      '<div class="helper-small" style="margin:2px 0 0">Công thức trọng số: 20% Chuyên cần + 30% Thái độ &amp; BTVN + 35% Kiểm tra &amp; Hiểu bài + 15% Độ tiến bộ</div>' +
      '</div>' +
      '<span class="tier-badge ' + rep.tier.badgeClass + '">Tổng điểm: ' + rep.overallScore100 + '/100 • ' + esc(rep.tier.label) + '</span>' +
      '</div>' +
      '<div class="scorecard-formula-grid">' +
      '<div class="formula-cell"><span>Chuyên cần (20%)</span><strong>' + rep.attendanceScore100 + '/100</strong><small> (' + rep.attendedCount + '/' + rep.totalSessions + ' buổi)</small></div>' +
      '<div class="formula-cell"><span>Thái độ &amp; BTVN (30%)</span><strong>' + rep.attitudeScore100 + '/100</strong><small> (BTVN ' + rep.homeworkRate + '%)</small></div>' +
      '<div class="formula-cell"><span>Năng lực KHTN (35%)</span><strong>' + rep.academicScore100 + '/100</strong><small> (KT: ' + (rep.testAvg10 !== null ? rep.testAvg10 : '—') + ')</small></div>' +
      '<div class="formula-cell"><span>Sự tiến bộ (15%)</span><strong>' + rep.progress.progressScore100 + '/100</strong><small> (' + esc(rep.progress.summaryLabel) + ')</small></div>' +
      '<div class="formula-cell"><span>Tính cẩn thận TB</span><strong>' + rep.carefulnessAvg + '/10</strong><small> Hiểu bài: ' + rep.understandingAvg + '/10</small></div>' +
      '</div>';

    state.evalDraftGaps = {};
    (rep.knowledgeGaps || []).forEach(function (g) {
      state.evalDraftGaps[g.topic] = {
        status: g.status,
        plan: g.plan,
        sources: g.sources
      };
    });
    renderEvalGapsEditor();

    $('eval-highlights').value = rep.review.highlights;
    $('eval-concerns').value = rep.review.concerns;
    $('eval-next-plan').value = rep.review.nextPlan;
    const saved = store.monthlyReviews[stuId + '_' + monthKey];
    $('eval-approved').checked = saved ? Boolean(saved.approved) : true;
  }

  function renderEvalGapsEditor() {
    const topics = Object.keys(state.evalDraftGaps);
    const box = $('eval-gaps-manager');
    if (topics.length === 0) {
      box.innerHTML = '<p class="helper-small">Chưa phát hiện lỗ hổng kiến thức nào trong tháng này. Bạn có thể tự thêm ở khung bên dưới.</p>';
      return;
    }

    box.innerHTML = topics
      .map(function (topic) {
        const item = state.evalDraftGaps[topic];
        return (
          '<div class="eval-gap-item" data-gap-topic="' + esc(topic) + '">' +
          '<div class="flex-between" style="margin-bottom:6px">' +
          '<strong style="font-size:0.88rem">' + esc(topic) + '</strong>' +
          '<select class="eval-gap-status-sel" style="width:auto;padding:4px 8px;font-size:0.8rem">' +
          '<option value="high"' + (item.status === 'high' ? ' selected' : '') + '>🔴 Cần ưu tiên bổ sung</option>' +
          '<option value="improving"' + (item.status === 'improving' ? ' selected' : '') + '>🟡 Đang cải thiện</option>' +
          '<option value="resolved"' + (item.status === 'resolved' ? ' selected' : '') + '>🟢 Đã khắc phục tốt</option>' +
          '</select>' +
          '</div>' +
          '<input type="text" class="eval-gap-plan-inp" value="' + esc(item.plan) + '" placeholder="Hướng khắc phục / bài tập bổ trợ..." style="font-size:0.83rem;padding:7px 10px" />' +
          '</div>'
        );
      })
      .join('');
  }

  // ==================== TAB 6: MẬT KHẨU & CÀI ĐẶT / XUẤT FILE ====================
  function renderTutorSettingsTab() {
    const authCfg = Data.getAuthConfig();
    $('pwd-current').value = '';
    $('pwd-new').value = '';
    $('pwd-confirm').value = '';
    $('pwd-hint').value = authCfg.hint && !authCfg.isDefault ? authCfg.hint : '';
    $('pwd-current').placeholder = authCfg.isDefault
      ? 'Mật khẩu mặc định hiện tại là: 123456'
      : 'Nhập mật khẩu riêng hiện tại của bạn...';
    $('pwd-change-msg').classList.add('hidden');

    const meta = store.meta || {};
    $('meta-center-title').value = meta.centerTitle || '';
    $('meta-tutor-name').value = meta.tutorName || '';
    $('meta-tutor-phone').value = meta.tutorPhone || '';
    $('meta-show-demo').checked = Boolean(meta.showDemoCodesOnLanding);

    if ($('settings-account-slug')) {
      $('settings-account-slug').textContent = state.activeTutorSlug ? '@' + state.activeTutorSlug : 'cục bộ';
    }
    if ($('btn-import-legacy-local')) {
      const canImportLegacy =
        Boolean(state.activeTutorSlug) &&
        typeof Data.hasLegacyLocalStore === 'function' &&
        Data.hasLegacyLocalStore();
      $('btn-import-legacy-local').classList.toggle('hidden', !canImportLegacy);
    }
    if ($('chk-gh-autosync') && typeof Data.getCloudConfig === 'function') {
      $('chk-gh-autosync').checked = Data.getCloudConfig().autoSync !== false;
    }
    updateCloudSyncUi();
  }

  function buildStandaloneParentFileSafe() {
    exportWithEvaluatorFactory();
  }

  function exportWithEvaluatorFactory() {
    let cssText = '';
    try {
      Array.from(document.styleSheets).forEach(function (sheet) {
        try {
          if (sheet.href && sheet.href.indexOf('fonts.googleapis') !== -1) return;
          Array.from(sheet.cssRules || []).forEach(function (rule) {
            cssText += rule.cssText + '\n';
          });
        } catch (innerErr) {}
      });
    } catch (e) {}

    const safeExportData = JSON.parse(JSON.stringify(store));
    safeExportData.meta = safeExportData.meta || {};
    safeExportData.meta.showDemoCodesOnLanding = false;

    const docClone = document.documentElement.cloneNode(true);
    [
      'view-tutor',
      'modal-tutor-login',
      'modal-student-form',
      'modal-bulk-import',
      'btn-switch-tutor',
      'btn-sync-cloud-header',
      'public-platform-tutor-cta',
      'tutor-classroom-link-bar',
      'classroom-context-banner',
      'lookup-disambiguation-box'
    ].forEach(function (id) {
      const el = docClone.querySelector('#' + id);
      if (el) el.remove();
    });
    const cloneBody = docClone.querySelector('body');
    if (cloneBody) cloneBody.classList.remove('printing-slip-active');
    const printModalClone = docClone.querySelector('#modal-print-slip');
    if (printModalClone) printModalClone.classList.add('hidden');
    const printSheetsClone = docClone.querySelector('#print-slip-sheets');
    if (printSheetsClone) printSheetsClone.innerHTML = '';
    const parentSection = docClone.querySelector('#view-parent');
    if (parentSection) parentSection.classList.remove('hidden');
    const toastBox = docClone.querySelector('#toast-container');
    if (toastBox) toastBox.innerHTML = '';
    const lookupWrap = docClone.querySelector('#parent-lookup-wrapper');
    if (lookupWrap) lookupWrap.classList.remove('hidden');
    const reportWrap = docClone.querySelector('#parent-report-container');
    if (reportWrap) reportWrap.classList.add('hidden');
    const demoBox = docClone.querySelector('#demo-codes-box');
    if (demoBox) demoBox.classList.add('hidden');
    const inp = docClone.querySelector('#input-student-code');
    if (inp) inp.setAttribute('value', '');

    docClone.querySelectorAll('script').forEach(function (s) { s.remove(); });
    if (!cssText && global.__EDUTRACK_CSS_TEXT__) {
      cssText = global.__EDUTRACK_CSS_TEXT__;
    }
    if (cssText) {
      docClone.querySelectorAll('link[rel="stylesheet"]').forEach(function (lnk) {
        if (lnk.getAttribute('href') === 'css/styles.css') lnk.remove();
      });
      const styleEl = document.createElement('style');
      styleEl.textContent = cssText;
      docClone.querySelector('head').appendChild(styleEl);
    }

    const inlineJs =
      'window.__EDUTRACK_READONLY_PARENT__ = true;\n' +
      'window.__EDUTRACK_EMBEDDED_DATA__ = ' +
      JSON.stringify(safeExportData).replace(/<\//g, '<\\/') +
      ';\n' +
      'window.EduTrackData = {\n' +
      '  STEM_GAP_PRESETS: ' + JSON.stringify(Data.STEM_GAP_PRESETS) + ',\n' +
      '  VIETQR_BANKS: ' + JSON.stringify(Data.VIETQR_BANKS || []) + ',\n' +
      '  DEFAULT_TUTOR_PROFILE: ' + JSON.stringify(Data.DEFAULT_TUTOR_PROFILE || {}) + ',\n' +
      '  normalizeTutorSlug: function(s){ return String(s || "").trim().toLowerCase(); },\n' +
      '  getActiveTutorSlug: function(){ return ""; },\n' +
      '  setActiveTutorSlug: function(){},\n' +
      '  isSupabaseConfigured: function(){ return false; },\n' +
      '  hasLegacyLocalStore: function(){ return false; },\n' +
      '  loadStore: function(){ return JSON.parse(JSON.stringify(window.__EDUTRACK_EMBEDDED_DATA__)); },\n' +
      '  saveStore: function(){},\n' +
      '  getAuthConfig: function(){ return { isDefault: false }; },\n' +
      '  getCloudConfig: function(){ return { autoSync: false }; },\n' +
      '  getCloudToken: function(){ return ""; },\n' +
      '  fetchCloudJsonFile: async function(){ return null; },\n' +
      '  fetchStudentFromCloudByCode: async function(){ return null; },\n' +
      '  lookupStudentMultiTenant: async function(){ return { ok: true, matches: [] }; },\n' +
      '  fetchPublicClassroom: async function(){ return null; },\n' +
      '  fetchAndUnlockTutorVault: async function(){ return { ok: false }; },\n' +
      '  refreshTutorVaultIfUnlocked: async function(){ return null; },\n' +
      '  refreshActiveTutorFromCloud: async function(){ return null; },\n' +
      '  pushStoreToCloud: async function(){ return { ok: false }; },\n' +
      '  pushStoreToGitHub: async function(){ return { ok: false }; }\n' +
      '};\n' +
      '(' + Eval.__factory.toString() + ')(window);\n' +
      '(' + Charts.__factory.toString() + ')(window);\n' +
      '(' + initApp.toString() + ')(window);\n';

    const scriptEl = document.createElement('script');
    scriptEl.textContent = inlineJs;
    docClone.querySelector('body').appendChild(scriptEl);

    const finalHtml = '<!DOCTYPE html>\n' + docClone.outerHTML;
    downloadTextFile('Tra-Cuu-Tien-Do-Hoc-Tap.html', finalHtml, 'text/html;charset=utf-8');
    showToast('Đã tải xuống file Web Tra cứu dành riêng cho Phụ huynh!');
  }

  // ==================== PHIẾU IN A4: ĐÁNH GIÁ + SỐ BUỔI + HỌC PHÍ + VIETQR ====================
  function getReportForMonthSafe(student, monthKey) {
    let tl = Eval.evaluateStudentTimeline(store, student.id);
    if (tl.byMonth && tl.byMonth[monthKey]) {
      return tl.byMonth[monthKey];
    }
    const tempReviews = Object.assign({}, store.monthlyReviews || {});
    tempReviews[student.id + '_' + monthKey] = { approved: false };
    const tempStore = Object.assign({}, store, { monthlyReviews: tempReviews });
    tl = Eval.evaluateStudentTimeline(tempStore, student.id);
    return tl.byMonth[monthKey];
  }

  function buildSingleStudentSlipHtml(student, monthKey, includeSessions) {
    const meta = store.meta || {};
    const bank = meta.bankInfo || {};
    const report = getReportForMonthSafe(student, monthKey);
    const cal = (report && report.calendarTuition) || Eval.computeMonthCalendarAndTuition(store, student, monthKey);
    const hasDetailSessions = report && Array.isArray(report.sessions) && report.sessions.length > 0;
    const todayStr = Eval.formatDateVN(todayISO());

    const testText =
      report && report.testAvg10 !== null ? report.testAvg10 + ' / 10' : 'Chưa KT';
    const testSub =
      report && report.progress && report.progress.hasPrev && report.progress.testDelta !== null
        ? (report.progress.testDelta > 0 ? '+' : '') + report.progress.testDelta + 'đ vs ' + report.progress.prevMonthLabel
        : report && report.progress
        ? report.progress.summaryLabel
        : '—';

    const criteria = [
      { label: 'Mức độ tập trung & chủ động', val: report ? report.focusAvg : 0, cls: '' },
      { label: 'Ý thức hoàn thành BTVN (' + (report ? report.homeworkRate : 0) + '%)', val: report ? report.homeworkScore10 : 0, cls: 'fill-green' },
      { label: 'Tính cẩn thận (toán/trình bày)', val: report ? report.carefulnessAvg : 0, cls: report && report.carefulnessAvg < 7.5 ? 'fill-amber' : '' },
      { label: 'Tư duy vận dụng công thức', val: report ? report.thinkingAvg : 0, cls: '' },
      { label: 'Mức độ hiểu bài trên lớp', val: report ? report.understandingAvg : 0, cls: 'fill-green' }
    ];

    const criteriaHtml = hasDetailSessions
      ? criteria
          .map(function (c) {
            const pct = Math.max(0, Math.min(100, Math.round((Number(c.val) || 0) * 10)));
            return (
              '<div class="slip-metric-row">' +
              '<div class="slip-metric-head"><span>' + esc(c.label) + '</span><strong>' + c.val + '/10</strong></div>' +
              '<div class="slip-bar-track"><div class="slip-bar-fill ' + c.cls + '" style="width:' + pct + '%"></div></div>' +
              '</div>'
            );
          })
          .join('')
      : '<div style="font-size:11px;color:#64748b;padding:6px 0">Chưa có nhật ký điểm chi tiết từng tiêu chí trong tháng này.</div>';

    const testsHtml =
      report && report.tests && report.tests.length > 0
        ? '<table class="slip-mini-table">' +
          '<thead><tr><th style="width:58px">Ngày</th><th>Bài kiểm tra</th><th style="width:54px">Điểm</th></tr></thead><tbody>' +
          report.tests
            .map(function (t) {
              return (
                '<tr>' +
                '<td>' + esc(Eval.formatDateVN(t.date).slice(0, 5)) + '</td>' +
                '<td><strong>' + esc(t.title) + '</strong>' + (t.comment ? '<div style="color:#475569;font-size:10px">' + esc(t.comment) + '</div>' : '') + '</td>' +
                '<td style="text-align:center"><strong>' + esc(t.score) + '/' + esc(t.maxScore || 10) + '</strong></td>' +
                '</tr>'
              );
            })
            .join('') +
          '</tbody></table>'
        : '<div style="font-size:10.5px;color:#64748b;margin-top:6px">• Chưa ghi nhận bài kiểm tra riêng trong tháng này.</div>';

    const gaps = (report && report.knowledgeGaps) || [];
    const gapTagMap = {
      high: { cls: 'is-high', txt: '[Cần ưu tiên]' },
      improving: { cls: '', txt: '[Đang cải thiện]' },
      resolved: { cls: 'is-resolved', txt: '[Đã khắc phục]' }
    };
    const gapsHtml =
      gaps.length > 0
        ? '<div class="slip-gap-list">' +
          gaps
            .slice(0, 6)
            .map(function (g) {
              const gm = gapTagMap[g.status] || gapTagMap.improving;
              return (
                '<div class="slip-gap-item ' + gm.cls + '">' +
                '<div><span class="slip-gap-tag">' + gm.txt + '</span><strong>' + esc(g.topic) + '</strong></div>' +
                '<div style="color:#334155;font-size:10.2px;margin-top:2px">→ ' + esc(g.plan) + '</div>' +
                '</div>'
              );
            })
            .join('') +
          '</div>'
        : '<div style="font-size:11px;color:#065f46;background:#ecfdf5;border:1px solid #a7f3d0;padding:8px 10px;border-radius:6px">✓ Học sinh nắm chắc kiến thức đã học trong tháng, chưa phát hiện lỗ hổng đáng chú ý.</div>';

    let sessionsSectionHtml = '';
    if (includeSessions && hasDetailSessions) {
      const attShortMap = {
        present: 'Có mặt',
        late: 'Đi muộn',
        excused: 'Nghỉ CP',
        absent: 'Nghỉ KP'
      };
      sessionsSectionHtml =
        '<div class="slip-section-title">III. Chi tiết nhật ký các buổi học trong ' + esc(Eval.formatMonthLabel(monthKey)) + ' (' + report.sessions.length + ' buổi)</div>' +
        '<table class="slip-sessions-table">' +
        '<thead><tr><th style="width:62px">Ngày</th><th>Nội dung chuyên đề</th><th style="width:64px">Chuyên cần</th><th style="width:48px">BTVN</th><th style="width:62px">Hiểu / CT</th><th>Nhận xét ngắn</th></tr></thead><tbody>' +
        report.sessions
          .map(function (s) {
            return (
              '<tr>' +
              '<td><strong>' + esc(Eval.formatDateVN(s.date).slice(0, 5)) + '</strong></td>' +
              '<td>' + esc(s.topic) + '</td>' +
              '<td>' + esc(attShortMap[s.attendance] || 'Có mặt') + '</td>' +
              '<td>' + Number(s.homeworkPct ?? 100) + '%</td>' +
              '<td>' + s.understanding + ' / ' + s.carefulness + '</td>' +
              '<td>' + esc(s.note || '—') + '</td>' +
              '</tr>'
            );
          })
          .join('') +
        '</tbody></table>';
    }

    const taughtDatesArr = [];
    const offDatesArr = [];
    cal.days.forEach(function (d) {
      const dm = String(d.day).padStart(2, '0') + '/' + String(cal.matrix.month).padStart(2, '0');
      if (d.status === 'taught') {
        taughtDatesArr.push(dm + ' (' + d.weekdayLabel + ')');
      } else if (d.status === 'makeup') {
        taughtDatesArr.push(dm + ' (' + d.weekdayLabel + ' - Học bù)');
      } else if (d.status === 'off') {
        offDatesArr.push(dm + (d.note ? ' [' + d.note + ']' : ''));
      }
    });

    const useCustomImg =
      (bank.qrMode === 'image' && bank.customQrDataUrl) || (!cal.vietQrUrl && bank.customQrDataUrl);
    const qrSrc = useCustomImg ? bank.customQrDataUrl : cal.vietQrUrl;

    const qrBlockHtml = qrSrc
      ? '<div class="slip-qr-title">Quét mã VietQR nộp học phí</div>' +
        '<img class="slip-qr-img" src="' + esc(qrSrc) + '" alt="Mã VietQR nộp học phí" />' +
        '<div class="slip-bank-meta">' +
        (bank.bankName ? '<div>Ngân hàng: <strong>' + esc(bank.bankName) + '</strong></div>' : '') +
        (bank.accountNo ? '<div>STK: <strong>' + esc(bank.accountNo) + '</strong></div>' : '') +
        (bank.accountName ? '<div>Chủ TK: <strong>' + esc(bank.accountName) + '</strong></div>' : '') +
        '<div>Nội dung: <code>' + esc(cal.transferContent) + '</code></div>' +
        '</div>'
      : '<div class="slip-qr-title">Mã VietQR nộp học phí</div>' +
        '<div class="slip-qr-placeholder">Chưa cài đặt mã VietQR.<br/>Vui lòng nhập STK trong tab Lịch dạy &amp; Học phí.</div>' +
        (meta.tutorPhone ? '<div class="slip-bank-meta">Liên hệ: <strong>' + esc(meta.tutorPhone) + '</strong></div>' : '');

    const sectionTuitionNum = includeSessions && hasDetailSessions ? 'IV' : 'III';
    const review = (report && report.review) || {
      highlights: 'Học sinh duy trì lịch học trong tháng.',
      concerns: 'Cần tiếp tục rèn luyện các chuyên đề trọng tâm.',
      nextPlan: 'Hoàn thành lộ trình học tập tháng tiếp theo.'
    };
    const nowParts = todayISO().split('-');
    const signDateStr = 'Ngày ' + nowParts[2] + ' tháng ' + nowParts[1] + ' năm ' + nowParts[0];

    return (
      '<article class="print-slip-page">' +
      '<div class="slip-header">' +
      '<div>' +
      '<div class="slip-brand-name">' + esc(meta.centerTitle || 'Hệ Thống Theo Dõi Tiến Độ Học Tập') + '</div>' +
      '<div class="slip-brand-meta">Gia sư phụ trách: <strong>' + esc(meta.tutorName || 'Thầy/Cô Gia sư KHTN') + '</strong>' + (meta.tutorPhone ? ' • SĐT/Zalo: ' + esc(meta.tutorPhone) : '') + '</div>' +
      '</div>' +
      '<div class="slip-header-right">' +
      '<div class="slip-code-box">MÃ HS: ' + esc(student.code) + '</div>' +
      '<div class="slip-issue-date">Ngày lập phiếu: ' + esc(todayStr) + '</div>' +
      '</div>' +
      '</div>' +

      '<div class="slip-main-title-wrap">' +
      '<h2 class="slip-main-title">PHIẾU ĐÁNH GIÁ KẾT QUẢ HỌC TẬP &amp; THÔNG BÁO HỌC PHÍ</h2>' +
      '<p class="slip-main-subtitle">Kỳ tổng kết: ' + esc(Eval.formatMonthLabel(monthKey)) + '</p>' +
      '</div>' +

      '<div class="slip-student-box">' +
      '<div>Học sinh: <strong>' + esc(student.name) + '</strong></div>' +
      '<div>Lớp / Môn học: <strong>' + esc(student.grade) + ' — ' + esc(student.subject) + '</strong></div>' +
      '<div>Phụ huynh: <strong>' + esc(student.parentName || 'Quý Phụ huynh') + '</strong></div>' +
      '<div>Lịch học cố định: <strong>' + esc(student.schedule || 'Theo thỏa thuận') + '</strong></div>' +
      '<div class="full-span">Mục tiêu trọng tâm: <strong>' + esc(student.goal || 'Nắm vững kiến thức nền tảng và nâng cao điểm số định kỳ.') + '</strong></div>' +
      '</div>' +

      '<div class="slip-kpi-strip">' +
      '<div class="slip-kpi-box slip-kpi-highlight">' +
      '<span class="slip-kpi-label">Điểm đánh giá tháng</span>' +
      '<div class="slip-kpi-val">' + (report && report.hasData ? report.overallScore100 + '/100' : '—') + '</div>' +
      '<span class="slip-kpi-sub">' + esc(report && report.hasData ? report.tier.label : 'Chưa đủ dữ liệu') + '</span>' +
      '</div>' +
      '<div class="slip-kpi-box">' +
      '<span class="slip-kpi-label">Số buổi học thực tế</span>' +
      '<div class="slip-kpi-val">' + cal.billableSessions + ' buổi</div>' +
      '<span class="slip-kpi-sub">' + cal.taughtDays + ' chính + ' + cal.makeupDays + ' bù</span>' +
      '</div>' +
      '<div class="slip-kpi-box">' +
      '<span class="slip-kpi-label">Thái độ &amp; BTVN</span>' +
      '<div class="slip-kpi-val">' + (hasDetailSessions ? report.attitudeAvg10 + '/10' : '—') + '</div>' +
      '<span class="slip-kpi-sub">BTVN: ' + (hasDetailSessions ? report.homeworkRate + '%' : '—') + '</span>' +
      '</div>' +
      '<div class="slip-kpi-box">' +
      '<span class="slip-kpi-label">Điểm kiểm tra TB</span>' +
      '<div class="slip-kpi-val">' + esc(testText) + '</div>' +
      '<span class="slip-kpi-sub">' + esc(testSub) + '</span>' +
      '</div>' +
      '</div>' +

      '<div class="slip-section-title">I. Chi tiết đánh giá &amp; Kiến thức cần bổ sung</div>' +
      '<div class="slip-eval-grid">' +
      '<div>' + criteriaHtml + testsHtml + '</div>' +
      '<div><div style="font-size:11px;font-weight:700;color:#1e293b;margin-bottom:5px">🎯 Mảng kiến thức cần bổ sung &amp; Hướng khắc phục:</div>' + gapsHtml + '</div>' +
      '</div>' +

      '<div class="slip-section-title">II. Tổng hợp nhận xét &amp; Định hướng của Gia sư</div>' +
      '<div class="slip-remarks-box">' +
      '<p><strong>🌟 Điểm sáng &amp; Sự tiến bộ:</strong> ' + esc(review.highlights) + '</p>' +
      '<p><strong>⚠️ Vấn đề cần lưu ý:</strong> ' + esc(review.concerns) + '</p>' +
      '<p><strong>🚀 Định hướng tháng tới:</strong> ' + esc(review.nextPlan) + '</p>' +
      '</div>' +

      sessionsSectionHtml +

      '<div class="slip-section-title">' + sectionTuitionNum + '. Thống kê số buổi học, Học phí &amp; Thanh toán VietQR</div>' +
      '<div class="slip-tuition-qr-grid">' +
      '<div class="slip-tuition-left">' +
      '<div class="slip-dates-box">' +
      '<div><strong>📅 Các ngày đã học (' + cal.billableSessions + ' buổi):</strong> ' +
      (taughtDatesArr.length > 0 ? esc(taughtDatesArr.join(', ')) : '<em>Chưa tích buổi nào trên lịch tháng này.</em>') +
      '</div>' +
      (offDatesArr.length > 0
        ? '<div style="margin-top:4px;color:#92400e"><strong>⏸️ Ngày nghỉ / dời lịch (không tính phí):</strong> ' + esc(offDatesArr.join(', ')) + '</div>'
        : '') +
      '</div>' +

      '<div class="slip-fee-rows">' +
      '<div class="slip-fee-row"><span>Số buổi học chính khóa:</span><strong>' + cal.taughtDays + ' buổi</strong></div>' +
      '<div class="slip-fee-row"><span>Số buổi học bù:</span><strong>' + cal.makeupDays + ' buổi</strong></div>' +
      '<div class="slip-fee-row"><span>Tổng số buổi tính học phí:</span><strong>' + cal.billableSessions + ' buổi</strong></div>' +
      '<div class="slip-fee-row"><span>Đơn giá mỗi buổi:</span><strong>' + esc(Eval.formatCurrencyVND(cal.feePerSession)) + ' / buổi</strong></div>' +
      '</div>' +

      '<div class="slip-total-highlight">' +
      '<div>' +
      '<span class="slip-total-label">TỔNG SỐ TIỀN CẦN ĐÓNG</span>' +
      '<span class="slip-total-formula">' + esc(Eval.formatCurrencyVND(cal.feePerSession)) + ' × ' + cal.billableSessions + ' buổi</span>' +
      '</div>' +
      '<div class="slip-total-num">' + esc(Eval.formatCurrencyVND(cal.totalTuition)) + '</div>' +
      '</div>' +

      '<div class="slip-pay-status-line">' +
      '<span>Trạng thái: <strong>' + (cal.paid ? '✅ Đã thanh toán đủ' : '⏳ Chờ thanh toán') + '</strong></span>' +
      (cal.paymentNote ? '<span style="color:#1e40af">Ghi chú: ' + esc(cal.paymentNote) + '</span>' : '') +
      '</div>' +
      '</div>' +

      '<div class="slip-qr-right">' + qrBlockHtml + '</div>' +
      '</div>' +

      '<div class="slip-footer-sign">' +
      '<div>' +
      '<strong>🔎 Tra cứu tiến độ trực tuyến:</strong> Phụ huynh nhập mã <code>' + esc(student.code) + '</code> trên Cổng thông tin học tập để xem biểu đồ tiến bộ và lịch học cập nhật mới nhất.<br/>' +
      '<span style="color:#64748b">Cảm ơn Quý Phụ huynh đã luôn đồng hành cùng gia sư trong việc học của con!</span>' +
      '</div>' +
      '<div class="slip-sign-box">' +
      '<div><em>' + esc(signDateStr) + '</em></div>' +
      '<div><strong>Gia sư phụ trách</strong></div>' +
      '<div class="slip-sign-space"></div>' +
      '<div><strong>' + esc(meta.tutorName || '') + '</strong></div>' +
      '</div>' +
      '</div>' +
      '</article>'
    );
  }

  function renderPrintSlipPreview() {
    const sheetsEl = $('print-slip-sheets');
    if (!sheetsEl) return;
    const isParentMode = IS_READONLY_PARENT || state.mode === 'parent';
    const scope = isParentMode ? 'single' : ($('print-scope-select') ? $('print-scope-select').value : 'single');
    const monthKey = ($('print-month-input') && $('print-month-input').value) || state.activeMonthKey || currentMonthISO();
    const includeSessions = $('print-include-sessions') ? $('print-include-sessions').checked : true;

    const wrapStu = $('wrap-print-student');
    if (wrapStu && !isParentMode) {
      wrapStu.classList.toggle('hidden', scope === 'all');
    }

    let targets = [];
    if (scope === 'all' && !isParentMode) {
      targets = store.students.slice();
    } else {
      const targetId = isParentMode
        ? state.activeStudentId
        : ($('print-student-select') && $('print-student-select').value) || state.activeStudentId;
      const found = store.students.find(function (s) { return s.id === targetId; });
      if (found) targets = [found];
    }

    if (targets.length === 0) {
      sheetsEl.innerHTML = '<div class="alert alert-info">Chưa có học sinh nào để tạo phiếu in.</div>';
      return;
    }

    sheetsEl.innerHTML = targets
      .map(function (stu) {
        return buildSingleStudentSlipHtml(stu, monthKey, includeSessions);
      })
      .join('');
  }

  function openPrintSlipModal(studentId, monthKey, scope) {
    const isParentMode = IS_READONLY_PARENT || state.mode === 'parent';
    const targetScope = isParentMode ? 'single' : (scope || 'single');

    if (!isParentMode) {
      populateAllStudentSelects(studentId || state.activeStudentId);
      if ($('wrap-print-scope')) $('wrap-print-scope').classList.remove('hidden');
      if ($('print-scope-select')) $('print-scope-select').value = targetScope;
      if ($('print-student-select') && studentId) $('print-student-select').value = studentId;
      if ($('wrap-print-student')) $('wrap-print-student').classList.toggle('hidden', targetScope === 'all');

      const bank = (store.meta && store.meta.bankInfo) || {};
      const missingQr = !String(bank.accountNo || '').trim() && !bank.customQrDataUrl;
      if ($('print-missing-qr-alert')) {
        $('print-missing-qr-alert').classList.toggle('hidden', !missingQr);
      }
    } else {
      if ($('wrap-print-scope')) $('wrap-print-scope').classList.add('hidden');
      if ($('wrap-print-student')) $('wrap-print-student').classList.add('hidden');
      if ($('print-missing-qr-alert')) $('print-missing-qr-alert').classList.add('hidden');
    }

    if ($('print-month-input')) {
      $('print-month-input').value = monthKey || state.activeMonthKey || currentMonthISO();
    }

    document.body.classList.add('printing-slip-active');
    openModal('modal-print-slip');
    renderPrintSlipPreview();
  }

  function closePrintSlipModal() {
    closeModal('modal-print-slip');
    document.body.classList.remove('printing-slip-active');
  }

  function executeBrowserPrintWhenImagesReady() {
    const container = $('print-slip-sheets');
    const imgs = container ? Array.from(container.querySelectorAll('img')) : [];
    const pending = imgs.filter(function (img) {
      return !img.complete;
    });

    const triggerPrint = (function () {
      let called = false;
      return function () {
        if (called) return;
        called = true;
        window.print();
      };
    })();

    if (pending.length === 0) {
      triggerPrint();
      return;
    }

    let remaining = pending.length;
    const timer = setTimeout(triggerPrint, 2500);
    pending.forEach(function (img) {
      const doneOne = function () {
        remaining -= 1;
        if (remaining <= 0) {
          clearTimeout(timer);
          triggerPrint();
        }
      };
      img.addEventListener('load', doneOne, { once: true });
      img.addEventListener('error', doneOne, { once: true });
    });
  }

  function downloadTextFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 200);
  }

  // ==================== GẮN SỰ KIỆN TƯƠNG TÁC ====================
  function bindEvents() {
    $('btn-brand-home').addEventListener('click', function () {
      state.mode = 'parent';
      $('parent-report-container').classList.add('hidden');
      $('parent-lookup-wrapper').classList.remove('hidden');
      renderParentLanding();
      syncBrandAndNav();
    });

    $('btn-switch-parent').addEventListener('click', function () {
      state.mode = 'parent';
      renderParentLanding();
      syncBrandAndNav();
    });

    if ($('btn-switch-tutor')) {
      $('btn-switch-tutor').addEventListener('click', function () {
        promptOrOpenTutorPortal();
      });
    }

    document.addEventListener('click', function (e) {
      const closeBtn = e.target.closest('[data-close-modal]');
      if (closeBtn) {
        closeModal(closeBtn.getAttribute('data-close-modal'));
      }
    });

    $('form-student-lookup').addEventListener('submit', function (e) {
      e.preventDefault();
      const raw = $('input-student-code').value;
      lookupAndOpenStudentByCode(raw);
    });

    $('demo-code-chips').addEventListener('click', function (e) {
      const chip = e.target.closest('[data-demo-code]');
      if (!chip) return;
      const code = chip.getAttribute('data-demo-code');
      $('input-student-code').value = code;
      lookupAndOpenStudentByCode(code);
    });

    $('btn-back-lookup').addEventListener('click', function () {
      $('parent-report-container').classList.add('hidden');
      $('parent-lookup-wrapper').classList.remove('hidden');
      renderParentLanding();
    });

    $('report-month-tabs').addEventListener('click', function (e) {
      const btn = e.target.closest('[data-report-month]');
      if (!btn) return;
      state.activeMonthKey = btn.getAttribute('data-report-month');
      const stu = store.students.find(function (s) { return s.id === state.activeStudentId; });
      if (stu) {
        renderStudentDashboard(stu, Eval.evaluateStudentTimeline(store, stu.id));
      }
    });

    $('btn-copy-parent-link').addEventListener('click', function () {
      const stu = store.students.find(function (s) { return s.id === state.activeStudentId; });
      if (!stu) return;
      const base = getBasePageUrl();
      const slugPart = state.classroomSlug || state.activeTutorSlug;
      const shareUrl = slugPart
        ? base + '?lop=' + encodeURIComponent(slugPart) + '&code=' + encodeURIComponent(stu.code)
        : base + '?code=' + encodeURIComponent(stu.code);
      copyTextToClipboard(shareUrl, 'Đã sao chép đường dẫn tra cứu của mã ' + stu.code);
    });

    if ($('btn-exit-classroom')) {
      $('btn-exit-classroom').addEventListener('click', function () {
        state.classroomSlug = '';
        publicMetaOverride = null;
        try {
          window.history.replaceState({}, '', getBasePageUrl());
        } catch (e) {}
        $('parent-report-container').classList.add('hidden');
        $('parent-lookup-wrapper').classList.remove('hidden');
        if ($('lookup-disambiguation-box')) $('lookup-disambiguation-box').classList.add('hidden');
        syncBrandAndNav();
        renderParentLanding();
      });
    }

    if ($('lookup-disambiguation-box')) {
      $('lookup-disambiguation-box').addEventListener('click', function (e) {
        const pick = e.target.closest('[data-pick-match-idx]');
        if (!pick) return;
        const idx = Number(pick.getAttribute('data-pick-match-idx'));
        if (pendingDisambiguationMatches[idx]) {
          openMatchedStudentSlice(pendingDisambiguationMatches[idx], null);
        }
      });
    }

    $('btn-print-report').addEventListener('click', function () {
      openPrintSlipModal(state.activeStudentId, state.activeMonthKey, 'single');
    });

    if ($('btn-close-print-modal')) {
      $('btn-close-print-modal').addEventListener('click', closePrintSlipModal);
    }
    if ($('btn-execute-print')) {
      $('btn-execute-print').addEventListener('click', executeBrowserPrintWhenImagesReady);
    }
    if ($('print-month-input')) {
      $('print-month-input').addEventListener('change', renderPrintSlipPreview);
    }
    if ($('print-include-sessions')) {
      $('print-include-sessions').addEventListener('change', renderPrintSlipPreview);
    }

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && $('modal-print-slip') && !$('modal-print-slip').classList.contains('hidden')) {
        closePrintSlipModal();
      }
    });

    if ($('btn-nav-tutor-bio')) {
      $('btn-nav-tutor-bio').addEventListener('click', jumpToTutorBioPage);
    }

    document.addEventListener('click', function (e) {
      const bioBtn = e.target.closest('[data-open-full-bio]');
      if (bioBtn) {
        jumpToTutorBioPage();
        return;
      }
      const cpBtn = e.target.closest('[data-copy-text]');
      if (!cpBtn) return;
      const txt = cpBtn.getAttribute('data-copy-text');
      if (txt && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(function () {
          showToast('Đã sao chép: ' + txt);
        });
      }
    });

    if (IS_READONLY_PARENT) return;

    // ==================== SỰ KIỆN PHÍA GIA SƯ ====================
    if ($('btn-hero-open-register')) {
      $('btn-hero-open-register').addEventListener('click', function () {
        openAuthModal('register');
      });
    }
    if ($('btn-hero-open-login')) {
      $('btn-hero-open-login').addEventListener('click', function () {
        openAuthModal('login');
      });
    }
    if ($('tab-auth-login')) {
      $('tab-auth-login').addEventListener('click', function () {
        switchAuthModalTab('login');
      });
    }
    if ($('tab-auth-register')) {
      $('tab-auth-register').addEventListener('click', function () {
        switchAuthModalTab('register');
      });
    }
    if ($('input-reg-slug')) {
      $('input-reg-slug').addEventListener('input', function () {
        const norm = Data.normalizeTutorSlug($('input-reg-slug').value);
        if ($('reg-slug-preview')) {
          $('reg-slug-preview').textContent = 'Link lớp của bạn: ' + getClassroomShareUrl(norm || 'ten-cua-ban');
        }
      });
    }
    if ($('btn-copy-classroom-url')) {
      $('btn-copy-classroom-url').addEventListener('click', function () {
        const url = getClassroomShareUrl(state.activeTutorSlug);
        copyTextToClipboard(url, 'Đã sao chép link phòng học riêng gửi Phụ huynh!');
      });
    }
    if ($('btn-settings-copy-link')) {
      $('btn-settings-copy-link').addEventListener('click', function () {
        const url = getClassroomShareUrl(state.activeTutorSlug);
        copyTextToClipboard(url, 'Đã sao chép link phòng học riêng gửi Phụ huynh!');
      });
    }
    if ($('btn-open-classroom-preview')) {
      $('btn-open-classroom-preview').addEventListener('click', function () {
        state.classroomSlug = state.activeTutorSlug;
        publicMetaOverride = null;
        state.mode = 'parent';
        $('parent-report-container').classList.add('hidden');
        $('parent-lookup-wrapper').classList.remove('hidden');
        syncBrandAndNav();
        renderParentLanding();
      });
    }
    if ($('btn-manual-cloud-sync')) {
      $('btn-manual-cloud-sync').addEventListener('click', function () {
        runCloudSyncNow(false);
      });
    }
    if ($('btn-import-legacy-local')) {
      $('btn-import-legacy-local').addEventListener('click', function () {
        if (!window.confirm('Chuyển toàn bộ dữ liệu cũ đang lưu trên trình duyệt này vào tài khoản @' + state.activeTutorSlug + '? Dữ liệu hiện tại trên tài khoản này sẽ được thay bằng dữ liệu cũ đó.')) {
          return;
        }
        const legacy = Data.readLegacyLocalStore();
        if (!legacy) {
          showToast('Không tìm thấy dữ liệu cũ hợp lệ trên máy này.');
          return;
        }
        store = legacy;
        publicMetaOverride = null;
        Data.saveStore(store);
        syncBrandAndNav();
        renderTutorPortal();
        runCloudSyncNow(false);
      });
    }

    if ($('print-scope-select')) {
      $('print-scope-select').addEventListener('change', renderPrintSlipPreview);
    }
    if ($('print-student-select')) {
      $('print-student-select').addEventListener('change', renderPrintSlipPreview);
    }
    if ($('btn-print-all-slips')) {
      $('btn-print-all-slips').addEventListener('click', function () {
        if (store.students.length === 0) {
          showToast('Chưa có học sinh nào để in phiếu!');
          return;
        }
        openPrintSlipModal(store.students[0].id, currentMonthISO(), 'all');
      });
    }
    if ($('btn-print-from-calendar')) {
      $('btn-print-from-calendar').addEventListener('click', function () {
        const stuId = $('cal-student-select').value;
        const mKey = $('cal-month-picker').value || currentMonthISO();
        if (!stuId) {
          showToast('Vui lòng chọn học sinh trước khi in phiếu!');
          return;
        }
        openPrintSlipModal(stuId, mKey, 'single');
      });
    }
    if ($('btn-print-from-eval')) {
      $('btn-print-from-eval').addEventListener('click', function () {
        const stuId = $('eval-student-select').value;
        const mKey = $('eval-month-select').value || currentMonthISO();
        if (!stuId) {
          showToast('Vui lòng chọn học sinh trước khi in phiếu!');
          return;
        }
        openPrintSlipModal(stuId, mKey, 'single');
      });
    }
    if ($('btn-jump-bank-from-print')) {
      $('btn-jump-bank-from-print').addEventListener('click', function () {
        closePrintSlipModal();
        switchTutorTab('calendar');
        setTimeout(function () {
          if ($('bank-account-no')) $('bank-account-no').focus();
        }, 80);
      });
    }

    $('btn-toggle-pwd-vis').addEventListener('click', function () {
      const inp = $('input-tutor-password');
      inp.type = inp.type === 'password' ? 'text' : 'password';
    });

    $('form-tutor-login').addEventListener('submit', async function (e) {
      e.preventDefault();
      const rawSlug = $('input-login-slug') ? $('input-login-slug').value.trim() : '';
      const pwd = $('input-tutor-password').value;
      const submitBtn = $('btn-submit-login');
      const prevBtnTxt = submitBtn ? submitBtn.textContent : '';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Đang đăng nhập...';
      }
      $('login-error').classList.add('hidden');
      $('login-password-hint').classList.add('hidden');

      let res = null;
      if (typeof Data.isSupabaseConfigured === 'function' && Data.isSupabaseConfigured()) {
        res = await Data.loginTutorAccount(rawSlug, pwd);
      } else {
        const localOk = Data.verifyTutorPassword(pwd);
        res = localOk ? { ok: true, slug: '', store: Data.loadStore('') } : { ok: false, error: 'Mật khẩu không chính xác.' };
      }

      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = prevBtnTxt || 'Đăng nhập Quản lý';
      }

      if (!res || !res.ok) {
        $('login-error').textContent = (res && res.error) || 'Mật khẩu hoặc tên đăng nhập không chính xác!';
        $('login-error').classList.remove('hidden');
        if (res && res.hint) {
          $('login-password-hint').textContent = '💡 Gợi ý mật khẩu: ' + res.hint;
          $('login-password-hint').classList.remove('hidden');
        }
        return;
      }

      state.activeTutorSlug = res.slug || '';
      state.classroomSlug = res.slug || state.classroomSlug;
      store = res.store || Data.loadStore(state.activeTutorSlug);
      publicMetaOverride = null;
      state.tutorUnlocked = true;
      sessionStorage.setItem(TUTOR_SESSION_KEY, '1');
      closeModal('modal-tutor-login');
      state.mode = 'tutor';
      syncBrandAndNav();
      updateCloudSyncUi();
      renderTutorPortal();
      showToast('✅ Đăng nhập tài khoản @' + (state.activeTutorSlug || 'giasu') + ' thành công!');
    });

    if ($('form-tutor-register')) {
      $('form-tutor-register').addEventListener('submit', async function (e) {
        e.preventDefault();
        const slug = $('input-reg-slug').value.trim();
        const displayName = $('input-reg-name').value.trim();
        const centerTitle = $('input-reg-center').value.trim();
        const pwd = $('input-reg-password').value;
        const confirmPwd = $('input-reg-confirm').value;
        const hint = $('input-reg-hint').value.trim();
        const includeSample = $('chk-reg-sample') ? $('chk-reg-sample').checked : true;
        const errBox = $('register-error');
        errBox.classList.add('hidden');

        if (pwd !== confirmPwd) {
          errBox.textContent = 'Mật khẩu xác nhận không khớp!';
          errBox.classList.remove('hidden');
          return;
        }

        const submitBtn = $('btn-submit-register');
        const prevBtnTxt = submitBtn ? submitBtn.textContent : '';
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = 'Đang tạo tài khoản...';
        }

        const res = await Data.registerTutorAccount({
          slug: slug,
          displayName: displayName,
          centerTitle: centerTitle,
          password: pwd,
          hint: hint,
          includeSample: includeSample
        });

        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = prevBtnTxt || '🚀 Tạo tài khoản Gia sư miễn phí';
        }

        if (!res || !res.ok) {
          errBox.textContent = (res && res.error) || 'Không thể tạo tài khoản. Vui lòng thử lại!';
          errBox.classList.remove('hidden');
          return;
        }

        state.activeTutorSlug = res.slug;
        state.classroomSlug = res.slug;
        store = res.store;
        publicMetaOverride = null;
        state.tutorUnlocked = true;
        sessionStorage.setItem(TUTOR_SESSION_KEY, '1');
        closeModal('modal-tutor-login');
        state.mode = 'tutor';
        syncBrandAndNav();
        updateCloudSyncUi();
        renderTutorPortal();
        showToast('🎉 Đã tạo tài khoản Gia sư @' + res.slug + '! Link lớp của bạn đã sẵn sàng.');
      });
    }

    if ($('btn-sync-cloud-header')) {
      $('btn-sync-cloud-header').addEventListener('click', function () {
        runCloudSyncNow(false);
      });
    }

    if ($('chk-gh-autosync')) {
      $('chk-gh-autosync').addEventListener('change', function () {
        if (typeof Data.saveCloudAutoSync === 'function') {
          Data.saveCloudAutoSync($('chk-gh-autosync').checked);
        }
      });
    }

    $('btn-tutor-logout').addEventListener('click', function () {
      state.tutorUnlocked = false;
      state.activeTutorSlug = '';
      if (typeof Data.setActiveTutorSlug === 'function') {
        Data.setActiveTutorSlug('');
      }
      sessionStorage.removeItem(TUTOR_SESSION_KEY);
      state.mode = 'parent';
      syncBrandAndNav();
      renderParentLanding();
      showToast('Đã đăng xuất khỏi khu vực Gia sư.');
    });

    $('btn-open-pwd-tab').addEventListener('click', function () {
      switchTutorTab('settings');
      setTimeout(function () { $('pwd-current').focus(); }, 60);
    });

    $('btn-jump-set-pwd').addEventListener('click', function () {
      switchTutorTab('settings');
      setTimeout(function () { $('pwd-current').focus(); }, 60);
    });

    document.querySelectorAll('.tutor-tab-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchTutorTab(btn.getAttribute('data-tab'));
      });
    });

    $('input-filter-students').addEventListener('input', renderTutorStudentsTab);

    $('btn-add-student').addEventListener('click', function () {
      openStudentModal(null);
    });

    $('stu-subject').addEventListener('change', function () {
      if (!$('stu-edit-id').value) {
        renderCurriculumEditorRows(defaultCurriculumForSubject($('stu-subject').value));
      }
    });

    $('btn-random-code').addEventListener('click', function () {
      const subj = $('stu-subject').value;
      const prefix =
        subj.indexOf('Lý') !== -1 ? 'LY' : subj.indexOf('Hóa') !== -1 ? 'HOA' : subj.indexOf('KHTN') !== -1 ? 'KHTN' : 'TOAN';
      const num = Math.floor(1000 + Math.random() * 9000);
      $('stu-code').value = prefix + '-' + num;
    });

    $('btn-add-curriculum-row').addEventListener('click', function () {
      const div = document.createElement('div');
      div.className = 'curr-edit-row';
      div.innerHTML =
        '<input type="text" class="curr-row-title" placeholder="Tên chương / chuyên đề..." required />' +
        '<input type="number" class="curr-row-pct" min="0" max="100" value="0" />' +
        '<button type="button" class="btn btn-danger-outline btn-xs btn-remove-curr">&times;</button>';
      $('stu-curriculum-rows').appendChild(div);
    });

    $('stu-curriculum-rows').addEventListener('click', function (e) {
      if (e.target.closest('.btn-remove-curr')) {
        e.target.closest('.curr-edit-row').remove();
      }
    });

    $('form-student').addEventListener('submit', function (e) {
      e.preventDefault();
      const editId = $('stu-edit-id').value;
      const cleanCode = $('stu-code').value.trim().toUpperCase().replace(/\s+/g, '');
      const cleanName = $('stu-name').value.trim();

      if (!cleanCode || !cleanName) return;

      const duplicate = store.students.find(function (s) {
        return s.code.toUpperCase() === cleanCode && s.id !== editId;
      });
      if (duplicate) {
        $('stu-form-error').textContent =
          'Mã học sinh "' + cleanCode + '" đã được dùng cho em ' + duplicate.name + '. Vui lòng đặt mã riêng khác!';
        $('stu-form-error').classList.remove('hidden');
        return;
      }

      const currList = [];
      $('stu-curriculum-rows').querySelectorAll('.curr-edit-row').forEach(function (row) {
        const t = row.querySelector('.curr-row-title').value.trim();
        const p = Number(row.querySelector('.curr-row-pct').value) || 0;
        if (t) currList.push({ id: uid('c'), title: t, progress: Math.max(0, Math.min(100, p)) });
      });

      if (editId) {
        const target = store.students.find(function (s) { return s.id === editId; });
        if (target) {
          target.code = cleanCode;
          target.name = cleanName;
          target.grade = $('stu-grade').value.trim();
          target.subject = $('stu-subject').value;
          target.parentName = $('stu-parent').value.trim();
          if ($('stu-fee')) target.feePerSession = Math.max(0, Number($('stu-fee').value) || 0);
          target.schedule = $('stu-schedule').value.trim();
          target.goal = $('stu-goal').value.trim();
          target.curriculum = currList;
        }
        showToast('Đã cập nhật thông tin & mã học sinh ' + cleanCode);
      } else {
        store.students.push({
          id: uid('stu'),
          code: cleanCode,
          name: cleanName,
          grade: $('stu-grade').value.trim() || 'THCS/THPT',
          subject: $('stu-subject').value,
          feePerSession: $('stu-fee') ? Math.max(0, Number($('stu-fee').value) || 0) : 250000,
          parentName: $('stu-parent').value.trim(),
          schedule: $('stu-schedule').value.trim(),
          goal: $('stu-goal').value.trim(),
          startDate: todayISO(),
          curriculum: currList
        });
        showToast('Đã thêm học sinh ' + cleanName + ' (Mã: ' + cleanCode + ')');
      }

      Data.saveStore(store);
      closeModal('modal-student-form');
      renderTutorPortal();
    });

    $('btn-bulk-students').addEventListener('click', function () {
      $('bulk-import-msg').classList.add('hidden');
      openModal('modal-bulk-import');
    });

    $('form-bulk-import').addEventListener('submit', function (e) {
      e.preventDefault();
      const lines = $('bulk-students-text')
        .value.split(/\r?\n/)
        .map(function (l) { return l.trim(); })
        .filter(Boolean);

      let added = 0;
      let updated = 0;

      lines.forEach(function (line) {
        let parts;
        if (line.indexOf('|') !== -1) {
          parts = line.split('|');
        } else if (line.indexOf(',') !== -1) {
          parts = line.split(',');
        } else {
          parts = line.split(/\s+-\s+/);
        }
        parts = parts.map(function (p) { return p.trim(); });
        const code = (parts[0] || '').toUpperCase().replace(/\s+/g, '');
        if (!code) return;
        const name = parts[1] || 'Học sinh ' + code;
        const grade = parts[2] || 'Lớp 9';
        const subject = parts[3] || 'Toán';
        const goal = parts[4] || '';

        const existing = store.students.find(function (s) {
          return s.code.toUpperCase() === code;
        });
        if (existing) {
          existing.name = name;
          if (parts[2]) existing.grade = grade;
          if (parts[3]) existing.subject = subject;
          if (goal) existing.goal = goal;
          updated++;
        } else {
          store.students.push({
            id: uid('stu'),
            code: code,
            name: name,
            grade: grade,
            subject: subject,
            feePerSession: 250000,
            parentName: '',
            schedule: '',
            goal: goal,
            startDate: todayISO(),
            curriculum: defaultCurriculumForSubject(subject)
          });
          added++;
        }
      });

      Data.saveStore(store);
      $('bulk-students-text').value = '';
      closeModal('modal-bulk-import');
      renderTutorPortal();
      showToast('Đã nạp xong: thêm mới ' + added + ' mã, cập nhật ' + updated + ' mã học sinh!');
    });

    $('tutor-students-list').addEventListener('click', function (e) {
      const btn = e.target.closest('[data-stu-action]');
      if (!btn) return;
      const action = btn.getAttribute('data-stu-action');
      const id = btn.getAttribute('data-id');
      const stu = store.students.find(function (s) { return s.id === id; });
      if (!stu) return;

      if (action === 'preview') {
        openStudentReport(stu);
      } else if (action === 'open-calendar') {
        populateAllStudentSelects(stu.id);
        switchTutorTab('calendar');
      } else if (action === 'print-slip') {
        const tlPrint = Eval.evaluateStudentTimeline(store, stu.id);
        const latestPrintM = tlPrint.months[tlPrint.months.length - 1];
        openPrintSlipModal(stu.id, latestPrintM, 'single');
      } else if (action === 'log-session') {
        populateAllStudentSelects(stu.id);
        switchTutorTab('sessions');
      } else if (action === 'edit') {
        openStudentModal(stu);
      } else if (action === 'copy-zalo') {
        const tl = Eval.evaluateStudentTimeline(store, stu.id);
        const lastM = tl.months[tl.months.length - 1];
        const rep = tl.byMonth[lastM];
        const base = window.location.href.split('?')[0];
        const msg =
          'Kính gửi Phụ huynh em ' + stu.name + ' (' + stu.grade + ' - Môn ' + stu.subject + '),\n' +
          '🔑 Mã học sinh tra cứu của con là: ' + stu.code + '\n' +
          (rep && rep.hasData
            ? '📊 Đánh giá ' + rep.monthLabel + ': ' + rep.overallScore100 + '/100 điểm (' + rep.tier.label + ').\n'
            : '') +
          '👉 Phụ huynh nhập mã "' + stu.code + '" tại Cổng theo dõi học tập để xem chi tiết tiến độ, thái độ và kiến thức cần bổ sung: ' +
          base + '?code=' + encodeURIComponent(stu.code);
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(msg).then(function () {
            showToast('Đã copy tin nhắn kèm Mã học sinh ' + stu.code + ' để gửi Zalo!');
          });
        } else {
          showToast('Mã học sinh: ' + stu.code);
        }
      } else if (action === 'delete') {
        if (window.confirm('Bạn có chắc muốn xóa học sinh "' + stu.name + '" (Mã: ' + stu.code + ') cùng lịch sử buổi dạy của em không?')) {
          store.students = store.students.filter(function (s) { return s.id !== id; });
          store.sessions = store.sessions.filter(function (s) { return s.studentId !== id; });
          store.tests = store.tests.filter(function (t) { return t.studentId !== id; });
          Data.saveStore(store);
          renderTutorPortal();
          showToast('Đã xóa học sinh ' + stu.name);
        }
      }
    });

    // ==================== SỰ KIỆN TAB BUỔI DẠY ====================
    ['understanding', 'focus', 'carefulness', 'thinking'].forEach(function (field) {
      const inp = $('session-' + field);
      inp.addEventListener('input', function () {
        $('val-session-' + field).textContent = Number(inp.value).toFixed(1) + ' / 10';
      });
    });

    $('session-student-select').addEventListener('change', function () {
      refreshSessionPresets();
      renderSessionHistoryList();
    });

    $('session-month-filter').addEventListener('change', renderSessionHistoryList);

    $('session-gap-presets').addEventListener('click', function (e) {
      const chip = e.target.closest('[data-pick-session-gap]');
      if (!chip) return;
      const topic = chip.getAttribute('data-pick-session-gap');
      if (state.sessionDraftGaps.indexOf(topic) === -1) {
        state.sessionDraftGaps.push(topic);
        renderDraftGapTags('session-selected-gaps', state.sessionDraftGaps, 'session');
      }
    });

    $('btn-add-session-gap').addEventListener('click', function () {
      const v = $('session-custom-gap').value.trim();
      if (v && state.sessionDraftGaps.indexOf(v) === -1) {
        state.sessionDraftGaps.push(v);
        $('session-custom-gap').value = '';
        renderDraftGapTags('session-selected-gaps', state.sessionDraftGaps, 'session');
      }
    });

    document.addEventListener('click', function (e) {
      const rm = e.target.closest('[data-remove-gap]');
      if (!rm) return;
      const kind = rm.getAttribute('data-remove-gap');
      const idx = Number(rm.getAttribute('data-idx'));
      if (kind === 'session') {
        state.sessionDraftGaps.splice(idx, 1);
        renderDraftGapTags('session-selected-gaps', state.sessionDraftGaps, 'session');
      } else if (kind === 'test') {
        state.testDraftGaps.splice(idx, 1);
        renderDraftGapTags('test-selected-gaps', state.testDraftGaps, 'test');
      }
    });

    function resetSessionForm() {
      $('session-edit-id').value = '';
      $('session-form-heading').textContent = 'Ghi nhận buổi dạy mới';
      $('btn-submit-session').textContent = 'Lưu nhật ký buổi dạy';
      $('btn-cancel-session-edit').classList.add('hidden');
      $('session-topic').value = '';
      $('session-note').value = '';
      $('session-attendance').value = 'present';
      $('session-homework').value = '100';
      ['understanding', 'focus', 'carefulness', 'thinking'].forEach(function (f) {
        $('session-' + f).value = 8;
        $('val-session-' + f).textContent = '8.0 / 10';
      });
      state.sessionDraftGaps = [];
      renderDraftGapTags('session-selected-gaps', state.sessionDraftGaps, 'session');
    }

    $('btn-cancel-session-edit').addEventListener('click', resetSessionForm);

    $('form-add-session').addEventListener('submit', function (e) {
      e.preventDefault();
      const stuId = $('session-student-select').value;
      if (!stuId) {
        showToast('Vui lòng thêm và chọn học sinh trước!');
        return;
      }
      const payload = {
        id: $('session-edit-id').value || uid('ses'),
        studentId: stuId,
        date: $('session-date').value,
        topic: $('session-topic').value.trim(),
        attendance: $('session-attendance').value,
        homeworkPct: Number($('session-homework').value),
        understanding: Number($('session-understanding').value),
        focus: Number($('session-focus').value),
        carefulness: Number($('session-carefulness').value),
        thinking: Number($('session-thinking').value),
        gaps: state.sessionDraftGaps.slice(),
        note: $('session-note').value.trim()
      };

      if ($('session-edit-id').value) {
        const idx = store.sessions.findIndex(function (s) { return s.id === payload.id; });
        if (idx !== -1) store.sessions[idx] = payload;
        showToast('Đã cập nhật buổi dạy ngày ' + Eval.formatDateVN(payload.date));
      } else {
        store.sessions.push(payload);
        showToast('Đã lưu buổi dạy mới & tự động cập nhật điểm đánh giá tháng!');
      }

      $('session-month-filter').value = payload.date.slice(0, 7);
      store.calendarMarks = store.calendarMarks || {};
      const calKey = stuId + '_' + payload.date;
      if (payload.attendance === 'present' || payload.attendance === 'late') {
        const existingMark = store.calendarMarks[calKey];
        store.calendarMarks[calKey] = {
          status: existingMark && existingMark.status === 'makeup' ? 'makeup' : 'taught',
          note: (existingMark && existingMark.note) || payload.topic
        };
      } else {
        store.calendarMarks[calKey] = {
          status: 'off',
          note: payload.note || 'Nghỉ / Dời lịch'
        };
      }
      Data.saveStore(store);
      resetSessionForm();
      renderTutorPortal();
      switchTutorTab('sessions');
    });

    // ==================== SỰ KIỆN TAB LỊCH DẠY THÁNG & HỌC PHÍ / MÃ QR ====================
    $('cal-student-select').addEventListener('change', renderActiveStudentCalendarAndTuition);
    $('cal-month-picker').addEventListener('change', renderActiveStudentCalendarAndTuition);

    $('btn-cal-prev-month').addEventListener('click', function () {
      $('cal-month-picker').value = shiftMonthISO($('cal-month-picker').value, -1);
      renderActiveStudentCalendarAndTuition();
    });

    $('btn-cal-next-month').addEventListener('click', function () {
      $('cal-month-picker').value = shiftMonthISO($('cal-month-picker').value, 1);
      renderActiveStudentCalendarAndTuition();
    });

    $('btn-save-stu-fee').addEventListener('click', function () {
      const stuId = $('cal-student-select').value;
      const stu = store.students.find(function (s) { return s.id === stuId; });
      if (!stu) return;
      stu.feePerSession = Math.max(0, Number($('cal-fee-input').value) || 0);
      Data.saveStore(store);
      renderActiveStudentCalendarAndTuition();
      showToast('Đã cập nhật đơn giá ' + Eval.formatCurrencyVND(stu.feePerSession) + '/buổi cho ' + stu.name);
    });

    $('tutor-calendar-grid').addEventListener('change', function (e) {
      const chk = e.target.closest('[data-cal-check]');
      if (!chk) return;
      const stuId = $('cal-student-select').value;
      if (!stuId) return;
      const dateStr = chk.getAttribute('data-cal-check');
      store.calendarMarks = store.calendarMarks || {};
      const key = stuId + '_' + dateStr;
      const prev = store.calendarMarks[key] || {};

      if (chk.checked) {
        store.calendarMarks[key] = {
          status: 'taught',
          note: prev.status === 'off' ? '' : (prev.note || '')
        };
      } else {
        store.calendarMarks[key] = {
          status: 'none',
          note: ''
        };
      }
      Data.saveStore(store);
      renderActiveStudentCalendarAndTuition();
    });

    $('tutor-calendar-grid').addEventListener('click', function (e) {
      const stuId = $('cal-student-select').value;
      if (!stuId) return;
      const student = store.students.find(function (s) { return s.id === stuId; });
      if (!student) return;

      const cycleBtn = e.target.closest('[data-cal-cycle]');
      if (cycleBtn) {
        const dateStr = cycleBtn.getAttribute('data-cal-cycle');
        const cur = Eval.getDayScheduleStatus(store, stuId, dateStr);
        const order = ['none', 'taught', 'makeup', 'off'];
        const nextStatus = order[(order.indexOf(cur.status) + 1) % order.length];
        store.calendarMarks = store.calendarMarks || {};
        store.calendarMarks[stuId + '_' + dateStr] = {
          status: nextStatus,
          note: nextStatus === 'none' ? '' : (cur.note || '')
        };
        Data.saveStore(store);
        renderActiveStudentCalendarAndTuition();
        return;
      }

      const noteBtn = e.target.closest('[data-cal-note]');
      if (noteBtn) {
        const dateStr = noteBtn.getAttribute('data-cal-note');
        const cur = Eval.getDayScheduleStatus(store, stuId, dateStr);
        const inputNote = window.prompt(
          'Ghi chú cho ngày ' + Eval.formatDateVN(dateStr) + ' (VD: "Học bù buổi Thứ 6" hoặc "Gia sư bận dời sang CN"):',
          cur.note || ''
        );
        if (inputNote === null) return;
        store.calendarMarks = store.calendarMarks || {};
        store.calendarMarks[stuId + '_' + dateStr] = {
          status: cur.status === 'none' && inputNote.trim() ? 'taught' : cur.status,
          note: inputNote.trim()
        };
        Data.saveStore(store);
        renderActiveStudentCalendarAndTuition();
      }
    });

    function saveTuitionPaymentState() {
      const stuId = $('cal-student-select').value;
      const monthKey = $('cal-month-picker').value || currentMonthISO();
      if (!stuId) return;
      store.tuitionPayments = store.tuitionPayments || {};
      store.tuitionPayments[stuId + '_' + monthKey] = {
        paid: $('cal-paid-toggle').checked,
        note: $('cal-paid-note').value.trim(),
        updatedAt: new Date().toISOString()
      };
      Data.saveStore(store);
      renderActiveStudentCalendarAndTuition();
    }

    $('cal-paid-toggle').addEventListener('change', function () {
      saveTuitionPaymentState();
      showToast($('cal-paid-toggle').checked ? 'Đã đánh dấu ĐÃ ĐÓNG học phí!' : 'Đã chuyển về trạng thái Chờ đóng học phí.');
    });

    $('cal-paid-note').addEventListener('change', saveTuitionPaymentState);

    $('btn-preview-tuition-parent').addEventListener('click', function () {
      const stuId = $('cal-student-select').value;
      const monthKey = $('cal-month-picker').value;
      const stu = store.students.find(function (s) { return s.id === stuId; });
      if (stu) openStudentReport(stu, monthKey);
    });

    $('btn-copy-tuition-zalo').addEventListener('click', function () {
      const stuId = $('cal-student-select').value;
      const monthKey = $('cal-month-picker').value || currentMonthISO();
      const stu = store.students.find(function (s) { return s.id === stuId; });
      if (!stu) return;
      const cal = Eval.computeMonthCalendarAndTuition(store, stu, monthKey);
      const taughtDatesList = cal.days
        .filter(function (d) { return d.status === 'taught' || d.status === 'makeup'; })
        .map(function (d) {
          return String(d.day).padStart(2, '0') + '/' + String(cal.matrix.month).padStart(2, '0') + (d.status === 'makeup' ? ' (bù)' : '');
        });
      const bank = (store.meta && store.meta.bankInfo) || {};
      const base = window.location.href.split('?')[0];

      const msg =
        'Kính gửi Phụ huynh em ' + stu.name + ' (Mã HS: ' + stu.code + '),\n' +
        '📅 Tổng kết lịch học ' + Eval.formatMonthLabel(monthKey) + ': ' + cal.billableSessions + ' buổi' +
        (taughtDatesList.length ? ' (các ngày: ' + taughtDatesList.join(', ') + ')' : '') + '.\n' +
        '💳 Học phí cần đóng: ' + Eval.formatCurrencyVND(cal.feePerSession) + ' × ' + cal.billableSessions + ' buổi = ' + Eval.formatCurrencyVND(cal.totalTuition) + '.\n' +
        (bank.accountNo
          ? '🏦 Chuyển khoản: ' + (bank.bankName || bank.bankCode) + ' - STK: ' + bank.accountNo + (bank.accountName ? ' (' + bank.accountName + ')' : '') + ' - Nội dung: ' + cal.transferContent + '\n'
          : '') +
        '👉 Xem bảng lịch chi tiết, mã QR nộp học phí & đánh giá tiến bộ tháng tại: ' + base + '?code=' + encodeURIComponent(stu.code) + '&month=' + encodeURIComponent(monthKey);

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(msg).then(function () {
          showToast('Đã copy thông báo Lịch học & Học phí gửi Zalo Phụ huynh!');
        });
      }
    });

    $('input-upload-qr').addEventListener('change', function (e) {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function (ev) {
        const img = new Image();
        img.onload = function () {
          const maxDim = 520;
          let w = img.width;
          let h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w > h) {
              h = Math.round((h * maxDim) / w);
              w = maxDim;
            } else {
              w = Math.round((w * maxDim) / h);
              h = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.88);

          store.meta.bankInfo = store.meta.bankInfo || {};
          store.meta.bankInfo.customQrDataUrl = dataUrl;
          store.meta.bankInfo.qrMode = 'image';
          $('bank-qr-mode').value = 'image';
          $('btn-remove-custom-qr').classList.remove('hidden');
          Data.saveStore(store);
          renderActiveStudentCalendarAndTuition();
          showToast('Đã tải lên & lưu ảnh mã QR của bạn!');
        };
        img.src = String(ev.target.result || '');
      };
      reader.readAsDataURL(file);
      e.target.value = '';
    });

    $('btn-remove-custom-qr').addEventListener('click', function () {
      if (store.meta && store.meta.bankInfo) {
        store.meta.bankInfo.customQrDataUrl = '';
        store.meta.bankInfo.qrMode = 'auto';
      }
      $('bank-qr-mode').value = 'auto';
      $('btn-remove-custom-qr').classList.add('hidden');
      Data.saveStore(store);
      renderActiveStudentCalendarAndTuition();
      showToast('Đã gỡ ảnh QR tải lên, chuyển sang chế độ VietQR tự động.');
    });

    $('form-bank-qr').addEventListener('submit', function (e) {
      e.preventDefault();
      store.meta = store.meta || {};
      store.meta.bankInfo = store.meta.bankInfo || {};
      const sel = $('bank-code-select');
      const bankCode = sel.value;
      const bankName = sel.options[sel.selectedIndex] ? sel.options[sel.selectedIndex].text : bankCode;

      store.meta.bankInfo.qrMode = $('bank-qr-mode').value;
      store.meta.bankInfo.bankCode = bankCode;
      store.meta.bankInfo.bankName = bankName;
      store.meta.bankInfo.accountNo = $('bank-account-no').value.trim();
      store.meta.bankInfo.accountName = $('bank-account-name').value.trim().toUpperCase();

      Data.saveStore(store);
      renderActiveStudentCalendarAndTuition();
      showToast('Đã lưu Số tài khoản & Mã QR nhận học phí!');
    });

    $('tutor-sessions-list').addEventListener('click', function (e) {
      const editBtn = e.target.closest('[data-edit-session]');
      if (editBtn) {
        const id = editBtn.getAttribute('data-edit-session');
        const s = store.sessions.find(function (x) { return x.id === id; });
        if (!s) return;
        $('session-edit-id').value = s.id;
        $('session-form-heading').textContent = 'Chỉnh sửa buổi dạy ngày ' + Eval.formatDateVN(s.date);
        $('btn-submit-session').textContent = 'Cập nhật buổi dạy';
        $('btn-cancel-session-edit').classList.remove('hidden');
        $('session-student-select').value = s.studentId;
        $('session-date').value = s.date;
        $('session-topic').value = s.topic;
        $('session-attendance').value = s.attendance;
        $('session-homework').value = String(s.homeworkPct);
        ['understanding', 'focus', 'carefulness', 'thinking'].forEach(function (f) {
          $('session-' + f).value = s[f];
          $('val-session-' + f).textContent = Number(s[f]).toFixed(1) + ' / 10';
        });
        state.sessionDraftGaps = (s.gaps || []).slice();
        renderDraftGapTags('session-selected-gaps', state.sessionDraftGaps, 'session');
        $('session-note').value = s.note || '';
        return;
      }

      const delBtn = e.target.closest('[data-del-session]');
      if (delBtn) {
        const id = delBtn.getAttribute('data-del-session');
        store.sessions = store.sessions.filter(function (x) { return x.id !== id; });
        Data.saveStore(store);
        renderSessionHistoryList();
        showToast('Đã xóa buổi dạy.');
      }
    });

    // ==================== SỰ KIỆN TAB ĐIỂM KIỂM TRA ====================
    $('test-student-select').addEventListener('change', function () {
      refreshTestPresets();
      renderTestHistoryList();
    });

    $('test-gap-presets').addEventListener('click', function (e) {
      const chip = e.target.closest('[data-pick-test-gap]');
      if (!chip) return;
      const topic = chip.getAttribute('data-pick-test-gap');
      if (state.testDraftGaps.indexOf(topic) === -1) {
        state.testDraftGaps.push(topic);
        renderDraftGapTags('test-selected-gaps', state.testDraftGaps, 'test');
      }
    });

    $('btn-add-test-gap').addEventListener('click', function () {
      const v = $('test-custom-gap').value.trim();
      if (v && state.testDraftGaps.indexOf(v) === -1) {
        state.testDraftGaps.push(v);
        $('test-custom-gap').value = '';
        renderDraftGapTags('test-selected-gaps', state.testDraftGaps, 'test');
      }
    });

    function resetTestForm() {
      $('test-edit-id').value = '';
      $('test-form-heading').textContent = 'Nhập điểm bài kiểm tra';
      $('btn-submit-test').textContent = 'Lưu điểm kiểm tra';
      $('btn-cancel-test-edit').classList.add('hidden');
      $('test-title').value = '';
      $('test-score').value = '';
      $('test-max').value = '10';
      $('test-comment').value = '';
      state.testDraftGaps = [];
      renderDraftGapTags('test-selected-gaps', state.testDraftGaps, 'test');
    }

    $('btn-cancel-test-edit').addEventListener('click', resetTestForm);

    $('form-add-test').addEventListener('submit', function (e) {
      e.preventDefault();
      const stuId = $('test-student-select').value;
      if (!stuId) return;
      const selOpt = $('test-type').options[$('test-type').selectedIndex];
      const weight = Number(selOpt.getAttribute('data-weight')) || 1;
      const payload = {
        id: $('test-edit-id').value || uid('tst'),
        studentId: stuId,
        date: $('test-date').value,
        type: $('test-type').value,
        weight: weight,
        title: $('test-title').value.trim(),
        score: Number($('test-score').value),
        maxScore: Number($('test-max').value) || 10,
        errorTopics: state.testDraftGaps.slice(),
        comment: $('test-comment').value.trim()
      };

      if ($('test-edit-id').value) {
        const idx = store.tests.findIndex(function (t) { return t.id === payload.id; });
        if (idx !== -1) store.tests[idx] = payload;
        showToast('Đã cập nhật điểm bài kiểm tra!');
      } else {
        store.tests.push(payload);
        showToast('Đã lưu điểm kiểm tra & cập nhật biểu đồ tiến bộ!');
      }

      Data.saveStore(store);
      resetTestForm();
      renderTutorPortal();
      switchTutorTab('tests');
    });

    $('tutor-tests-list').addEventListener('click', function (e) {
      const editBtn = e.target.closest('[data-edit-test]');
      if (editBtn) {
        const id = editBtn.getAttribute('data-edit-test');
        const t = store.tests.find(function (x) { return x.id === id; });
        if (!t) return;
        $('test-edit-id').value = t.id;
        $('test-form-heading').textContent = 'Chỉnh sửa bài kiểm tra';
        $('btn-submit-test').textContent = 'Cập nhật bài kiểm tra';
        $('btn-cancel-test-edit').classList.remove('hidden');
        $('test-student-select').value = t.studentId;
        $('test-date').value = t.date;
        $('test-type').value = t.type;
        $('test-title').value = t.title;
        $('test-score').value = t.score;
        $('test-max').value = t.maxScore || 10;
        $('test-comment').value = t.comment || '';
        state.testDraftGaps = (t.errorTopics || []).slice();
        renderDraftGapTags('test-selected-gaps', state.testDraftGaps, 'test');
        return;
      }

      const delBtn = e.target.closest('[data-del-test]');
      if (delBtn) {
        const id = delBtn.getAttribute('data-del-test');
        store.tests = store.tests.filter(function (x) { return x.id !== id; });
        Data.saveStore(store);
        renderTestHistoryList();
        showToast('Đã xóa bài kiểm tra.');
      }
    });

    // ==================== SỰ KIỆN TAB ĐÁNH GIÁ THÁNG ====================
    $('eval-student-select').addEventListener('change', renderTutorEvaluationsTab);
    $('eval-month-select').addEventListener('change', loadEvaluationMonthIntoEditor);

    $('eval-gaps-manager').addEventListener('change', function (e) {
      const row = e.target.closest('[data-gap-topic]');
      if (!row) return;
      const topic = row.getAttribute('data-gap-topic');
      if (!state.evalDraftGaps[topic]) return;
      state.evalDraftGaps[topic].status = row.querySelector('.eval-gap-status-sel').value;
      state.evalDraftGaps[topic].plan = row.querySelector('.eval-gap-plan-inp').value.trim();
    });

    $('eval-gaps-manager').addEventListener('input', function (e) {
      const row = e.target.closest('[data-gap-topic]');
      if (!row) return;
      const topic = row.getAttribute('data-gap-topic');
      if (state.evalDraftGaps[topic]) {
        state.evalDraftGaps[topic].plan = row.querySelector('.eval-gap-plan-inp').value;
      }
    });

    $('btn-eval-add-custom-gap').addEventListener('click', function () {
      const topic = $('eval-new-gap-topic').value.trim();
      const plan = $('eval-new-gap-plan').value.trim() || 'Ôn lại lý thuyết và luyện tập chuyên sâu đầu buổi tới.';
      if (!topic) return;
      state.evalDraftGaps[topic] = {
        status: 'high',
        plan: plan,
        isCustom: true
      };
      $('eval-new-gap-topic').value = '';
      $('eval-new-gap-plan').value = '';
      renderEvalGapsEditor();
    });

    $('btn-fill-auto-review').addEventListener('click', function () {
      const stuId = $('eval-student-select').value;
      const monthKey = $('eval-month-select').value;
      if (!stuId || !monthKey) return;
      const tl = Eval.evaluateStudentTimeline(store, stuId);
      const rep = tl.byMonth[monthKey];
      if (rep && rep.autoReview) {
        $('eval-highlights').value = rep.autoReview.highlights;
        $('eval-concerns').value = rep.autoReview.concerns;
        $('eval-next-plan').value = rep.autoReview.nextPlan;
        showToast('Đã tạo mới bản gợi ý nhận xét từ dữ liệu buổi dạy & kiểm tra!');
      }
    });

    $('form-save-evaluation').addEventListener('submit', function (e) {
      e.preventDefault();
      const stuId = $('eval-student-select').value;
      const monthKey = $('eval-month-select').value;
      if (!stuId || !monthKey) return;

      const gapStatuses = {};
      const customGaps = [];
      Object.keys(state.evalDraftGaps).forEach(function (topic) {
        const g = state.evalDraftGaps[topic];
        gapStatuses[topic] = { status: g.status, plan: g.plan };
        if (g.isCustom) {
          customGaps.push({ topic: topic, status: g.status, plan: g.plan });
        }
      });

      const key = stuId + '_' + monthKey;
      const prevCustom = (store.monthlyReviews[key] && store.monthlyReviews[key].customGaps) || [];
      prevCustom.forEach(function (pc) {
        if (
          state.evalDraftGaps[pc.topic] &&
          !customGaps.some(function (c) { return c.topic === pc.topic; })
        ) {
          customGaps.push({
            topic: pc.topic,
            status: state.evalDraftGaps[pc.topic].status,
            plan: state.evalDraftGaps[pc.topic].plan
          });
        }
      });

      store.monthlyReviews[key] = {
        approved: $('eval-approved').checked,
        highlights: $('eval-highlights').value.trim(),
        concerns: $('eval-concerns').value.trim(),
        nextPlan: $('eval-next-plan').value.trim(),
        gapStatuses: gapStatuses,
        customGaps: customGaps,
        updatedAt: new Date().toISOString()
      };

      Data.saveStore(store);
      loadEvaluationMonthIntoEditor();
      showToast('Đã lưu đánh giá ' + Eval.formatMonthLabel(monthKey) + ' thành công!');
    });

    $('btn-preview-student-eval').addEventListener('click', function () {
      const stuId = $('eval-student-select').value;
      const monthKey = $('eval-month-select').value;
      const stu = store.students.find(function (s) { return s.id === stuId; });
      if (stu) openStudentReport(stu, monthKey);
    });

    // ==================== SỰ KIỆN TAB ĐỔI MẬT KHẨU & DỮ LIỆU ====================
    $('form-change-password').addEventListener('submit', async function (e) {
      e.preventDefault();
      const cur = $('pwd-current').value;
      const nw = $('pwd-new').value.trim();
      const cf = $('pwd-confirm').value.trim();
      const hint = $('pwd-hint').value.trim();
      const msgBox = $('pwd-change-msg');

      if (nw !== cf) {
        msgBox.className = 'alert alert-danger';
        msgBox.textContent = 'Mật khẩu xác nhận không khớp với mật khẩu mới.';
        msgBox.classList.remove('hidden');
        return;
      }

      const res =
        typeof Data.changeTutorPasswordCloud === 'function'
          ? await Data.changeTutorPasswordCloud(cur, nw, hint, store)
          : Data.updateTutorPassword(cur, nw, hint);
      if (!res.ok) {
        msgBox.className = 'alert alert-danger';
        msgBox.textContent = res.error;
        msgBox.classList.remove('hidden');
        return;
      }

      $('banner-change-default-pwd').classList.add('hidden');
      renderTutorSettingsTab();
      msgBox.className = 'alert alert-success';
      msgBox.textContent = '✅ Đã cập nhật mật khẩu riêng trên đám mây thành công! Từ lần đăng nhập sau, hãy dùng mật khẩu mới này.';
      msgBox.classList.remove('hidden');
      showToast('Đã đổi mật khẩu riêng của Gia sư!');
    });

    if ($('btn-preview-tutor-bio')) {
      $('btn-preview-tutor-bio').addEventListener('click', jumpToTutorBioPage);
    }

    if ($('input-upload-tutor-avatar')) {
      $('input-upload-tutor-avatar').addEventListener('change', function (e) {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = function (ev) {
          const img = new Image();
          img.onload = function () {
            const maxDim = 320;
            let w = img.width;
            let h = img.height;
            if (w > maxDim || h > maxDim) {
              if (w > h) {
                h = Math.round((h * maxDim) / w);
                w = maxDim;
              } else {
                w = Math.round((w * maxDim) / h);
                h = maxDim;
              }
            }
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, w, h);
            ctx.drawImage(img, 0, 0, w, h);
            const dataUrl = canvas.toDataURL('image/jpeg', 0.88);

            store.meta = store.meta || {};
            store.meta.tutorProfile = Object.assign({}, getEffectiveTutorProfile(), { avatarDataUrl: dataUrl });
            publicMetaOverride = null;
            Data.saveStore(store);
            renderTutorProfileTab();
            renderPublicTutorShowcase(false);
            showToast('Đã tải lên ảnh đại diện Gia sư!');
          };
          img.src = String(ev.target.result || '');
        };
        reader.readAsDataURL(file);
        e.target.value = '';
      });
    }

    if ($('btn-remove-tutor-avatar')) {
      $('btn-remove-tutor-avatar').addEventListener('click', function () {
        store.meta = store.meta || {};
        store.meta.tutorProfile = Object.assign({}, getEffectiveTutorProfile(), { avatarDataUrl: '' });
        publicMetaOverride = null;
        Data.saveStore(store);
        renderTutorProfileTab();
        renderPublicTutorShowcase(false);
        showToast('Đã gỡ ảnh đại diện Gia sư.');
      });
    }

    if ($('form-full-tutor-profile')) {
      $('form-full-tutor-profile').addEventListener('submit', function (e) {
        e.preventDefault();
        const prevProf = getEffectiveTutorProfile();
        const parseLines = function (id) {
          const el = $(id);
          return el
            ? el.value
                .split(/\r?\n/)
                .map(function (l) { return l.trim(); })
                .filter(Boolean)
            : [];
        };

        const statsArr = [];
        for (let i = 1; i <= 4; i++) {
          const v = $('prof-stat-' + i + '-val') ? $('prof-stat-' + i + '-val').value.trim() : '';
          const l = $('prof-stat-' + i + '-lbl') ? $('prof-stat-' + i + '-lbl').value.trim() : '';
          if (v || l) statsArr.push({ value: v, label: l });
        }

        const nextProf = {
          showPublicProfile: $('prof-show-public') ? $('prof-show-public').checked : true,
          avatarDataUrl: prevProf.avatarDataUrl || '',
          displayName: $('prof-display-name').value.trim(),
          headline: $('prof-headline').value.trim(),
          education: $('prof-education').value.trim(),
          subjectsText: $('prof-subjects').value.trim(),
          teachingMode: $('prof-teaching-mode').value.trim(),
          locationText: $('prof-location').value.trim(),
          phone: $('prof-phone').value.trim(),
          zalo: $('prof-zalo').value.trim(),
          facebookUrl: $('prof-facebook').value.trim(),
          email: $('prof-email').value.trim(),
          bio: $('prof-bio').value.trim(),
          stats: statsArr,
          achievements: parseLines('prof-achievements'),
          experiences: parseLines('prof-experiences'),
          commitments: parseLines('prof-commitments')
        };

        store.meta = store.meta || {};
        store.meta.tutorProfile = nextProf;
        store.meta.tutorName = nextProf.displayName;
        store.meta.tutorPhone = nextProf.phone;
        if ($('prof-center-title').value.trim()) {
          store.meta.centerTitle = $('prof-center-title').value.trim();
        }
        publicMetaOverride = null;
        Data.saveStore(store);
        syncBrandAndNav();
        renderPublicTutorShowcase(false);
        showToast('✅ Đã lưu Hồ sơ & Uy tín Gia sư! Trang giới thiệu đã được cập nhật.');
      });
    }

    $('form-tutor-profile').addEventListener('submit', function (e) {
      e.preventDefault();
      store.meta = store.meta || {};
      store.meta.centerTitle = $('meta-center-title').value.trim();
      store.meta.tutorName = $('meta-tutor-name').value.trim();
      store.meta.tutorPhone = $('meta-tutor-phone').value.trim();
      store.meta.showDemoCodesOnLanding = $('meta-show-demo').checked;
      store.meta.tutorProfile = Object.assign({}, getEffectiveTutorProfile(), {
        displayName: store.meta.tutorName || getEffectiveTutorProfile().displayName,
        phone: store.meta.tutorPhone || getEffectiveTutorProfile().phone
      });
      publicMetaOverride = null;
      Data.saveStore(store);
      syncBrandAndNav();
      renderParentLanding();
      showToast('Đã cập nhật thông tin hiển thị Lớp gia sư!');
    });

    $('btn-export-parent-html').addEventListener('click', buildStandaloneParentFileSafe);
    $('btn-export-readonly-html').addEventListener('click', buildStandaloneParentFileSafe);

    $('btn-export-json').addEventListener('click', function () {
      const jsonStr = JSON.stringify(store, null, 2);
      downloadTextFile('Sao-Luu-Gia-Su-' + todayISO() + '.json', jsonStr, 'application/json;charset=utf-8');
      showToast('Đã tải xuống file sao lưu dữ liệu (.json)!');
    });

    $('input-import-json').addEventListener('change', function (e) {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function (ev) {
        try {
          const parsed = JSON.parse(String(ev.target.result || ''));
          if (!parsed || !Array.isArray(parsed.students)) {
            showToast('File không đúng định dạng dữ liệu của hệ thống!');
            return;
          }
          store = parsed;
          Data.saveStore(store);
          syncBrandAndNav();
          renderTutorPortal();
          showToast('Đã khôi phục dữ liệu thành công (' + store.students.length + ' học sinh)!');
        } catch (err) {
          showToast('Không thể đọc file JSON. Vui lòng kiểm tra lại.');
        }
      };
      reader.readAsText(file, 'utf-8');
      e.target.value = '';
    });

    $('btn-clear-all-data').addEventListener('click', function () {
      if (window.confirm('Xóa toàn bộ 3 học sinh mẫu để bắt đầu nhập danh sách học sinh thật của bạn?')) {
        store.students = [];
        store.sessions = [];
        store.tests = [];
        store.monthlyReviews = {};
        store.calendarMarks = {};
        store.tuitionPayments = {};
        store.meta.showDemoCodesOnLanding = false;
        Data.saveStore(store);
        renderTutorPortal();
        switchTutorTab('students');
        showToast('Đã làm sạch dữ liệu mẫu. Hãy thêm mã học sinh của bạn!');
      }
    });

    $('btn-reset-sample').addEventListener('click', function () {
      if (window.confirm('Khôi phục lại 3 học sinh mẫu (Toán 9, Lý 11, Hóa 10)? Dữ liệu hiện tại sẽ bị ghi đè.')) {
        store = Data.resetToSampleData();
        syncBrandAndNav();
        renderTutorPortal();
        showToast('Đã khôi phục bộ dữ liệu mẫu 3 học sinh!');
      }
    });
  }

  function bootstrap() {
    if (!IS_READONLY_PARENT && typeof Data === 'object') {
      Data.onAfterSave = function () {
        scheduleAutoCloudSync();
      };
    }

    try {
      const params = new URLSearchParams(window.location.search);
      const urlLop = params.get('lop') || params.get('giasu') || '';
      if (urlLop && typeof Data.normalizeTutorSlug === 'function') {
        state.classroomSlug = Data.normalizeTutorSlug(urlLop);
      }
    } catch (e) {}

    syncBrandAndNav();
    renderParentLanding();
    bindEvents();
    updateCloudSyncUi();

    try {
      const params = new URLSearchParams(window.location.search);
      const urlCode = params.get('code') || params.get('ma');
      if (urlCode) {
        $('input-student-code').value = urlCode;
        lookupAndOpenStudentByCode(urlCode, params.get('month'));
      }
    } catch (e) {}

    // Tải hồ sơ công khai của phòng học ?lop=<slug>
    if (!IS_READONLY_PARENT && state.classroomSlug && typeof Data.fetchPublicClassroom === 'function') {
      Data.fetchPublicClassroom(state.classroomSlug).then(function (cls) {
        if (cls && cls.ok && cls.public_meta) {
          publicMetaOverride = cls.public_meta;
          syncBrandAndNav();
          renderParentLanding();
        }
      });
    } else if (!IS_READONLY_PARENT && state.classroomSlug === 'ngoc132' && typeof Data.fetchCloudJsonFile === 'function') {
      Data.fetchCloudJsonFile('cloud-data/public_meta.json').then(function (metaObj) {
        if (metaObj && metaObj.centerTitle) {
          publicMetaOverride = metaObj;
          syncBrandAndNav();
          renderParentLanding();
        }
      });
    }

    // Tự động đồng bộ dữ liệu mới nhất cho tài khoản Gia sư đang đăng nhập
    if (!IS_READONLY_PARENT && state.tutorUnlocked && state.activeTutorSlug && typeof Data.refreshActiveTutorFromCloud === 'function') {
      Data.refreshActiveTutorFromCloud(store).then(function (newer) {
        if (newer) {
          store = newer;
          publicMetaOverride = null;
          syncBrandAndNav();
          if (state.mode === 'tutor') {
            renderTutorPortal();
          } else {
            renderParentLanding();
          }
          showToast('☁️ Đã cập nhật dữ liệu mới nhất từ đám mây!');
        }
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }

  global.EduTrackApp = {
    __factory: initApp
  };
})(window);
