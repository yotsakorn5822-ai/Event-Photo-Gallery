/**
 * ============================================================================
 * LIVE EVENT PHOTO GALLERY — ADMIN & STAFF DASHBOARD CONTROLLER
 * รองรับ: RBAC (Admin/Staff), Multi-Event Switch, Drive Albums CRUD,
 *         Live Settings, Printable QR Code PNG Generator, Logs & Account Management
 * ============================================================================
 */

(function () {
  const CFG = window.APP_CONFIG;
  const API = window.AppAPI;

  const SECTION_TITLES = {
    dashboard: 'ภาพรวม & สถิติ',
    events: 'จัดการงานอีเวนต์ (Multi-Event)',
    albums: 'หมวดหมู่ภาพจาก Google Drive',
    liveqr: 'ตั้งค่าจอ Live & ป้าย QR Code',
    logs: 'ประวัติการใช้งานระบบ (Logs)',
    accounts: 'จัดการบัญชีผู้ดูแลระบบ (Admin / Staff)'
  };

  const state = {
    token: localStorage.getItem(CFG.STORAGE_KEYS.ADMIN_TOKEN) || '',
    session: null,
    config: {},
    events: [],
    albums: [],
    accounts: [],
    stats: {},
    topPhotos: [],
    activeEventId: '',
    selectedEventId: '',
    currentSection: 'dashboard',
    logsLoaded: false
  };

  const el = {
    loginScreen: document.getElementById('loginScreen'),
    loginForm: document.getElementById('loginForm'),
    loginUsername: document.getElementById('loginUsername'),
    loginPassword: document.getElementById('loginPassword'),
    loginError: document.getElementById('loginError'),
    loginSubmitBtn: document.getElementById('loginSubmitBtn'),

    adminApp: document.getElementById('adminApp'),
    adminSidebar: document.getElementById('adminSidebar'),
    sidebarOverlay: document.getElementById('sidebarOverlay'),
    openSidebarBtn: document.getElementById('openSidebarBtn'),
    closeSidebarBtn: document.getElementById('closeSidebarBtn'),
    profileAvatar: document.getElementById('profileAvatar'),
    profileName: document.getElementById('profileName'),
    profileRoleBadge: document.getElementById('profileRoleBadge'),
    quickOpenGallery: document.getElementById('quickOpenGallery'),
    quickOpenLive: document.getElementById('quickOpenLive'),
    btnClearCacheSidebar: document.getElementById('btnClearCacheSidebar'),
    btnLogout: document.getElementById('btnLogout'),

    pageHeading: document.getElementById('pageHeading'),
    activeEventBannerText: document.getElementById('activeEventBannerText'),
    globalEventSelect: document.getElementById('globalEventSelect'),
    btnRefreshAll: document.getElementById('btnRefreshAll'),

    // Dashboard
    statUniqueVisitors: document.getElementById('statUniqueVisitors'),
    statRegisteredUsers: document.getElementById('statRegisteredUsers'),
    statTotalHearts: document.getElementById('statTotalHearts'),
    statTotalStars: document.getElementById('statTotalStars'),
    statTotalDownloads: document.getElementById('statTotalDownloads'),
    dashEventStatusBadge: document.getElementById('dashEventStatusBadge'),
    dashGalleryUrl: document.getElementById('dashGalleryUrl'),
    dashLiveUrl: document.getElementById('dashLiveUrl'),
    topPhotosGrid: document.getElementById('topPhotosGrid'),

    // Events
    btnAddEvent: document.getElementById('btnAddEvent'),
    eventsTableBody: document.getElementById('eventsTableBody'),

    // Albums
    btnAddAlbum: document.getElementById('btnAddAlbum'),
    btnClearCacheAlbums: document.getElementById('btnClearCacheAlbums'),
    albumsTableBody: document.getElementById('albumsTableBody'),

    // Config & QR
    configForm: document.getElementById('configForm'),
    cfgSiteTitle: document.getElementById('cfgSiteTitle'),
    cfgBaseUrl: document.getElementById('cfgBaseUrl'),
    btnAutoFillBaseUrl: document.getElementById('btnAutoFillBaseUrl'),
    cfgSlideInterval: document.getElementById('cfgSlideInterval'),
    cfgHeartPoll: document.getElementById('cfgHeartPoll'),
    cfgDriveCache: document.getElementById('cfgDriveCache'),
    cfgFloatingHearts: document.getElementById('cfgFloatingHearts'),
    btnSaveConfig: document.getElementById('btnSaveConfig'),
    qrPreviewBrand: document.getElementById('qrPreviewBrand'),
    qrPreviewEventName: document.getElementById('qrPreviewEventName'),
    qrPreviewSubtitle: document.getElementById('qrPreviewSubtitle'),
    qrPreviewUrl: document.getElementById('qrPreviewUrl'),
    adminQrBox: document.getElementById('adminQrBox'),
    btnDownloadQrPng: document.getElementById('btnDownloadQrPng'),
    btnCopyQrLink: document.getElementById('btnCopyQrLink'),

    // Logs
    btnLoadLogs: document.getElementById('btnLoadLogs'),
    logEventFilter: document.getElementById('logEventFilter'),
    logActionFilter: document.getElementById('logActionFilter'),
    logLimitFilter: document.getElementById('logLimitFilter'),
    logsTableBody: document.getElementById('logsTableBody'),

    // Accounts
    btnAddAccount: document.getElementById('btnAddAccount'),
    accountsTableBody: document.getElementById('accountsTableBody'),

    // Event Modal
    eventModal: document.getElementById('eventModal'),
    eventModalTitle: document.getElementById('eventModalTitle'),
    eventForm: document.getElementById('eventForm'),
    evFormId: document.getElementById('evFormId'),
    evFormName: document.getElementById('evFormName'),
    evFormDate: document.getElementById('evFormDate'),
    evFormSubtitle: document.getElementById('evFormSubtitle'),
    evFormStatus: document.getElementById('evFormStatus'),
    evFormSubmitBtn: document.getElementById('evFormSubmitBtn'),

    // Album Modal
    albumModal: document.getElementById('albumModal'),
    albumModalTitle: document.getElementById('albumModalTitle'),
    albumForm: document.getElementById('albumForm'),
    albFormId: document.getElementById('albFormId'),
    albFormEventId: document.getElementById('albFormEventId'),
    albFormName: document.getElementById('albFormName'),
    albFormFolderId: document.getElementById('albFormFolderId'),
    albFormOrder: document.getElementById('albFormOrder'),
    albFormVisible: document.getElementById('albFormVisible'),
    albFormSubmitBtn: document.getElementById('albFormSubmitBtn'),

    // Account Modal
    accountModal: document.getElementById('accountModal'),
    accountModalTitle: document.getElementById('accountModalTitle'),
    accountForm: document.getElementById('accountForm'),
    accFormIsEdit: document.getElementById('accFormIsEdit'),
    accFormUsername: document.getElementById('accFormUsername'),
    accFormDisplayName: document.getElementById('accFormDisplayName'),
    accFormPassword: document.getElementById('accFormPassword'),
    accFormPasswordLabel: document.getElementById('accFormPasswordLabel'),
    accFormPasswordHint: document.getElementById('accFormPasswordHint'),
    accFormRole: document.getElementById('accFormRole'),
    accFormActive: document.getElementById('accFormActive'),
    accFormSubmitBtn: document.getElementById('accFormSubmitBtn')
  };

  /* ==========================================================================
   * 1. INITIALIZATION & AUTHENTICATION
   * ========================================================================== */

  async function init() {
    bindEvents();

    if (!CFG.isConfigured()) {
      showLoginError('ยังไม่ได้วาง Web App URL ในไฟล์ js/config.js');
      return;
    }

    if (state.token) {
      try {
        const res = await API.post('adminVerify', { token: state.token });
        state.session = res.session;
        enterAdminApp();
        return;
      } catch (e) {
        clearAuthStorage();
      }
    }

    showLoginScreen();
  }

  function bindEvents() {
    el.loginForm.addEventListener('submit', handleLogin);
    el.btnLogout.addEventListener('click', handleLogout);

    // Sidebar mobile drawer
    el.openSidebarBtn.addEventListener('click', function () {
      el.adminSidebar.classList.add('open');
      el.sidebarOverlay.classList.remove('hidden');
    });
    el.closeSidebarBtn.addEventListener('click', closeMobileSidebar);
    el.sidebarOverlay.addEventListener('click', closeMobileSidebar);

    // Navigation tabs
    document.querySelectorAll('.admin-nav-item').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const sec = btn.getAttribute('data-section');
        switchSection(sec);
        closeMobileSidebar();
      });
    });

    // Global Event selector & Refresh
    el.globalEventSelect.addEventListener('change', function () {
      state.selectedEventId = el.globalEventSelect.value;
      loadDashboardData(state.selectedEventId);
    });
    el.btnRefreshAll.addEventListener('click', function () {
      loadDashboardData(state.selectedEventId);
      if (state.currentSection === 'logs') loadLogs();
    });

    // Copy buttons
    document.querySelectorAll('[data-copy-target]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const input = document.getElementById(btn.getAttribute('data-copy-target'));
        if (input && input.value) copyToClipboard(input.value);
      });
    });

    // Clear Drive cache
    el.btnClearCacheSidebar.addEventListener('click', handleClearCache);
    el.btnClearCacheAlbums.addEventListener('click', handleClearCache);

    // Modals close
    document.querySelectorAll('[data-close-modal]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        closeModal(btn.getAttribute('data-close-modal'));
      });
    });
    ['eventModal', 'albumModal', 'accountModal'].forEach(function (mId) {
      const m = document.getElementById(mId);
      m.addEventListener('click', function (e) {
        if (e.target === m) closeModal(mId);
      });
    });

    // Events CRUD
    el.btnAddEvent.addEventListener('click', function () { openEventModal(null); });
    el.eventForm.addEventListener('submit', handleSaveEvent);

    // Albums CRUD
    el.btnAddAlbum.addEventListener('click', function () { openAlbumModal(null); });
    el.albumForm.addEventListener('submit', handleSaveAlbum);

    // Config & QR
    el.configForm.addEventListener('submit', handleSaveConfig);
    el.btnAutoFillBaseUrl.addEventListener('click', function () {
      el.cfgBaseUrl.value = API.getPublicBaseUrl('');
      API.showToast('เติม URL ปัจจุบันให้แล้ว อย่าลืมกดบันทึกการตั้งค่า', 'info');
    });
    el.btnDownloadQrPng.addEventListener('click', handleDownloadPrintableQrPng);
    el.btnCopyQrLink.addEventListener('click', function () {
      const url = API.buildGalleryUrl(state.selectedEventId, state.config.base_url);
      copyToClipboard(url);
    });

    // Logs
    el.btnLoadLogs.addEventListener('click', loadLogs);
    el.logEventFilter.addEventListener('change', loadLogs);
    el.logActionFilter.addEventListener('change', loadLogs);
    el.logLimitFilter.addEventListener('change', loadLogs);

    document.querySelectorAll('[data-clear-target]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        handleClearLogs(btn.getAttribute('data-clear-target'));
      });
    });

    // Accounts
    el.btnAddAccount.addEventListener('click', function () { openAccountModal(null); });
    el.accountForm.addEventListener('submit', handleSaveAccount);
  }

  async function handleLogin(e) {
    e.preventDefault();
    el.loginError.classList.add('hidden');
    const username = el.loginUsername.value.trim();
    const password = el.loginPassword.value;

    if (!username || !password) {
      showLoginError('กรุณากรอกชื่อผู้ใช้และรหัสผ่าน');
      return;
    }

    el.loginSubmitBtn.disabled = true;
    el.loginSubmitBtn.textContent = 'กำลังตรวจสอบ...';

    try {
      const res = await API.post('adminLogin', { username: username, password: password });
      state.token = res.token;
      state.session = res.session;
      localStorage.setItem(CFG.STORAGE_KEYS.ADMIN_TOKEN, state.token);
      localStorage.setItem(CFG.STORAGE_KEYS.ADMIN_SESSION, JSON.stringify(state.session));
      el.loginPassword.value = '';
      enterAdminApp();
      API.showToast('ยินดีต้อนรับ ' + state.session.displayName, 'success');
    } catch (err) {
      showLoginError(err.message || 'เข้าสู่ระบบไม่สำเร็จ');
    } finally {
      el.loginSubmitBtn.disabled = false;
      el.loginSubmitBtn.textContent = 'เข้าสู่ระบบหลังบ้าน';
    }
  }

  async function handleLogout() {
    if (state.token) {
      API.post('adminLogout', { token: state.token }).catch(function () {});
    }
    clearAuthStorage();
    showLoginScreen();
    API.showToast('ออกจากระบบเรียบร้อยแล้ว', 'info');
  }

  function clearAuthStorage() {
    state.token = '';
    state.session = null;
    localStorage.removeItem(CFG.STORAGE_KEYS.ADMIN_TOKEN);
    localStorage.removeItem(CFG.STORAGE_KEYS.ADMIN_SESSION);
  }

  function showLoginScreen() {
    el.loginScreen.classList.remove('hidden');
    el.adminApp.classList.add('hidden');
  }

  function showLoginError(msg) {
    el.loginError.textContent = msg;
    el.loginError.classList.remove('hidden');
  }

  function enterAdminApp() {
    el.loginScreen.classList.add('hidden');
    el.adminApp.classList.remove('hidden');

    const isAdmin = state.session && state.session.role === 'admin';
    el.profileName.textContent = state.session.displayName || state.session.username;
    el.profileAvatar.textContent = (state.session.displayName || 'A').charAt(0).toUpperCase();
    el.profileRoleBadge.textContent = isAdmin ? 'ADMIN (สิทธิ์สูงสุด)' : 'STAFF';

    // แสดง/ซ่อนส่วนเฉพาะ Admin
    document.querySelectorAll('.admin-only').forEach(function (node) {
      node.classList.toggle('hidden', !isAdmin);
    });

    switchSection('dashboard');
    loadDashboardData('');
  }

  /* ==========================================================================
   * 2. DATA LOADING & SECTION ROUTING
   * ========================================================================== */

  async function loadDashboardData(eventId) {
    el.btnRefreshAll.disabled = true;
    try {
      const data = await adminPost('adminGetDashboard', { eventId: eventId || '' });

      state.session = data.session || state.session;
      state.config = data.config || {};
      state.events = data.events || [];
      state.albums = data.albums || [];
      state.accounts = data.accounts || [];
      state.stats = data.stats || {};
      state.topPhotos = data.topPhotos || [];
      state.activeEventId = data.activeEventId || '';
      state.selectedEventId = data.selectedEventId || state.activeEventId;

      renderEventSelectors();
      renderTopbarSummary();
      renderDashboardSection();
      renderEventsTable();
      renderAlbumsTable();
      renderConfigAndQr();
      renderAccountsTable();
    } catch (err) {
      API.showToast(err.message || 'โหลดข้อมูลหลังบ้านไม่สำเร็จ', 'error');
    } finally {
      el.btnRefreshAll.disabled = false;
    }
  }

  function switchSection(sectionKey) {
    if (sectionKey === 'accounts' && (!state.session || state.session.role !== 'admin')) {
      return;
    }
    state.currentSection = sectionKey;
    el.pageHeading.textContent = SECTION_TITLES[sectionKey] || 'Admin Dashboard';

    document.querySelectorAll('.admin-nav-item').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-section') === sectionKey);
    });

    document.querySelectorAll('.admin-section').forEach(function (sec) {
      sec.classList.toggle('hidden', sec.id !== 'sec-' + sectionKey);
    });

    if (sectionKey === 'logs' && !state.logsLoaded) {
      loadLogs();
    }
  }

  function closeMobileSidebar() {
    el.adminSidebar.classList.remove('open');
    el.sidebarOverlay.classList.add('hidden');
  }

  /* ==========================================================================
   * 3. RENDERERS
   * ========================================================================== */

  function renderEventSelectors() {
    const optionsHtml = state.events
      .map(function (ev) {
        const activeTag = ev.isActive ? ' ★ (งานหลัก)' : '';
        return (
          '<option value="' + API.escapeHtml(ev.eventId) + '">' +
          API.escapeHtml(ev.eventName + activeTag) +
          '</option>'
        );
      })
      .join('');

    el.globalEventSelect.innerHTML = optionsHtml;
    if (state.selectedEventId) {
      el.globalEventSelect.value = state.selectedEventId;
    }

    el.albFormEventId.innerHTML = optionsHtml;

    const prevLogEv = el.logEventFilter.value;
    el.logEventFilter.innerHTML =
      '<option value="ALL">ทุกงานอีเวนต์</option>' + optionsHtml;
    if (prevLogEv) {
      el.logEventFilter.value = prevLogEv;
    } else if (state.selectedEventId) {
      el.logEventFilter.value = state.selectedEventId;
    }
  }

  function renderTopbarSummary() {
    const activeEv = state.events.find(function (e) { return e.isActive; });
    el.activeEventBannerText.textContent = activeEv
      ? 'งานหลักหน้างานตอนนี้: ' + activeEv.eventName + ' (' + activeEv.eventId + ')'
      : 'ยังไม่ได้กำหนดงานหลัก';

    const selId = state.selectedEventId;
    el.quickOpenGallery.href = API.buildGalleryUrl(selId, state.config.base_url);
    el.quickOpenLive.href = API.buildLiveUrl(selId, state.config.base_url);
  }

  function renderDashboardSection() {
    const s = state.stats || {};
    el.statUniqueVisitors.textContent = Number(s.eventUniqueVisitors || 0).toLocaleString('th-TH');
    el.statRegisteredUsers.textContent = Number(s.totalRegisteredUsers || 0).toLocaleString('th-TH');
    el.statTotalHearts.textContent = Number(s.totalHearts || 0).toLocaleString('th-TH');
    el.statTotalStars.textContent = Number(s.totalStars || 0).toLocaleString('th-TH');
    el.statTotalDownloads.textContent = Number(s.totalDownloads || 0).toLocaleString('th-TH');

    const selectedEv = getSelectedEvent();
    if (selectedEv) {
      el.dashEventStatusBadge.textContent = selectedEv.isActive
        ? 'ACTIVE (งานหลัก)'
        : selectedEv.status;
      el.dashEventStatusBadge.className = 'badge ' + getStatusBadgeClass(selectedEv.status, selectedEv.isActive);
      el.dashGalleryUrl.value = API.buildGalleryUrl(selectedEv.eventId, state.config.base_url);
      el.dashLiveUrl.value = API.buildLiveUrl(selectedEv.eventId, state.config.base_url);
    }

    // Top 10 Photos
    if (!state.topPhotos || state.topPhotos.length === 0) {
      el.topPhotosGrid.innerHTML =
        '<div class="empty-state" style="grid-column: 1 / -1;">' +
          '<div class="empty-state-icon">❤️</div>' +
          '<p>ยังไม่มีข้อมูลการกดหัวใจในงานนี้</p>' +
        '</div>';
      return;
    }

    el.topPhotosGrid.innerHTML = state.topPhotos
      .map(function (p, i) {
        return (
          '<div class="top-photo-card">' +
            '<div class="top-photo-thumb-wrap">' +
              '<img class="top-photo-thumb" src="' + API.escapeHtml(p.thumbUrl) + '" alt="" loading="lazy" referrerpolicy="no-referrer" />' +
              '<span class="top-rank-badge">#' + (i + 1) + '</span>' +
              '<span class="top-heart-pill">❤️ ' + p.heartCount + '</span>' +
            '</div>' +
            '<div class="top-photo-name" title="' + API.escapeHtml(p.fileName) + '">' + API.escapeHtml(p.fileName) + '</div>' +
          '</div>'
        );
      })
      .join('');
  }

  function renderEventsTable() {
    const isAdmin = state.session && state.session.role === 'admin';
    if (state.events.length === 0) {
      el.eventsTableBody.innerHTML = '<tr><td colspan="5">ยังไม่มีงานอีเวนต์</td></tr>';
      return;
    }

    el.eventsTableBody.innerHTML = state.events
      .map(function (ev) {
        const badgeCls = getStatusBadgeClass(ev.status, ev.isActive);
        const statusText = ev.isActive ? '★ งานหลักปัจจุบัน' : ev.status;

        return (
          '<tr>' +
            '<td><span class="code-chip">' + API.escapeHtml(ev.eventId) + '</span></td>' +
            '<td><strong>' + API.escapeHtml(ev.eventName) + '</strong></td>' +
            '<td>' + API.escapeHtml(ev.eventDate || '-') + '</td>' +
            '<td><span class="badge ' + badgeCls + '">' + API.escapeHtml(statusText) + '</span></td>' +
            '<td>' +
              '<div class="table-actions">' +
                (!ev.isActive
                  ? '<button class="btn btn-sm btn-primary" data-ev-active="' + API.escapeHtml(ev.eventId) + '" type="button">ตั้งเป็นงานหลัก</button>'
                  : '') +
                '<button class="btn btn-sm btn-outline" data-ev-edit="' + API.escapeHtml(ev.eventId) + '" type="button">แก้ไข</button>' +
                '<button class="btn btn-sm btn-ghost" data-ev-copy="' + API.escapeHtml(ev.eventId) + '" type="button">คัดลอกลิงก์</button>' +
                (isAdmin && !ev.isActive
                  ? '<button class="btn btn-sm btn-danger" data-ev-del="' + API.escapeHtml(ev.eventId) + '" type="button">ลบ</button>'
                  : '') +
              '</div>' +
            '</td>' +
          '</tr>'
        );
      })
      .join('');

    el.eventsTableBody.querySelectorAll('[data-ev-active]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        handleSetActiveEvent(btn.getAttribute('data-ev-active'));
      });
    });
    el.eventsTableBody.querySelectorAll('[data-ev-edit]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-ev-edit');
        const found = state.events.find(function (e) { return e.eventId === id; });
        if (found) openEventModal(found);
      });
    });
    el.eventsTableBody.querySelectorAll('[data-ev-copy]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const url = API.buildGalleryUrl(btn.getAttribute('data-ev-copy'), state.config.base_url);
        copyToClipboard(url);
      });
    });
    el.eventsTableBody.querySelectorAll('[data-ev-del]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        handleDeleteEvent(btn.getAttribute('data-ev-del'));
      });
    });
  }

  function renderAlbumsTable() {
    const filtered = state.albums.filter(function (a) {
      return a.eventId === state.selectedEventId;
    });

    if (filtered.length === 0) {
      el.albumsTableBody.innerHTML =
        '<tr><td colspan="5" style="text-align:center; padding:28px; color:var(--text-muted);">' +
        'ยังไม่มีหมวดหมู่ภาพในงานนี้ — กดปุ่ม <strong>"+ เพิ่มหมวดหมู่ภาพ"</strong> เพื่อเชื่อมโฟลเดอร์ Google Drive' +
        '</td></tr>';
      return;
    }

    el.albumsTableBody.innerHTML = filtered
      .map(function (alb) {
        const driveLink = 'https://drive.google.com/drive/folders/' + encodeURIComponent(alb.driveFolderId);
        return (
          '<tr>' +
            '<td>' + alb.sortOrder + '</td>' +
            '<td><strong>' + API.escapeHtml(alb.albumName) + '</strong></td>' +
            '<td><a class="code-chip" href="' + driveLink + '" target="_blank" rel="noopener noreferrer">' + API.escapeHtml(alb.driveFolderId) + ' ↗</a></td>' +
            '<td>' +
              (alb.isVisible
                ? '<span class="badge badge-success">แสดงอยู่</span>'
                : '<span class="badge badge-neutral">ซ่อนไว้</span>') +
            '</td>' +
            '<td>' +
              '<div class="table-actions">' +
                '<button class="btn btn-sm btn-outline" data-alb-edit="' + API.escapeHtml(alb.albumId) + '" type="button">แก้ไข</button>' +
                '<button class="btn btn-sm btn-danger" data-alb-del="' + API.escapeHtml(alb.albumId) + '" type="button">ลบ</button>' +
              '</div>' +
            '</td>' +
          '</tr>'
        );
      })
      .join('');

    el.albumsTableBody.querySelectorAll('[data-alb-edit]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-alb-edit');
        const found = state.albums.find(function (a) { return a.albumId === id; });
        if (found) openAlbumModal(found);
      });
    });
    el.albumsTableBody.querySelectorAll('[data-alb-del]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        handleDeleteAlbum(btn.getAttribute('data-alb-del'));
      });
    });
  }

  function renderConfigAndQr() {
    const c = state.config || {};
    el.cfgSiteTitle.value = c.site_title || CFG.DEFAULT_SITE_TITLE;
    el.cfgBaseUrl.value = c.base_url || '';
    el.cfgSlideInterval.value = Math.round(Number(c.slide_interval_ms || 6000) / 1000);
    el.cfgHeartPoll.value = Math.round(Number(c.heart_poll_ms || 4000) / 1000);
    el.cfgDriveCache.value = Number(c.drive_cache_sec || 45);
    el.cfgFloatingHearts.value =
      String(c.enable_floating_hearts || 'TRUE').toUpperCase() === 'FALSE' ? 'FALSE' : 'TRUE';

    // QR Preview
    const ev = getSelectedEvent();
    const siteTitle = c.site_title || CFG.DEFAULT_SITE_TITLE;
    const targetUrl = API.buildGalleryUrl(state.selectedEventId, c.base_url);

    el.qrPreviewBrand.textContent = siteTitle;
    el.qrPreviewEventName.textContent = ev ? ev.eventName : 'Live Event Photo Gallery';
    el.qrPreviewSubtitle.textContent =
      (ev && ev.liveSubtitle) || 'สแกน QR Code เพื่อดูภาพ ดาวน์โหลด และกดหัวใจส่งขึ้นจอสดได้เลย!';
    el.qrPreviewUrl.textContent = targetUrl;

    el.adminQrBox.innerHTML = '';
    if (typeof window.QRCode === 'function') {
      new window.QRCode(el.adminQrBox, {
        text: targetUrl,
        width: 240,
        height: 240,
        colorDark: '#750000',
        colorLight: '#ffffff',
        correctLevel: window.QRCode.CorrectLevel.H
      });
    }
  }

  function renderAccountsTable() {
    if (!state.session || state.session.role !== 'admin') return;

    if (state.accounts.length === 0) {
      el.accountsTableBody.innerHTML = '<tr><td colspan="5">ไม่พบบัญชีผู้ใช้</td></tr>';
      return;
    }

    el.accountsTableBody.innerHTML = state.accounts
      .map(function (acc) {
        const isSelf = acc.username === state.session.username;
        return (
          '<tr>' +
            '<td><span class="code-chip">' + API.escapeHtml(acc.username) + '</span>' + (isSelf ? ' <small>(คุณ)</small>' : '') + '</td>' +
            '<td>' + API.escapeHtml(acc.displayName) + '</td>' +
            '<td>' +
              (acc.role === 'admin'
                ? '<span class="badge badge-maroon">Admin</span>'
                : '<span class="badge badge-neutral">Staff</span>') +
            '</td>' +
            '<td>' +
              (acc.isActive
                ? '<span class="badge badge-success">ใช้งานได้</span>'
                : '<span class="badge badge-danger">ระงับ</span>') +
            '</td>' +
            '<td>' +
              '<div class="table-actions">' +
                '<button class="btn btn-sm btn-outline" data-acc-edit="' + API.escapeHtml(acc.username) + '" type="button">แก้ไข</button>' +
                (!isSelf
                  ? '<button class="btn btn-sm btn-danger" data-acc-del="' + API.escapeHtml(acc.username) + '" type="button">ลบ</button>'
                  : '') +
              '</div>' +
            '</td>' +
          '</tr>'
        );
      })
      .join('');

    el.accountsTableBody.querySelectorAll('[data-acc-edit]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const u = btn.getAttribute('data-acc-edit');
        const found = state.accounts.find(function (a) { return a.username === u; });
        if (found) openAccountModal(found);
      });
    });
    el.accountsTableBody.querySelectorAll('[data-acc-del]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        handleDeleteAccount(btn.getAttribute('data-acc-del'));
      });
    });
  }

  /* ==========================================================================
   * 4. CRUD HANDLERS (EVENTS, ALBUMS, CONFIG, LOGS, ACCOUNTS)
   * ========================================================================== */

  function openEventModal(ev) {
    if (ev) {
      el.eventModalTitle.textContent = 'แก้ไขงานอีเวนต์';
      el.evFormId.value = ev.eventId;
      el.evFormName.value = ev.eventName;
      el.evFormDate.value = ev.eventDate || '';
      el.evFormSubtitle.value = ev.liveSubtitle || '';
      el.evFormStatus.value = ev.status || 'ACTIVE';
    } else {
      el.eventModalTitle.textContent = 'สร้างงานอีเวนต์ใหม่';
      el.evFormId.value = '';
      el.evFormName.value = '';
      el.evFormDate.value = new Date().toISOString().slice(0, 10);
      el.evFormSubtitle.value = 'สแกน QR Code เพื่อดูภาพ ดาวน์โหลด และกดหัวใจส่งขึ้นจอสดได้เลย!';
      el.evFormStatus.value = 'ACTIVE';
    }
    el.eventModal.classList.remove('hidden');
  }

  async function handleSaveEvent(e) {
    e.preventDefault();
    el.evFormSubmitBtn.disabled = true;
    try {
      const res = await adminPost('adminSaveEvent', {
        event: {
          eventId: el.evFormId.value,
          eventName: el.evFormName.value.trim(),
          eventDate: el.evFormDate.value,
          liveSubtitle: el.evFormSubtitle.value.trim(),
          status: el.evFormStatus.value
        }
      });
      closeModal('eventModal');
      API.showToast('บันทึกข้อมูลงานอีเวนต์เรียบร้อยแล้ว', 'success');
      await loadDashboardData(res.eventId || state.selectedEventId);
    } catch (err) {
      API.showToast(err.message, 'error');
    } finally {
      el.evFormSubmitBtn.disabled = false;
    }
  }

  async function handleSetActiveEvent(eventId) {
    if (!confirm('ต้องการสลับงานนี้เป็น "งานหลักปัจจุบัน" หรือไม่?\nหน้าจอ Live และลิงก์หลักจะเปลี่ยนไปแสดงภาพของงานนี้ทันที')) {
      return;
    }
    try {
      await adminPost('adminSetActiveEvent', { eventId: eventId });
      API.showToast('สลับงานหลักปัจจุบันเรียบร้อยแล้ว! จอ Live จะอัปเดตอัตโนมัติ', 'success', 4000);
      await loadDashboardData(eventId);
    } catch (err) {
      API.showToast(err.message, 'error');
    }
  }

  async function handleDeleteEvent(eventId) {
    if (!confirm('ยืนยันการลบงาน "' + eventId + '" และหมวดหมู่ภาพที่ผูกไว้ทั้งหมด?')) return;
    try {
      await adminPost('adminDeleteEvent', { eventId: eventId });
      API.showToast('ลบงานอีเวนต์เรียบร้อยแล้ว', 'success');
      await loadDashboardData('');
    } catch (err) {
      API.showToast(err.message, 'error');
    }
  }

  function openAlbumModal(alb) {
    if (alb) {
      el.albumModalTitle.textContent = 'แก้ไขหมวดหมู่ภาพ';
      el.albFormId.value = alb.albumId;
      el.albFormEventId.value = alb.eventId;
      el.albFormName.value = alb.albumName;
      el.albFormFolderId.value = alb.driveFolderId;
      el.albFormOrder.value = alb.sortOrder || 1;
      el.albFormVisible.value = String(Boolean(alb.isVisible));
    } else {
      const countInEvent = state.albums.filter(function (a) {
        return a.eventId === state.selectedEventId;
      }).length;
      el.albumModalTitle.textContent = 'เพิ่มหมวดหมู่ภาพ (Google Drive)';
      el.albFormId.value = '';
      el.albFormEventId.value = state.selectedEventId || state.activeEventId;
      el.albFormName.value = '';
      el.albFormFolderId.value = '';
      el.albFormOrder.value = countInEvent + 1;
      el.albFormVisible.value = 'true';
    }
    el.albumModal.classList.remove('hidden');
  }

  async function handleSaveAlbum(e) {
    e.preventDefault();
    el.albFormSubmitBtn.disabled = true;
    el.albFormSubmitBtn.textContent = 'กำลังตรวจโฟลเดอร์ Drive...';
    try {
      await adminPost('adminSaveAlbum', {
        album: {
          albumId: el.albFormId.value,
          eventId: el.albFormEventId.value,
          albumName: el.albFormName.value.trim(),
          driveFolderId: el.albFormFolderId.value.trim(),
          sortOrder: Number(el.albFormOrder.value || 1),
          isVisible: el.albFormVisible.value === 'true'
        }
      });
      closeModal('albumModal');
      API.showToast('บันทึกหมวดหมู่และเชื่อมโฟลเดอร์ Drive เรียบร้อยแล้ว!', 'success');
      await loadDashboardData(state.selectedEventId);
    } catch (err) {
      API.showToast(err.message, 'error', 5000);
    } finally {
      el.albFormSubmitBtn.disabled = false;
      el.albFormSubmitBtn.textContent = 'บันทึกหมวดหมู่';
    }
  }

  async function handleDeleteAlbum(albumId) {
    if (!confirm('ยืนยันการลบหมวดหมู่ภาพนี้ออกจากงาน? (ไฟล์ใน Google Drive ไม่ถูกลบ)')) return;
    try {
      await adminPost('adminDeleteAlbum', { albumId: albumId });
      API.showToast('ลบหมวดหมู่เรียบร้อยแล้ว', 'success');
      await loadDashboardData(state.selectedEventId);
    } catch (err) {
      API.showToast(err.message, 'error');
    }
  }

  async function handleSaveConfig(e) {
    e.preventDefault();
    el.btnSaveConfig.disabled = true;
    try {
      const slideMs = Math.max(3, Number(el.cfgSlideInterval.value || 6)) * 1000;
      const pollMs = Math.max(3, Number(el.cfgHeartPoll.value || 4)) * 1000;
      const cacheSec = Math.min(300, Math.max(15, Number(el.cfgDriveCache.value || 45)));

      const res = await adminPost('adminSaveConfig', {
        config: {
          site_title: el.cfgSiteTitle.value.trim() || CFG.DEFAULT_SITE_TITLE,
          base_url: el.cfgBaseUrl.value.trim().replace(/\/+$/, ''),
          slide_interval_ms: String(slideMs),
          heart_poll_ms: String(pollMs),
          drive_cache_sec: String(cacheSec),
          enable_floating_hearts: el.cfgFloatingHearts.value
        }
      });
      state.config = res.config || state.config;
      renderTopbarSummary();
      renderDashboardSection();
      renderConfigAndQr();
      API.showToast('บันทึกการตั้งค่าเรียบร้อยแล้ว', 'success');
    } catch (err) {
      API.showToast(err.message, 'error');
    } finally {
      el.btnSaveConfig.disabled = false;
    }
  }

  async function handleClearCache() {
    try {
      await adminPost('adminClearCache', {});
      API.showToast('ล้างแคชรายชื่อภาพ Drive เรียบร้อย หน้าเว็บจะดึงภาพใหม่ทันที', 'success');
    } catch (err) {
      API.showToast(err.message, 'error');
    }
  }

  async function loadLogs() {
    el.btnLoadLogs.disabled = true;
    el.logsTableBody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:24px;">กำลังโหลดประวัติการใช้งาน...</td></tr>';
    try {
      const res = await adminPost('adminGetLogs', {
        eventId: el.logEventFilter.value || 'ALL',
        actionFilter: el.logActionFilter.value || 'ALL',
        limit: Number(el.logLimitFilter.value || 200)
      });
      state.logsLoaded = true;
      renderLogsTable(res.logs || []);
    } catch (err) {
      el.logsTableBody.innerHTML = '<tr><td colspan="5" style="color:var(--danger);">' + API.escapeHtml(err.message) + '</td></tr>';
    } finally {
      el.btnLoadLogs.disabled = false;
    }
  }

  function renderLogsTable(logs) {
    if (logs.length === 0) {
      el.logsTableBody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:24px; color:var(--text-muted);">ไม่พบประวัติการใช้งานตามเงื่อนไขที่เลือก</td></tr>';
      return;
    }

    el.logsTableBody.innerHTML = logs
      .map(function (row) {
        return (
          '<tr>' +
            '<td style="white-space:nowrap;">' + API.escapeHtml(API.formatThaiDateTime(row.timestamp)) + '</td>' +
            '<td><span class="code-chip">' + API.escapeHtml(row.eventId || '-') + '</span></td>' +
            '<td>' +
              '<strong>' + API.escapeHtml(row.userKey) + '</strong> ' +
              '<span class="badge badge-neutral">' + API.escapeHtml(row.userType) + '</span>' +
            '</td>' +
            '<td><span class="badge ' + getLogActionBadgeClass(row.action) + '">' + API.escapeHtml(row.action) + '</span></td>' +
            '<td>' + API.escapeHtml(row.detail || '-') + '</td>' +
          '</tr>'
        );
      })
      .join('');
  }

  async function handleClearLogs(target) {
    const evFilter = el.logEventFilter.value || 'ALL';
    const scopeLabel = evFilter === 'ALL' ? 'ทุกงานทั้งหมด' : 'งาน ' + evFilter;
    const msg = 'ยืนยันการล้างข้อมูล (' + target + ') สำหรับ ' + scopeLabel + ' ?\nการกระทำนี้ไม่สามารถกู้คืนได้';
    if (!confirm(msg)) return;

    try {
      await adminPost('adminClearLogs', { target: target, eventId: evFilter });
      API.showToast('ล้างข้อมูลเรียบร้อยแล้ว', 'success');
      await loadDashboardData(state.selectedEventId);
      await loadLogs();
    } catch (err) {
      API.showToast(err.message, 'error');
    }
  }

  function openAccountModal(acc) {
    if (acc) {
      el.accountModalTitle.textContent = 'แก้ไขบัญชีผู้ใช้หลังบ้าน';
      el.accFormIsEdit.value = '1';
      el.accFormUsername.value = acc.username;
      el.accFormUsername.readOnly = true;
      el.accFormDisplayName.value = acc.displayName;
      el.accFormPassword.value = '';
      el.accFormPassword.required = false;
      el.accFormPasswordLabel.textContent = 'รหัสผ่านใหม่ (ไม่บังคับ)';
      el.accFormPasswordHint.classList.remove('hidden');
      el.accFormRole.value = acc.role || 'staff';
      el.accFormActive.value = String(Boolean(acc.isActive));
    } else {
      el.accountModalTitle.textContent = 'เพิ่มบัญชีผู้ใช้หลังบ้าน';
      el.accFormIsEdit.value = '0';
      el.accFormUsername.value = '';
      el.accFormUsername.readOnly = false;
      el.accFormDisplayName.value = '';
      el.accFormPassword.value = '';
      el.accFormPassword.required = true;
      el.accFormPasswordLabel.textContent = 'รหัสผ่าน *';
      el.accFormPasswordHint.classList.add('hidden');
      el.accFormRole.value = 'staff';
      el.accFormActive.value = 'true';
    }
    el.accountModal.classList.remove('hidden');
  }

  async function handleSaveAccount(e) {
    e.preventDefault();
    el.accFormSubmitBtn.disabled = true;
    try {
      await adminPost('adminSaveAccount', {
        account: {
          username: el.accFormUsername.value.trim(),
          displayName: el.accFormDisplayName.value.trim(),
          password: el.accFormPassword.value,
          role: el.accFormRole.value,
          isActive: el.accFormActive.value === 'true',
          isEdit: el.accFormIsEdit.value === '1'
        }
      });
      closeModal('accountModal');
      API.showToast('บันทึกบัญชีผู้ดูแลระบบเรียบร้อยแล้ว', 'success');
      await loadDashboardData(state.selectedEventId);
    } catch (err) {
      API.showToast(err.message, 'error');
    } finally {
      el.accFormSubmitBtn.disabled = false;
    }
  }

  async function handleDeleteAccount(username) {
    if (!confirm('ยืนยันการลบบัญชี "' + username + '" ออกจากระบบ?')) return;
    try {
      await adminPost('adminDeleteAccount', { username: username });
      API.showToast('ลบบัญชีเรียบร้อยแล้ว', 'success');
      await loadDashboardData(state.selectedEventId);
    } catch (err) {
      API.showToast(err.message, 'error');
    }
  }

  /* ==========================================================================
   * 5. PRINTABLE QR CODE PNG GENERATOR (การ์ดตั้งโต๊ะโทนแดงเลือดหมู-ขาว)
   * ========================================================================== */

  function handleDownloadPrintableQrPng() {
    const qrSource = el.adminQrBox.querySelector('canvas') || el.adminQrBox.querySelector('img');
    if (!qrSource) {
      API.showToast('ไม่พบภาพ QR Code กรุณารีเฟรชหน้าแล้วลองใหม่', 'warning');
      return;
    }

    const ev = getSelectedEvent();
    const siteTitle = state.config.site_title || CFG.DEFAULT_SITE_TITLE;
    const eventName = ev ? ev.eventName : 'Live Event Photo Gallery';
    const subtitle = (ev && ev.liveSubtitle) || 'สแกน QR Code เพื่อรับภาพถ่าย ดาวน์โหลด และกดหัวใจส่งขึ้นจอสด!';

    // สร้าง Canvas ขนาด 900x1200 px คมชัดสำหรับพิมพ์ตั้งโต๊ะ A5/A4
    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 1200;
    const ctx = canvas.getContext('2d');

    // พื้นหลังสีขาว + กรอบแดงเลือดหมู
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 900, 1200);
    ctx.strokeStyle = '#970000';
    ctx.lineWidth = 24;
    ctx.strokeRect(12, 12, 876, 1176);

    // แถบหัวโปสเตอร์สีแดงเลือดหมู
    const grad = ctx.createLinearGradient(0, 0, 900, 260);
    grad.addColorStop(0, '#520000');
    grad.addColorStop(1, '#970000');
    ctx.fillStyle = grad;
    ctx.fillRect(24, 24, 852, 236);

    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '600 24px Prompt, sans-serif';
    ctx.fillText(siteTitle.toUpperCase(), 450, 96);

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 42px Prompt, sans-serif';
    drawWrappedText(ctx, eventName, 450, 162, 760, 50, 2);

    // ป้าย "SCAN FOR PHOTOS"
    ctx.fillStyle = '#fdf2f2';
    ctx.fillRect(250, 300, 400, 54);
    ctx.fillStyle = '#970000';
    ctx.font = '700 26px Prompt, sans-serif';
    ctx.fillText('สแกนรับภาพถ่ายหน้างาน', 450, 337);

    // กรอบและภาพ QR Code ตรงกลาง
    ctx.strokeStyle = '#970000';
    ctx.lineWidth = 6;
    ctx.strokeRect(200, 386, 500, 500);
    ctx.drawImage(qrSource, 224, 410, 452, 452);

    // ข้อความเชิญชวนด้านล่าง
    ctx.fillStyle = '#520000';
    ctx.font = '500 28px Prompt, sans-serif';
    drawWrappedText(ctx, subtitle, 450, 956, 740, 42, 3);

    ctx.fillStyle = '#8a7878';
    ctx.font = '400 20px Prompt, sans-serif';
    ctx.fillText('❤️ กดหัวใจส่งภาพลอยขึ้นจอ   •   ⭐ ติดดาวเก็บภาพโปรด   •   ⬇️ โหลดไฟล์คมชัด', 450, 1126);

    // สั่งดาวน์โหลดเป็นไฟล์ PNG
    const link = document.createElement('a');
    link.download = 'QR-' + (ev ? ev.eventId : 'event') + '.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
    API.showToast('ดาวน์โหลดป้าย QR Code (PNG) เรียบร้อยแล้ว!', 'success');
  }

  function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
    const words = String(text || '').split(' ');
    const lines = [];
    let current = '';

    words.forEach(function (w) {
      const test = current ? current + ' ' + w : w;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = w;
      } else {
        current = test;
      }
    });
    if (current) lines.push(current);

    lines.slice(0, maxLines).forEach(function (line, i) {
      ctx.fillText(line, x, y + i * lineHeight);
    });
  }

  /* ==========================================================================
   * 6. HELPERS
   * ========================================================================== */

  async function adminPost(action, payload) {
    try {
      return await API.post(action, Object.assign({ token: state.token }, payload || {}));
    } catch (err) {
      const msg = String(err.message || '');
      if (msg.indexOf('เซสชันหมดอายุ') !== -1 || msg.indexOf('เข้าสู่ระบบหลังบ้านก่อน') !== -1) {
        clearAuthStorage();
        showLoginScreen();
        showLoginError('เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง');
      }
      throw err;
    }
  }

  function getSelectedEvent() {
    return state.events.find(function (e) { return e.eventId === state.selectedEventId; }) || state.events[0] || null;
  }

  function closeModal(modalId) {
    const m = document.getElementById(modalId);
    if (m) m.classList.add('hidden');
  }

  function getStatusBadgeClass(status, isActive) {
    if (isActive) return 'badge-maroon';
    if (status === 'ACTIVE') return 'badge-success';
    if (status === 'ARCHIVE') return 'badge-warning';
    return 'badge-danger';
  }

  function getLogActionBadgeClass(action) {
    if (action === 'HEART') return 'badge-maroon';
    if (action === 'STAR') return 'badge-warning';
    if (action === 'DOWNLOAD') return 'badge-success';
    if (action === 'LOGIN') return 'badge-success';
    if (action === 'CLEAR_DATA') return 'badge-danger';
    return 'badge-neutral';
  }

  function copyToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        API.showToast('คัดลอกลิงก์เรียบร้อยแล้ว', 'success', 2000);
      });
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      API.showToast('คัดลอกลิงก์เรียบร้อยแล้ว', 'success', 2000);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
