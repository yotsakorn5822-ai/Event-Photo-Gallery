/**
 * ============================================================================
 * LIVE EVENT PHOTO GALLERY — CLIENT GALLERY CONTROLLER
 * ============================================================================
 */

(function () {
  const CFG = window.APP_CONFIG;
  const API = window.AppAPI;

  const state = {
    config: {},
    event: null,
    albums: [],
    photos: [],
    filteredPhotos: [],
    activeTab: 'gallery', // 'gallery' | 'stars' | 'downloads' | 'searches'
    selectedAlbum: 'ALL',
    searchQuery: '',
    sortBy: 'latest',
    user: API.getActiveUser(),
    userHistory: { stars: [], downloads: [], searches: [] },
    lightboxIndex: -1,
    busyHearts: new Set(),
    busyStars: new Set(),
    lastLoggedSearch: ''
  };

  // อ้างอิง DOM Elements
  const el = {
    eventTitle: document.getElementById('eventTitle'),
    eventMeta: document.getElementById('eventMeta'),
    footerSiteTitle: document.getElementById('footerSiteTitle'),
    refreshBtn: document.getElementById('refreshBtn'),
    userStatusBtn: document.getElementById('userStatusBtn'),
    userStatusLabel: document.getElementById('userStatusLabel'),
    guestBanner: document.getElementById('guestBanner'),
    guestBannerLoginBtn: document.getElementById('guestBannerLoginBtn'),
    statusScreen: document.getElementById('statusScreen'),
    statusIcon: document.getElementById('statusIcon'),
    statusHeading: document.getElementById('statusHeading'),
    statusMessage: document.getElementById('statusMessage'),
    statusRetryBtn: document.getElementById('statusRetryBtn'),
    galleryControls: document.getElementById('galleryControls'),
    albumChipsWrap: document.getElementById('albumChipsWrap'),
    albumChips: document.getElementById('albumChips'),
    searchForm: document.getElementById('searchForm'),
    searchInput: document.getElementById('searchInput'),
    clearSearchBtn: document.getElementById('clearSearchBtn'),
    sortSelect: document.getElementById('sortSelect'),
    resultsSummary: document.getElementById('resultsSummary'),
    resultsCountText: document.getElementById('resultsCountText'),
    resetFilterBtn: document.getElementById('resetFilterBtn'),
    photoGridSection: document.getElementById('photoGridSection'),
    photoGrid: document.getElementById('photoGrid'),
    downloadsSection: document.getElementById('downloadsSection'),
    downloadsSubtitle: document.getElementById('downloadsSubtitle'),
    downloadsList: document.getElementById('downloadsList'),
    searchesSection: document.getElementById('searchesSection'),
    searchesList: document.getElementById('searchesList'),
    tabCountGallery: document.getElementById('tabCountGallery'),
    tabCountStars: document.getElementById('tabCountStars'),
    tabCountDownloads: document.getElementById('tabCountDownloads'),
    tabCountSearches: document.getElementById('tabCountSearches'),

    // Check-in Modal
    checkInModal: document.getElementById('checkInModal'),
    checkInEventLabel: document.getElementById('checkInEventLabel'),
    closeCheckInBtn: document.getElementById('closeCheckInBtn'),
    checkInForm: document.getElementById('checkInForm'),
    currentPhoneNotice: document.getElementById('currentPhoneNotice'),
    currentPhoneDisplay: document.getElementById('currentPhoneDisplay'),
    switchToGuestBtn: document.getElementById('switchToGuestBtn'),
    phoneInput: document.getElementById('phoneInput'),
    phoneError: document.getElementById('phoneError'),
    privacyNoticeText: document.getElementById('privacyNoticeText'),
    submitPhoneBtn: document.getElementById('submitPhoneBtn'),
    continueGuestBtn: document.getElementById('continueGuestBtn'),

    // Lightbox
    lightbox: document.getElementById('lightbox'),
    lbCounter: document.getElementById('lbCounter'),
    lbAlbumBadge: document.getElementById('lbAlbumBadge'),
    lbFileName: document.getElementById('lbFileName'),
    lbCloseBtn: document.getElementById('lbCloseBtn'),
    lbStage: document.getElementById('lbStage'),
    lbPrevBtn: document.getElementById('lbPrevBtn'),
    lbNextBtn: document.getElementById('lbNextBtn'),
    lbImage: document.getElementById('lbImage'),
    lbSpinner: document.getElementById('lbSpinner'),
    lbHeartBtn: document.getElementById('lbHeartBtn'),
    lbHeartIcon: document.getElementById('lbHeartIcon'),
    lbHeartCount: document.getElementById('lbHeartCount'),
    lbStarBtn: document.getElementById('lbStarBtn'),
    lbStarIcon: document.getElementById('lbStarIcon'),
    lbStarText: document.getElementById('lbStarText'),
    lbDownloadBtn: document.getElementById('lbDownloadBtn')
  };

  /* ==========================================================================
   * 1. INITIALIZATION
   * ========================================================================== */

  function init() {
    el.privacyNoticeText.textContent = CFG.PRIVACY_NOTICE;
    bindEvents();
    updateUserHeader();
    loadGalleryData(false);
  }

  function bindEvents() {
    // Tabs
    document.querySelectorAll('.main-tab').forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchTab(btn.getAttribute('data-tab'));
      });
    });

    // Refresh
    el.refreshBtn.addEventListener('click', function () {
      loadGalleryData(true);
    });

    // User Check-in Modal triggers
    el.userStatusBtn.addEventListener('click', function () {
      openCheckInModal(true);
    });
    el.guestBannerLoginBtn.addEventListener('click', function () {
      openCheckInModal(true);
    });
    el.closeCheckInBtn.addEventListener('click', closeCheckInModal);
    el.checkInModal.addEventListener('click', function (e) {
      if (e.target === el.checkInModal && !el.closeCheckInBtn.classList.contains('hidden')) {
        closeCheckInModal();
      }
    });

    el.checkInForm.addEventListener('submit', handlePhoneSubmit);
    el.continueGuestBtn.addEventListener('click', handleContinueAsGuest);
    el.switchToGuestBtn.addEventListener('click', handleSwitchToGuest);

    el.phoneInput.addEventListener('input', function () {
      el.phoneInput.value = API.normalizePhone(el.phoneInput.value).slice(0, 10);
      el.phoneError.classList.add('hidden');
    });

    // Search & Sort
    let searchDebounce = null;
    el.searchInput.addEventListener('input', function () {
      state.searchQuery = el.searchInput.value.trim();
      el.clearSearchBtn.classList.toggle('hidden', !state.searchQuery);
      renderCurrentTab();

      clearTimeout(searchDebounce);
      if (state.searchQuery.length >= 2) {
        searchDebounce = setTimeout(function () {
          recordSearch(state.searchQuery);
        }, 1200);
      }
    });

    el.searchForm.addEventListener('submit', function (e) {
      e.preventDefault();
      state.searchQuery = el.searchInput.value.trim();
      renderCurrentTab();
      if (state.searchQuery) {
        recordSearch(state.searchQuery);
      }
    });

    el.clearSearchBtn.addEventListener('click', function () {
      el.searchInput.value = '';
      state.searchQuery = '';
      el.clearSearchBtn.classList.add('hidden');
      renderCurrentTab();
    });

    el.sortSelect.addEventListener('change', function () {
      state.sortBy = el.sortSelect.value;
      renderCurrentTab();
    });

    el.resetFilterBtn.addEventListener('click', function () {
      state.selectedAlbum = 'ALL';
      state.searchQuery = '';
      state.sortBy = 'latest';
      el.searchInput.value = '';
      el.sortSelect.value = 'latest';
      el.clearSearchBtn.classList.add('hidden');
      renderAlbumChips();
      renderCurrentTab();
    });

    el.statusRetryBtn.addEventListener('click', function () {
      loadGalleryData(true);
    });

    // Lightbox events
    el.lbCloseBtn.addEventListener('click', closeLightbox);
    el.lbPrevBtn.addEventListener('click', function () { navigateLightbox(-1); });
    el.lbNextBtn.addEventListener('click', function () { navigateLightbox(1); });

    el.lbHeartBtn.addEventListener('click', function () {
      const photo = state.filteredPhotos[state.lightboxIndex];
      if (photo) handleToggleHeart(photo);
    });

    el.lbStarBtn.addEventListener('click', function () {
      const photo = state.filteredPhotos[state.lightboxIndex];
      if (photo) handleToggleStar(photo);
    });

    el.lbDownloadBtn.addEventListener('click', function () {
      const photo = state.filteredPhotos[state.lightboxIndex];
      if (photo) handleDownloadPhoto(photo);
    });

    // Keyboard controls for Lightbox
    document.addEventListener('keydown', function (e) {
      if (el.lightbox.classList.contains('hidden')) return;
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowLeft') navigateLightbox(-1);
      if (e.key === 'ArrowRight') navigateLightbox(1);
    });

    // Touch swipe for Lightbox
    let touchStartX = 0;
    el.lbStage.addEventListener('touchstart', function (e) {
      touchStartX = e.changedTouches[0].clientX;
    }, { passive: true });

    el.lbStage.addEventListener('touchend', function (e) {
      const diff = e.changedTouches[0].clientX - touchStartX;
      if (Math.abs(diff) > 50) {
        navigateLightbox(diff > 0 ? -1 : 1);
      }
    }, { passive: true });
  }

  /* ==========================================================================
   * 2. DATA LOADING
   * ========================================================================== */

  async function loadGalleryData(forceRefresh) {
    if (!CFG.isConfigured()) {
      showStatusScreen(
        '⚙️',
        'ยังไม่ได้เชื่อมต่อหลังบ้าน',
        'กรุณานำลิงก์ Web App URL จาก Google Apps Script มาวางในไฟล์ js/config.js ก่อนใช้งาน',
        false
      );
      return;
    }

    hideStatusScreen();
    renderSkeletonGrid();
    el.refreshBtn.disabled = true;

    try {
      state.user = API.getActiveUser();
      const urlEventId = API.getUrlEventId();

      const data = await API.get('getPublicBootstrap', {
        eventId: urlEventId,
        userKey: state.user.userKey,
        phone: state.user.phone,
        forceRefresh: forceRefresh ? '1' : ''
      });

      state.config = data.config || {};
      const siteTitle = state.config.site_title || CFG.DEFAULT_SITE_TITLE;
      el.footerSiteTitle.textContent = siteTitle;

      if (data.notFound || !data.event) {
        document.title = siteTitle;
        showStatusScreen(
          '🔍',
          'ไม่พบข้อมูลงานอีเวนต์',
          'ลิงก์งานอีเวนต์นี้อาจไม่ถูกต้อง หรือยังไม่มีงานที่เปิดใช้งานในระบบ',
          true
        );
        return;
      }

      state.event = data.event;
      document.title = state.event.eventName + ' — ' + siteTitle;
      el.eventTitle.textContent = state.event.eventName;
      el.eventMeta.textContent =
        (state.event.eventDate ? '📅 ' + state.event.eventDate + ' • ' : '') +
        (state.event.status === 'ARCHIVE' ? 'โหมดดูย้อนหลัง' : 'แกลเลอรีภาพถ่ายหน้างาน');
      el.checkInEventLabel.textContent = state.event.eventName;

      if (data.closed) {
        showStatusScreen(
          '🔒',
          'งานนี้ปิดการเข้าชมแล้ว',
          'ขออภัย แกลเลอรีของงาน "' + state.event.eventName + '" ถูกปิดการเข้าถึงโดยผู้ดูแลระบบ',
          false
        );
        return;
      }

      state.albums = data.albums || [];
      state.photos = data.photos || [];

      if (state.user.mode === 'PHONE') {
        state.userHistory = data.userHistory || { stars: [], downloads: [], searches: [] };
        silentPhoneSessionCheckIn();
      } else {
        hydrateGuestLocalState();
        promptFirstVisitCheckIn();
      }

      renderAlbumChips();
      updateUserHeader();
      updateTabCounts();
      renderCurrentTab();

      if (forceRefresh) {
        API.showToast('อัปเดตภาพล่าสุดเรียบร้อยแล้ว', 'success', 2200);
      }
    } catch (err) {
      showStatusScreen(
        '⚠️',
        'ไม่สามารถโหลดข้อมูลได้',
        err.message || 'กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ตแล้วลองใหม่',
        true
      );
    } finally {
      el.refreshBtn.disabled = false;
    }
  }

  function hydrateGuestLocalState() {
    const evId = state.event.eventId;
    const guestStars = API.getGuestStars(evId);
    const starMap = {};
    guestStars.forEach(function (s) { starMap[s.fileId] = true; });

    state.photos.forEach(function (p) {
      p.isStarred = Boolean(starMap[p.fileId]);
    });

    state.userHistory = {
      stars: guestStars,
      downloads: API.getGuestDownloads(evId),
      searches: API.getGuestSearches(evId)
    };
  }

  function silentPhoneSessionCheckIn() {
    const key = 'evgal_sess_phone_' + state.event.eventId + '_' + state.user.phone;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
    API.post('checkIn', {
      eventId: state.event.eventId,
      phone: state.user.phone,
      userAgent: navigator.userAgent
    }).catch(function () {});
  }

  function promptFirstVisitCheckIn() {
    const key = 'evgal_sess_guest_' + state.event.eventId;
    if (!sessionStorage.getItem(key)) {
      openCheckInModal(false);
    }
  }

  /* ==========================================================================
   * 3. CHECK-IN & GUEST MODE
   * ========================================================================== */

  function openCheckInModal(allowClose) {
    el.phoneError.classList.add('hidden');
    el.closeCheckInBtn.classList.toggle('hidden', !allowClose);

    if (state.user.mode === 'PHONE') {
      el.currentPhoneNotice.classList.remove('hidden');
      el.currentPhoneDisplay.textContent = formatPhoneDisplay(state.user.phone);
      el.phoneInput.value = state.user.phone;
      el.submitPhoneBtn.textContent = 'เปลี่ยน / ยืนยันเบอร์โทรนี้';
      el.continueGuestBtn.classList.add('hidden');
    } else {
      el.currentPhoneNotice.classList.add('hidden');
      el.phoneInput.value = '';
      el.submitPhoneBtn.textContent = 'เข้าสู่แกลเลอรีด้วยเบอร์โทร';
      el.continueGuestBtn.classList.remove('hidden');
    }

    el.checkInModal.classList.remove('hidden');
    setTimeout(function () { el.phoneInput.focus(); }, 100);
  }

  function closeCheckInModal() {
    el.checkInModal.classList.add('hidden');
  }

  async function handlePhoneSubmit(e) {
    e.preventDefault();
    const phone = API.normalizePhone(el.phoneInput.value);

    if (!API.isValidThaiPhone(phone)) {
      el.phoneError.textContent = 'กรุณากรอกเบอร์โทรศัพท์ 9–10 หลัก (ขึ้นต้นด้วย 0)';
      el.phoneError.classList.remove('hidden');
      el.phoneInput.focus();
      return;
    }

    el.submitPhoneBtn.disabled = true;
    el.submitPhoneBtn.textContent = 'กำลังเข้าสู่ระบบ...';

    try {
      const evId = state.event ? state.event.eventId : '';
      const guestStarsToSync = state.user.mode === 'GUEST' ? API.getGuestStars(evId) : [];

      const res = await API.post('checkIn', {
        eventId: evId,
        phone: phone,
        guestId: API.getOrCreateGuestId(),
        userAgent: navigator.userAgent,
        syncStars: guestStarsToSync
      });

      API.setSavedPhone(phone);
      if (guestStarsToSync.length > 0 && evId) {
        API.clearGuestStars(evId);
      }

      state.user = API.getActiveUser();
      state.userHistory = res.userHistory || { stars: [], downloads: [], searches: [] };

      // อัปเดตสถานะหัวใจและดาวจากข้อมูลของเบอร์โทรนี้
      const heartedSet = new Set(res.heartedFileIds || []);
      const starredSet = new Set(state.userHistory.stars.map(function (s) { return s.fileId; }));
      state.photos.forEach(function (p) {
        p.isHearted = heartedSet.has(p.fileId);
        p.isStarred = starredSet.has(p.fileId);
      });

      if (evId) {
        sessionStorage.setItem('evgal_sess_phone_' + evId + '_' + phone, '1');
      }

      closeCheckInModal();
      updateUserHeader();
      updateTabCounts();
      renderCurrentTab();

      if (guestStarsToSync.length > 0) {
        API.showToast(
          'เข้าสู่ระบบแล้ว และโอนภาพติดดาว ' + guestStarsToSync.length + ' รูปขึ้นระบบเรียบร้อย!',
          'success',
          4200
        );
      } else {
        API.showToast('ยินดีต้อนรับ! ระบบจดจำเบอร์ ' + formatPhoneDisplay(phone) + ' ไว้ให้แล้ว', 'success');
      }
    } catch (err) {
      el.phoneError.textContent = err.message || 'ไม่สามารถบันทึกข้อมูลได้ กรุณาลองใหม่';
      el.phoneError.classList.remove('hidden');
    } finally {
      el.submitPhoneBtn.disabled = false;
      el.submitPhoneBtn.textContent = 'เข้าสู่แกลเลอรีด้วยเบอร์โทร';
    }
  }

  function handleContinueAsGuest() {
    const evId = state.event ? state.event.eventId : '';
    if (evId) {
      sessionStorage.setItem('evgal_sess_guest_' + evId, '1');
      API.post('checkIn', {
        eventId: evId,
        phone: '',
        guestId: API.getOrCreateGuestId(),
        userAgent: navigator.userAgent
      }).catch(function () {});
    }
    closeCheckInModal();
    updateUserHeader();
    API.showToast('เข้าชมในโหมด Guest แล้ว — กดหัวใจและดาวน์โหลดได้เลย', 'info');
  }

  function handleSwitchToGuest() {
    API.clearSavedPhone();
    state.user = API.getActiveUser();
    if (state.event) {
      sessionStorage.setItem('evgal_sess_guest_' + state.event.eventId, '1');
      hydrateGuestLocalState();
    }
    closeCheckInModal();
    updateUserHeader();
    updateTabCounts();
    renderCurrentTab();
    API.showToast('สลับเป็นโหมด Guest เรียบร้อยแล้ว', 'info');
  }

  function updateUserHeader() {
    if (state.user.mode === 'PHONE') {
      el.userStatusLabel.textContent = formatPhoneDisplay(state.user.phone);
      el.guestBanner.classList.add('hidden');
    } else {
      el.userStatusLabel.textContent = 'Guest • กรอกเบอร์';
      if (state.event && state.event.status !== 'CLOSED') {
        el.guestBanner.classList.remove('hidden');
      }
    }
  }

  /* ==========================================================================
   * 4. INTERACTIONS: HEART, STAR, DOWNLOAD, SEARCH
   * ========================================================================== */

  async function handleToggleHeart(photo, triggerBtn) {
    if (!state.event || state.busyHearts.has(photo.fileId)) return;
    state.busyHearts.add(photo.fileId);

    // Optimistic UI update
    const prevHearted = photo.isHearted;
    const prevCount = photo.heartCount;
    photo.isHearted = !prevHearted;
    photo.heartCount = Math.max(0, prevCount + (photo.isHearted ? 1 : -1));

    syncPhotoCardUI(photo, true);
    if (state.lightboxIndex >= 0 && state.filteredPhotos[state.lightboxIndex] === photo) {
      updateLightboxActions(photo);
    }
    if (triggerBtn) {
      triggerBtn.classList.remove('pop');
      void triggerBtn.offsetWidth;
      triggerBtn.classList.add('pop');
    }

    try {
      const res = await API.post('toggleHeart', {
        eventId: state.event.eventId,
        fileId: photo.fileId,
        fileName: photo.fileName,
        albumId: photo.albumId,
        userKey: state.user.userKey,
        userType: state.user.userType,
        userAgent: navigator.userAgent
      });

      photo.isHearted = Boolean(res.hearted);
      photo.heartCount = Number(res.heartCount || 0);
      syncPhotoCardUI(photo, false);
      if (state.lightboxIndex >= 0 && state.filteredPhotos[state.lightboxIndex] === photo) {
        updateLightboxActions(photo);
      }

      if (photo.isHearted) {
        API.showToast('ส่งหัวใจให้ภาพนี้แล้ว! ❤️', 'info', 2000);
      }
    } catch (err) {
      // Revert on failure
      photo.isHearted = prevHearted;
      photo.heartCount = prevCount;
      syncPhotoCardUI(photo, false);
      if (state.lightboxIndex >= 0 && state.filteredPhotos[state.lightboxIndex] === photo) {
        updateLightboxActions(photo);
      }
      API.showToast(err.message || 'ส่งหัวใจไม่สำเร็จ กรุณาลองใหม่', 'error');
    } finally {
      state.busyHearts.delete(photo.fileId);
    }
  }

  async function handleToggleStar(photo) {
    if (!state.event || state.busyStars.has(photo.fileId)) return;
    const evId = state.event.eventId;

    // โหมด Guest: เก็บชั่วคราวไว้ในเครื่อง + แจ้งเตือนเล็กๆ ตามสเปก
    if (state.user.mode === 'GUEST') {
      const list = API.getGuestStars(evId);
      const idx = list.findIndex(function (s) { return s.fileId === photo.fileId; });

      if (idx >= 0) {
        list.splice(idx, 1);
        photo.isStarred = false;
        API.showToast('นำภาพออกจากรายการติดดาวแล้ว', 'info', 2200);
      } else {
        list.unshift({
          fileId: photo.fileId,
          albumId: photo.albumId,
          fileName: photo.fileName,
          timestamp: new Date().toISOString()
        });
        photo.isStarred = true;
        API.showToast(
          '⭐ บันทึกภาพติดดาวไว้ในเครื่องนี้แล้ว — กรอกเบอร์โทรเพื่อเก็บไว้ดูข้ามเครื่องได้ตลอด',
          'warning',
          4600
        );
      }

      API.saveGuestStars(evId, list);
      state.userHistory.stars = list;
      updateTabCounts();
      syncPhotoCardUI(photo, false);
      if (state.activeTab === 'stars') renderCurrentTab();
      if (state.lightboxIndex >= 0 && state.filteredPhotos[state.lightboxIndex] === photo) {
        updateLightboxActions(photo);
      }
      return;
    }

    // โหมดเบอร์โทร: บันทึกลง Google Sheets
    state.busyStars.add(photo.fileId);
    const prevStarred = photo.isStarred;
    photo.isStarred = !prevStarred;
    syncPhotoCardUI(photo, false);
    if (state.lightboxIndex >= 0 && state.filteredPhotos[state.lightboxIndex] === photo) {
      updateLightboxActions(photo);
    }

    try {
      const res = await API.post('toggleStar', {
        eventId: evId,
        phone: state.user.phone,
        fileId: photo.fileId,
        fileName: photo.fileName,
        albumId: photo.albumId,
        userAgent: navigator.userAgent
      });

      photo.isStarred = Boolean(res.starred);
      if (photo.isStarred) {
        state.userHistory.stars = state.userHistory.stars.filter(function (s) {
          return s.fileId !== photo.fileId;
        });
        state.userHistory.stars.unshift({
          fileId: photo.fileId,
          albumId: photo.albumId,
          fileName: photo.fileName,
          timestamp: new Date().toISOString()
        });
        API.showToast('⭐ บันทึกภาพติดดาวเก็บไว้ในเบอร์ของคุณแล้ว', 'success', 2400);
      } else {
        state.userHistory.stars = state.userHistory.stars.filter(function (s) {
          return s.fileId !== photo.fileId;
        });
        API.showToast('นำภาพออกจากรายการติดดาวแล้ว', 'info', 2000);
      }

      updateTabCounts();
      syncPhotoCardUI(photo, false);
      if (state.activeTab === 'stars') renderCurrentTab();
      if (state.lightboxIndex >= 0 && state.filteredPhotos[state.lightboxIndex] === photo) {
        updateLightboxActions(photo);
      }
    } catch (err) {
      photo.isStarred = prevStarred;
      syncPhotoCardUI(photo, false);
      API.showToast(err.message || 'ไม่สามารถอัปเดตดาวได้', 'error');
    } finally {
      state.busyStars.delete(photo.fileId);
    }
  }

  function handleDownloadPhoto(photo) {
    if (!state.event || !photo) return;
    API.triggerDownload(photo.downloadUrl, photo.fileName);
    API.showToast('กำลังดาวน์โหลดภาพต้นฉบับ: ' + photo.fileName, 'success', 2600);

    const record = {
      fileId: photo.fileId,
      fileName: photo.fileName,
      timestamp: new Date().toISOString()
    };
    state.userHistory.downloads.unshift(record);
    if (state.user.mode === 'GUEST') {
      API.addGuestDownload(state.event.eventId, record);
    }
    updateTabCounts();

    // บันทึก Log ดาวน์โหลดลง Google Sheets
    API.post('logActivity', {
      eventId: state.event.eventId,
      userKey: state.user.userKey,
      userType: state.user.userType,
      actionType: 'DOWNLOAD',
      detail: photo.fileName,
      fileId: photo.fileId,
      userAgent: navigator.userAgent
    }).catch(function () {});
  }

  function recordSearch(term) {
    const cleaned = String(term || '').trim();
    if (!cleaned || !state.event) return;
    if (cleaned.toLowerCase() === state.lastLoggedSearch.toLowerCase()) return;
    state.lastLoggedSearch = cleaned;

    state.userHistory.searches = state.userHistory.searches.filter(function (s) {
      return s.term.toLowerCase() !== cleaned.toLowerCase();
    });
    state.userHistory.searches.unshift({
      term: cleaned,
      timestamp: new Date().toISOString()
    });
    if (state.user.mode === 'GUEST') {
      API.addGuestSearch(state.event.eventId, cleaned);
    }
    updateTabCounts();

    API.post('logActivity', {
      eventId: state.event.eventId,
      userKey: state.user.userKey,
      userType: state.user.userType,
      actionType: 'SEARCH',
      detail: cleaned,
      fileId: '',
      userAgent: navigator.userAgent
    }).catch(function () {});
  }

  /* ==========================================================================
   * 5. RENDERING
   * ========================================================================== */

  function switchTab(tabName) {
    state.activeTab = tabName;
    document.querySelectorAll('.main-tab').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-tab') === tabName);
    });
    renderCurrentTab();
  }

  function renderAlbumChips() {
    const counts = {};
    state.photos.forEach(function (p) {
      counts[p.albumId] = (counts[p.albumId] || 0) + 1;
    });

    const items = [{ albumId: 'ALL', albumName: 'ทั้งหมด', count: state.photos.length }].concat(
      state.albums.map(function (a) {
        return {
          albumId: a.albumId,
          albumName: a.albumName,
          count: counts[a.albumId] || 0
        };
      })
    );

    el.albumChips.innerHTML = items
      .map(function (item) {
        const activeCls = state.selectedAlbum === item.albumId ? ' active' : '';
        return (
          '<button type="button" class="album-chip' + activeCls + '" data-album="' + API.escapeHtml(item.albumId) + '">' +
          API.escapeHtml(item.albumName) + ' (' + item.count + ')' +
          '</button>'
        );
      })
      .join('');

    el.albumChips.querySelectorAll('.album-chip').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.selectedAlbum = btn.getAttribute('data-album');
        renderAlbumChips();
        renderCurrentTab();
      });
    });
  }

  function renderCurrentTab() {
    if (!state.event || state.event.status === 'CLOSED') return;

    const isGallery = state.activeTab === 'gallery';
    const isStars = state.activeTab === 'stars';
    const isDownloads = state.activeTab === 'downloads';
    const isSearches = state.activeTab === 'searches';

    el.galleryControls.classList.toggle('hidden', !isGallery);
    el.albumChipsWrap.classList.toggle('hidden', !isGallery || state.albums.length === 0);
    el.photoGridSection.classList.toggle('hidden', !(isGallery || isStars));
    el.downloadsSection.classList.toggle('hidden', !isDownloads);
    el.searchesSection.classList.toggle('hidden', !isSearches);

    if (isGallery) {
      renderPhotoGrid(false);
    } else if (isStars) {
      renderPhotoGrid(true);
    } else if (isDownloads) {
      el.resultsSummary.classList.add('hidden');
      renderDownloadsHistory();
    } else if (isSearches) {
      el.resultsSummary.classList.add('hidden');
      renderSearchesHistory();
    }
  }

  function renderPhotoGrid(onlyStarred) {
    let list = state.photos.slice();

    if (onlyStarred) {
      list = list.filter(function (p) { return p.isStarred; });
    } else {
      if (state.selectedAlbum !== 'ALL') {
        list = list.filter(function (p) { return p.albumId === state.selectedAlbum; });
      }
      if (state.searchQuery) {
        const q = state.searchQuery.toLowerCase();
        list = list.filter(function (p) {
          return (
            (p.fileName || '').toLowerCase().indexOf(q) !== -1 ||
            (p.albumName || '').toLowerCase().indexOf(q) !== -1
          );
        });
      }
    }

    if (state.sortBy === 'hearts') {
      list.sort(function (a, b) {
        return (b.heartCount - a.heartCount) || (b.createdTime - a.createdTime);
      });
    } else if (state.sortBy === 'name') {
      list.sort(function (a, b) {
        return String(a.fileName || '').localeCompare(String(b.fileName || ''));
      });
    } else {
      list.sort(function (a, b) { return b.createdTime - a.createdTime; });
    }

    state.filteredPhotos = list;

    // Results summary
    const hasFilter = !onlyStarred && (state.selectedAlbum !== 'ALL' || Boolean(state.searchQuery));
    el.resultsSummary.classList.remove('hidden');
    el.resultsCountText.textContent = onlyStarred
      ? 'ภาพที่คุณติดดาวไว้ทั้งหมด ' + list.length + ' ภาพ'
      : 'แสดง ' + list.length + ' จากทั้งหมด ' + state.photos.length + ' ภาพ';
    el.resetFilterBtn.classList.toggle('hidden', !hasFilter);

    if (list.length === 0) {
      el.photoGrid.innerHTML =
        '<div class="empty-state" style="grid-column: 1 / -1;">' +
          '<div class="empty-state-icon">' + (onlyStarred ? '⭐' : '🖼️') + '</div>' +
          '<h3>' + (onlyStarred ? 'ยังไม่มีภาพที่ติดดาวไว้' : 'ไม่พบภาพที่ต้องการ') + '</h3>' +
          '<p>' + (onlyStarred
            ? 'กดไอคอนรูปดาว ☆ บนภาพที่ชอบเพื่อเก็บไว้ในรายการส่วนตัวได้เลย'
            : (state.photos.length === 0
                ? 'ยังไม่มีรูปภาพในโฟลเดอร์ Google Drive ของงานนี้ หรือรอแอดมินเพิ่มหมวดหมู่'
                : 'ลองเปลี่ยนคำค้นหาหรือเลือกหมวดหมู่อื่นดูนะครับ')) +
          '</p>' +
        '</div>';
      return;
    }

    el.photoGrid.innerHTML = list
      .map(function (p, idx) {
        const starClass = p.isStarred ? ' is-starred' : '';
        const starIcon = p.isStarred ? '★' : '☆';
        const heartClass = p.isHearted ? ' is-hearted' : '';
        const heartIcon = p.isHearted ? '❤️' : '🤍';

        return (
          '<article class="photo-card" data-file-id="' + API.escapeHtml(p.fileId) + '">' +
            '<div class="photo-thumb-wrap" data-open-idx="' + idx + '">' +
              '<img class="photo-thumb" src="' + API.escapeHtml(p.thumbUrl) + '" alt="' + API.escapeHtml(p.fileName) + '" loading="lazy" referrerpolicy="no-referrer" data-file-id="' + API.escapeHtml(p.fileId) + '" />' +
              '<span class="photo-album-tag">' + API.escapeHtml(p.albumName) + '</span>' +
              '<button type="button" class="photo-star-float' + starClass + '" data-action="star" data-idx="' + idx + '" title="ติดดาวเก็บไว้ส่วนตัว">' + starIcon + '</button>' +
            '</div>' +
            '<div class="photo-card-footer">' +
              '<div class="photo-name" title="' + API.escapeHtml(p.fileName) + '">' + API.escapeHtml(p.fileName) + '</div>' +
              '<div class="photo-actions">' +
                '<button type="button" class="card-action-btn card-heart-btn' + heartClass + '" data-action="heart" data-idx="' + idx + '" title="กดหัวใจ">' +
                  '<span class="heart-icon">' + heartIcon + '</span>' +
                  '<span class="heart-count">' + p.heartCount + '</span>' +
                '</button>' +
                '<button type="button" class="card-action-btn card-download-btn" data-action="download" data-idx="' + idx + '" title="ดาวน์โหลดไฟล์ต้นฉบับ">⬇️</button>' +
              '</div>' +
            '</div>' +
          '</article>'
        );
      })
      .join('');

    // Fallback กรณีภาพจาก Drive thumbnail โหลดไม่ได้
    el.photoGrid.querySelectorAll('.photo-thumb').forEach(function (img) {
      img.addEventListener('error', function () {
        if (img.dataset.fallback) return;
        img.dataset.fallback = '1';
        img.src = 'https://lh3.googleusercontent.com/d/' + encodeURIComponent(img.dataset.fileId) + '=w800';
      });
    });

    // Event delegation on grid items
    el.photoGrid.querySelectorAll('[data-open-idx]').forEach(function (wrap) {
      wrap.addEventListener('click', function (e) {
        if (e.target.closest('[data-action="star"]')) return;
        openLightbox(Number(wrap.getAttribute('data-open-idx')));
      });
    });

    el.photoGrid.querySelectorAll('[data-action]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        const idx = Number(btn.getAttribute('data-idx'));
        const action = btn.getAttribute('data-action');
        const photo = state.filteredPhotos[idx];
        if (!photo) return;
        if (action === 'heart') handleToggleHeart(photo, btn);
        if (action === 'star') handleToggleStar(photo);
        if (action === 'download') handleDownloadPhoto(photo);
      });
    });
  }

  function syncPhotoCardUI(photo, popHeart) {
    const card = el.photoGrid.querySelector('.photo-card[data-file-id="' + CSS.escape(photo.fileId) + '"]');
    if (!card) return;

    const heartBtn = card.querySelector('.card-heart-btn');
    if (heartBtn) {
      heartBtn.classList.toggle('is-hearted', photo.isHearted);
      heartBtn.querySelector('.heart-icon').textContent = photo.isHearted ? '❤️' : '🤍';
      heartBtn.querySelector('.heart-count').textContent = photo.heartCount;
      if (popHeart) {
        heartBtn.classList.remove('pop');
        void heartBtn.offsetWidth;
        heartBtn.classList.add('pop');
      }
    }

    const starBtn = card.querySelector('.photo-star-float');
    if (starBtn) {
      starBtn.classList.toggle('is-starred', photo.isStarred);
      starBtn.textContent = photo.isStarred ? '★' : '☆';
    }
  }

  function renderDownloadsHistory() {
    const list = state.userHistory.downloads || [];
    el.downloadsSubtitle.textContent =
      state.user.mode === 'PHONE'
        ? 'ประวัติที่ผูกกับเบอร์ ' + formatPhoneDisplay(state.user.phone)
        : 'ประวัติชั่วคราวในเครื่องนี้ (โหมด Guest)';

    if (list.length === 0) {
      el.downloadsList.innerHTML =
        '<div class="empty-state">' +
          '<div class="empty-state-icon">⬇️</div>' +
          '<h3>ยังไม่มีประวัติการดาวน์โหลด</h3>' +
          '<p>เมื่อคุณกดดาวน์โหลดภาพ ระบบจะบันทึกประวัติไว้ให้กลับมาโหลดซ้ำได้สะดวกที่นี่</p>' +
        '</div>';
      return;
    }

    const photoMap = {};
    state.photos.forEach(function (p) { photoMap[p.fileId] = p; });

    el.downloadsList.innerHTML = list
      .map(function (item) {
        const photo = photoMap[item.fileId];
        const thumb = photo
          ? photo.thumbUrl
          : 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(item.fileId) + '&sz=w300';
        const dlUrl = photo
          ? photo.downloadUrl
          : 'https://drive.google.com/uc?export=download&id=' + encodeURIComponent(item.fileId);

        return (
          '<div class="history-item">' +
            '<div class="history-item-left">' +
              '<img class="history-thumb" src="' + API.escapeHtml(thumb) + '" alt="" referrerpolicy="no-referrer" data-preview-id="' + API.escapeHtml(item.fileId) + '" />' +
              '<div class="history-info">' +
                '<div class="history-name">' + API.escapeHtml(item.fileName || item.fileId) + '</div>' +
                '<div class="history-time">ดาวน์โหลดเมื่อ ' + API.escapeHtml(API.formatThaiDateTime(item.timestamp)) + '</div>' +
              '</div>' +
            '</div>' +
            '<a class="btn btn-sm btn-outline" href="' + API.escapeHtml(dlUrl) + '" target="_blank" rel="noopener noreferrer">โหลดอีกครั้ง</a>' +
          '</div>'
        );
      })
      .join('');

    el.downloadsList.querySelectorAll('[data-preview-id]').forEach(function (img) {
      img.addEventListener('click', function () {
        const fid = img.getAttribute('data-preview-id');
        openPhotoByFileId(fid);
      });
    });
  }

  function renderSearchesHistory() {
    const list = state.userHistory.searches || [];
    if (list.length === 0) {
      el.searchesList.innerHTML =
        '<div class="empty-state" style="width: 100%;">' +
          '<div class="empty-state-icon">🔍</div>' +
          '<h3>ยังไม่มีประวัติการค้นหา</h3>' +
          '<p>ลองพิมพ์ค้นหาชื่อไฟล์ภาพหรือหมวดหมู่ในหน้าแกลเลอรีดูนะครับ</p>' +
        '</div>';
      return;
    }

    el.searchesList.innerHTML = list
      .map(function (item) {
        return (
          '<button type="button" class="search-history-chip" data-term="' + API.escapeHtml(item.term) + '">' +
            '<span>🔍 ' + API.escapeHtml(item.term) + '</span>' +
            '<small>' + API.escapeHtml(API.formatThaiDateTime(item.timestamp)) + '</small>' +
          '</button>'
        );
      })
      .join('');

    el.searchesList.querySelectorAll('.search-history-chip').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const term = btn.getAttribute('data-term');
        state.searchQuery = term;
        el.searchInput.value = term;
        el.clearSearchBtn.classList.remove('hidden');
        switchTab('gallery');
      });
    });
  }

  function updateTabCounts() {
    const starCount = state.photos.filter(function (p) { return p.isStarred; }).length;
    el.tabCountGallery.textContent = state.photos.length;
    el.tabCountStars.textContent = starCount;
    el.tabCountDownloads.textContent = (state.userHistory.downloads || []).length;
    el.tabCountSearches.textContent = (state.userHistory.searches || []).length;
  }

  function renderSkeletonGrid() {
    let html = '';
    for (let i = 0; i < 8; i++) {
      html +=
        '<div class="skeleton-card">' +
          '<div class="skeleton skeleton-thumb"></div>' +
          '<div class="skeleton skeleton-line"></div>' +
        '</div>';
    }
    el.photoGrid.innerHTML = html;
  }

  /* ==========================================================================
   * 6. LIGHTBOX
   * ========================================================================== */

  function openPhotoByFileId(fileId) {
    switchTab('gallery');
    const idx = state.filteredPhotos.findIndex(function (p) { return p.fileId === fileId; });
    if (idx >= 0) {
      openLightbox(idx);
    }
  }

  function openLightbox(index) {
    if (index < 0 || index >= state.filteredPhotos.length) return;
    state.lightboxIndex = index;
    el.lightbox.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    renderLightboxPhoto();
  }

  function closeLightbox() {
    el.lightbox.classList.add('hidden');
    document.body.style.overflow = '';
    state.lightboxIndex = -1;
  }

  function navigateLightbox(step) {
    if (state.filteredPhotos.length <= 1) return;
    const total = state.filteredPhotos.length;
    state.lightboxIndex = (state.lightboxIndex + step + total) % total;
    renderLightboxPhoto();
  }

  function renderLightboxPhoto() {
    const photo = state.filteredPhotos[state.lightboxIndex];
    if (!photo) return;

    el.lbCounter.textContent = (state.lightboxIndex + 1) + ' / ' + state.filteredPhotos.length;
    el.lbAlbumBadge.textContent = photo.albumName || 'ภาพถ่าย';
    el.lbFileName.textContent = photo.fileName || '';
    el.lbSpinner.classList.remove('hidden');

    el.lbImage.dataset.fallback = '';
    el.lbImage.onload = function () {
      el.lbSpinner.classList.add('hidden');
    };
    el.lbImage.onerror = function () {
      if (!el.lbImage.dataset.fallback) {
        el.lbImage.dataset.fallback = '1';
        el.lbImage.src = 'https://lh3.googleusercontent.com/d/' + encodeURIComponent(photo.fileId) + '=w1600';
      } else {
        el.lbSpinner.classList.add('hidden');
      }
    };
    el.lbImage.src = photo.largeUrl || photo.thumbUrl;
    el.lbImage.alt = photo.fileName || '';

    updateLightboxActions(photo);
  }

  function updateLightboxActions(photo) {
    el.lbHeartBtn.classList.toggle('is-hearted', photo.isHearted);
    el.lbHeartIcon.textContent = photo.isHearted ? '❤️' : '🤍';
    el.lbHeartCount.textContent = photo.heartCount;

    el.lbStarBtn.classList.toggle('is-starred', photo.isStarred);
    el.lbStarIcon.textContent = photo.isStarred ? '★' : '☆';
    el.lbStarText.textContent = photo.isStarred ? 'ติดดาวแล้ว' : 'ติดดาว';
  }

  /* ==========================================================================
   * 7. HELPERS
   * ========================================================================== */

  function showStatusScreen(icon, heading, message, showRetry) {
    el.statusIcon.textContent = icon;
    el.statusHeading.textContent = heading;
    el.statusMessage.textContent = message;
    el.statusRetryBtn.classList.toggle('hidden', !showRetry);

    el.statusScreen.classList.remove('hidden');
    el.galleryControls.classList.add('hidden');
    el.albumChipsWrap.classList.add('hidden');
    el.resultsSummary.classList.add('hidden');
    el.photoGridSection.classList.add('hidden');
    el.downloadsSection.classList.add('hidden');
    el.searchesSection.classList.add('hidden');
    el.guestBanner.classList.add('hidden');
  }

  function hideStatusScreen() {
    el.statusScreen.classList.add('hidden');
  }

  function formatPhoneDisplay(phone) {
    const p = API.normalizePhone(phone);
    if (p.length === 10) {
      return p.slice(0, 3) + '-' + p.slice(3, 6) + '-' + p.slice(6);
    }
    return p;
  }

  document.addEventListener('DOMContentLoaded', init);
})();
