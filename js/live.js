/**
 * ============================================================================
 * LIVE EVENT PHOTO GALLERY — LIVE DISPLAY CONTROLLER
 * ฟีเจอร์: Ken Burns Showcase, New Photo Priority Badge, Floating Photo + Hearts Queue,
 *         Auto Multi-Event Switch + Dynamic QR Code, Auto-hide TV Controls
 * ============================================================================
 */

(function () {
  const CFG = window.APP_CONFIG;
  const API = window.AppAPI;

  const KB_CLASSES = ['kb-zoom-in', 'kb-pan-left', 'kb-zoom-out', 'kb-pan-right'];

  const state = {
    config: {},
    event: null,
    currentEventId: '',
    photos: [],
    knownFileIds: new Set(),
    priorityNewQueue: [],
    slideIndex: -1,
    activeLayer: 'A',
    kbIndex: 0,
    isPaused: false,
    slideIntervalMs: CFG.DEFAULT_SLIDE_INTERVAL_MS || 6000,
    heartPollMs: CFG.DEFAULT_HEART_POLL_MS || 4000,
    enableFloatingHearts: true,

    // Timers & Polling
    slideTimer: null,
    pollTimer: null,
    lastHeartTs: 0,
    lastForceSyncAt: 0,
    seenHeartIds: new Set(),
    heartQueue: [],
    heartSpawnerRunning: false,
    isFetching: false,
    currentQrUrl: '',
    idleTimer: null
  };

  const el = {
    liveLayout: document.getElementById('liveLayout'),
    liveStage: document.getElementById('liveStage'),
    stageBgA: document.getElementById('stageBgA'),
    stageBgB: document.getElementById('stageBgB'),
    slideLayerA: document.getElementById('slideLayerA'),
    slideLayerB: document.getElementById('slideLayerB'),
    slideImgA: document.getElementById('slideImgA'),
    slideImgB: document.getElementById('slideImgB'),
    stagePlaceholder: document.getElementById('stagePlaceholder'),
    placeholderIcon: document.getElementById('placeholderIcon'),
    placeholderTitle: document.getElementById('placeholderTitle'),
    placeholderDesc: document.getElementById('placeholderDesc'),
    newPhotoBadge: document.getElementById('newPhotoBadge'),
    slideAlbumPill: document.getElementById('slideAlbumPill'),
    floatingLayer: document.getElementById('floatingLayer'),
    slideCounter: document.getElementById('slideCounter'),
    slideFileName: document.getElementById('slideFileName'),
    slideHeartBadge: document.getElementById('slideHeartBadge'),
    slideHeartCount: document.getElementById('slideHeartCount'),
    slideProgressBar: document.getElementById('slideProgressBar'),

    // Controls
    liveControls: document.getElementById('liveControls'),
    btnPrevSlide: document.getElementById('btnPrevSlide'),
    btnTogglePlay: document.getElementById('btnTogglePlay'),
    btnNextSlide: document.getElementById('btnNextSlide'),
    btnForceSync: document.getElementById('btnForceSync'),
    btnTestHeart: document.getElementById('btnTestHeart'),
    btnToggleSidebar: document.getElementById('btnToggleSidebar'),
    btnFullscreen: document.getElementById('btnFullscreen'),

    // Sidebar
    sidebarSiteTitle: document.getElementById('sidebarSiteTitle'),
    sidebarEventName: document.getElementById('sidebarEventName'),
    sidebarEventDate: document.getElementById('sidebarEventDate'),
    sidebarSubtitle: document.getElementById('sidebarSubtitle'),
    qrBox: document.getElementById('qrBox'),
    statTotalPhotos: document.getElementById('statTotalPhotos'),
    statTotalHearts: document.getElementById('statTotalHearts')
  };

  /* ==========================================================================
   * 1. INITIALIZATION
   * ========================================================================== */

  function init() {
    if (!CFG.isConfigured()) {
      showPlaceholder(
        '⚙️',
        'ยังไม่ได้เชื่อมต่อหลังบ้าน',
        'กรุณานำลิงก์ Web App URL จาก Google Apps Script มาใส่ในไฟล์ js/config.js ก่อนเปิดหน้าจอ Live'
      );
      return;
    }

    bindEvents();
    resetIdleControlsTimer();
    pollLiveState(true, true);
  }

  function bindEvents() {
    el.btnPrevSlide.addEventListener('click', function () {
      stepSlide(-1);
    });
    el.btnNextSlide.addEventListener('click', function () {
      stepSlide(1);
    });
    el.btnTogglePlay.addEventListener('click', togglePlayPause);
    el.btnForceSync.addEventListener('click', function () {
      API.showToast('กำลังซิงค์ภาพล่าสุดจาก Google Drive...', 'info', 2000);
      pollLiveState(false, true);
    });
    el.btnTestHeart.addEventListener('click', triggerTestFloatingHeart);
    el.btnToggleSidebar.addEventListener('click', function () {
      el.liveLayout.classList.toggle('sidebar-hidden');
    });
    el.btnFullscreen.addEventListener('click', toggleFullscreen);

    // Keyboard shortcuts (สะดวกเวลาคุมจอด้วยคีย์บอร์ดหรือรีโมต)
    document.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') stepSlide(1);
      if (e.key === 'ArrowLeft') stepSlide(-1);
      if (e.key === ' ') {
        e.preventDefault();
        togglePlayPause();
      }
      if (e.key.toLowerCase() === 'f') toggleFullscreen();
    });

    // ซ่อนแถบปุ่มควบคุมอัตโนมัติเมื่อไม่ขยับเมาส์ 3.5 วินาที
    ['mousemove', 'mousedown', 'touchstart'].forEach(function (evtName) {
      document.addEventListener(evtName, resetIdleControlsTimer, { passive: true });
    });

    document.addEventListener('fullscreenchange', function () {
      el.btnFullscreen.textContent = document.fullscreenElement ? '✕ ออกเต็มจอ' : '⛶ เต็มจอ';
    });
  }

  function resetIdleControlsTimer() {
    el.liveControls.classList.remove('idle-hidden');
    clearTimeout(state.idleTimer);
    state.idleTimer = setTimeout(function () {
      el.liveControls.classList.add('idle-hidden');
    }, 3500);
  }

  /* ==========================================================================
   * 2. LIVE POLLING (รับภาพใหม่ + สลับงานอัตโนมัติ + ดึงหัวใจลอย)
   * ========================================================================== */

  async function pollLiveState(isFirstLoad, forceRefresh) {
    if (state.isFetching) return;
    state.isFetching = true;

    try {
      const urlEventId = API.getUrlEventId();
      const data = await API.get('getLiveState', {
        eventId: urlEventId,
        sinceTs: state.lastHeartTs || '',
        forceRefresh: forceRefresh ? '1' : ''
      });

      // อัปเดต Config จาก Google Sheets
      state.config = data.config || {};
      const newInterval = Math.max(3000, Number(state.config.slide_interval_ms || CFG.DEFAULT_SLIDE_INTERVAL_MS));
      const newPollMs = Math.max(2500, Number(state.config.heart_poll_ms || CFG.DEFAULT_HEART_POLL_MS));
      state.enableFloatingHearts = String(state.config.enable_floating_hearts).toUpperCase() !== 'FALSE';

      const intervalChanged = newInterval !== state.slideIntervalMs;
      state.slideIntervalMs = newInterval;
      state.heartPollMs = newPollMs;

      const siteTitle = state.config.site_title || CFG.DEFAULT_SITE_TITLE;
      el.sidebarSiteTitle.textContent = siteTitle;

      // ตรวจสอบกรณีไม่พบงานหรือปิดงาน
      if (data.notFound || !data.event) {
        stopSlideshow();
        showPlaceholder('🔍', 'ไม่พบข้อมูลงานอีเวนต์', 'กรุณาตรวจสอบการตั้งค่างานในหน้า Admin Dashboard');
        scheduleNextPoll();
        return;
      }

      if (data.closed) {
        stopSlideshow();
        updateSidebarEventInfo(data.event);
        showPlaceholder('🔒', 'งานนี้ปิดการแสดงผลแล้ว', 'งาน "' + data.event.eventName + '" ถูกตั้งสถานะเป็น CLOSED');
        scheduleNextPoll();
        return;
      }

      // ตรวจจับการสลับงานอัตโนมัติ (Multi-Event Hybrid)
      const switchedEvent = Boolean(state.currentEventId && state.currentEventId !== data.event.eventId);
      if (isFirstLoad || switchedEvent) {
        state.currentEventId = data.event.eventId;
        state.knownFileIds = new Set();
        state.priorityNewQueue = [];
        state.seenHeartIds = new Set();
        state.heartQueue = [];
        state.slideIndex = -1;
        state.lastHeartTs = data.serverTime || Date.now();
        if (switchedEvent) {
          API.showToast('สลับหน้าจอไปยังงานใหม่: ' + data.event.eventName, 'success', 4000);
        }
      } else if (data.serverTime) {
        state.lastHeartTs = data.serverTime;
      }

      state.event = data.event;
      document.title = 'LIVE — ' + state.event.eventName;
      updateSidebarEventInfo(state.event);
      updateQrCode(state.event.eventId, state.config.base_url);

      // อัปเดตชุดภาพถ่าย และตรวจจับภาพใหม่ที่เพิ่งอัปลง Google Drive
      const incomingPhotos = data.photos || [];
      if (isFirstLoad || switchedEvent) {
        incomingPhotos.forEach(function (p) {
          state.knownFileIds.add(p.fileId);
        });
      } else {
        const newlyArrived = [];
        incomingPhotos.forEach(function (p) {
          if (!state.knownFileIds.has(p.fileId)) {
            state.knownFileIds.add(p.fileId);
            newlyArrived.push(p.fileId);
          }
        });
        if (newlyArrived.length > 0) {
          // นำภาพใหม่เข้าคิวเพื่อลัดคิวแสดงพร้อมป้าย "✨ ภาพใหม่เพิ่งเข้า!"
          newlyArrived.forEach(function (fid) {
            state.priorityNewQueue.push(fid);
          });
          API.showToast('✨ พบภาพใหม่เข้าสู่ระบบ ' + newlyArrived.length + ' ภาพ!', 'success', 3000);
        }
      }

      state.photos = incomingPhotos;
      updateLiveStats();

      // จัดการกรณีมีภาพ / ไม่มีภาพ
      if (state.photos.length === 0) {
        stopSlideshow();
        showPlaceholder(
          '📸',
          'กำลังรอภาพถ่ายจากหน้างาน...',
          'เมื่อช่างภาพอัปโหลดภาพลง Google Drive ภาพจะปรากฏบนจอนี้โดยอัตโนมัติ สแกน QR Code เตรียมไว้ได้เลย!'
        );
      } else {
        hidePlaceholder();
        // อัปเดตยอดหัวใจบนภาพที่กำลังโชว์อยู่ทันที
        refreshCurrentSlideHeartBadge();

        if (state.slideIndex === -1) {
          showNextSlide();
        } else if (intervalChanged && !state.isPaused) {
          scheduleNextSlide();
        }
      }

      // นำหัวใจใหม่เข้าคิวเด้งลอยขึ้นจอ
      if (!isFirstLoad && !switchedEvent && state.enableFloatingHearts && Array.isArray(data.recentHearts)) {
        data.recentHearts.forEach(function (h) {
          if (h.heartId && !state.seenHeartIds.has(h.heartId)) {
            state.seenHeartIds.add(h.heartId);
            // จำกัดขนาด Set ไม่ให้โตเกินไปหากเปิดจอทิ้งไว้ทั้งวัน
            if (state.seenHeartIds.size > 400) {
              const firstKey = state.seenHeartIds.values().next().value;
              state.seenHeartIds.delete(firstKey);
            }
            state.heartQueue.push(h);
          }
        });
        processHeartQueue();
      }
    } catch (err) {
      if (isFirstLoad) {
        showPlaceholder('⚠️', 'เชื่อมต่อไม่สำเร็จ', err.message || 'กำลังลองเชื่อมต่อใหม่อัตโนมัติ...');
      }
    } finally {
      state.isFetching = false;
      scheduleNextPoll();
    }
  }

  function scheduleNextPoll() {
    clearTimeout(state.pollTimer);
    state.pollTimer = setTimeout(function () {
      pollLiveState(false, false);
    }, state.heartPollMs);
  }

  /* ==========================================================================
   * 3. PHOTO SHOWCASE ANIMATION (Crossfade + Ken Burns)
   * ========================================================================== */

  function showNextSlide() {
    if (state.photos.length === 0) return;

    let targetPhoto = null;
    let isNewPhoto = false;

    // ถ้ามีภาพใหม่เพิ่งเข้า Drive ให้ลัดคิวโชว์ก่อนพร้อมป้าย ✨
    while (state.priorityNewQueue.length > 0 && !targetPhoto) {
      const nextNewId = state.priorityNewQueue.shift();
      const foundIdx = state.photos.findIndex(function (p) { return p.fileId === nextNewId; });
      if (foundIdx >= 0) {
        state.slideIndex = foundIdx;
        targetPhoto = state.photos[foundIdx];
        isNewPhoto = true;
      }
    }

    if (!targetPhoto) {
      state.slideIndex = (state.slideIndex + 1) % state.photos.length;
      targetPhoto = state.photos[state.slideIndex];
    }

    renderSlide(targetPhoto, isNewPhoto);
    if (!state.isPaused) {
      scheduleNextSlide();
    }
  }

  function stepSlide(delta) {
    if (state.photos.length === 0) return;
    const total = state.photos.length;
    state.slideIndex = (state.slideIndex + delta + total) % total;
    renderSlide(state.photos[state.slideIndex], false);
    if (!state.isPaused) {
      scheduleNextSlide();
    }
  }

  function renderSlide(photo, isNewPhoto) {
    if (!photo) return;

    // สลับเลเยอร์ A <-> B เพื่อทำ Crossfade
    const nextKey = state.activeLayer === 'A' ? 'B' : 'A';
    const nextLayer = nextKey === 'A' ? el.slideLayerA : el.slideLayerB;
    const prevLayer = nextKey === 'A' ? el.slideLayerB : el.slideLayerA;
    const nextImg = nextKey === 'A' ? el.slideImgA : el.slideImgB;
    const nextBg = nextKey === 'A' ? el.stageBgA : el.stageBgB;
    const prevBg = nextKey === 'A' ? el.stageBgB : el.stageBgA;

    const kbClass = KB_CLASSES[state.kbIndex % KB_CLASSES.length];
    state.kbIndex++;

    const primaryUrl = photo.largeUrl || photo.thumbUrl;
    const fallbackUrl = 'https://lh3.googleusercontent.com/d/' + encodeURIComponent(photo.fileId) + '=w1600';

    const applySlideVisual = function (resolvedUrl) {
      // รีเซ็ต Ken Burns animation
      nextLayer.classList.remove('active', 'kb-zoom-in', 'kb-zoom-out', 'kb-pan-left', 'kb-pan-right');
      nextLayer.style.setProperty('--slide-duration', (state.slideIntervalMs + 1200) + 'ms');
      nextImg.src = resolvedUrl;
      nextImg.alt = photo.fileName || '';
      void nextLayer.offsetWidth;

      nextBg.style.backgroundImage = 'url("' + resolvedUrl.replace(/"/g, '\\"') + '")';
      nextBg.classList.add('active');
      prevBg.classList.remove('active');

      nextLayer.classList.add('active', kbClass);
      prevLayer.classList.remove('active');
      state.activeLayer = nextKey;

      // อัปเดตแถบข้อมูลบน–ล่าง
      el.newPhotoBadge.classList.toggle('hidden', !isNewPhoto);
      el.slideAlbumPill.textContent = photo.albumName || '';
      el.slideAlbumPill.classList.toggle('hidden', !photo.albumName);

      el.slideCounter.textContent = (state.slideIndex + 1) + ' / ' + state.photos.length;
      el.slideFileName.textContent = photo.fileName || '';
      updateSlideHeartBadge(photo.heartCount || 0);

      // พรีโหลดภาพถัดไปล่วงหน้าเพื่อความลื่นไหล
      preloadNextPhoto();
    };

    // โหลดภาพในหน่วยความจำก่อนสลับเลเยอร์เพื่อไม่ให้ภาพกระพริบ
    const preloader = new Image();
    preloader.referrerPolicy = 'no-referrer';
    preloader.onload = function () {
      applySlideVisual(primaryUrl);
    };
    preloader.onerror = function () {
      applySlideVisual(fallbackUrl);
    };
    preloader.src = primaryUrl;
  }

  function preloadNextPhoto() {
    if (state.photos.length <= 1) return;
    const nextPhoto = state.photos[(state.slideIndex + 1) % state.photos.length];
    if (!nextPhoto) return;
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.src = nextPhoto.largeUrl || nextPhoto.thumbUrl;
  }

  function scheduleNextSlide() {
    clearTimeout(state.slideTimer);
    startProgressBar(state.slideIntervalMs);
    state.slideTimer = setTimeout(function () {
      if (!state.isPaused) {
        showNextSlide();
      }
    }, state.slideIntervalMs);
  }

  function stopSlideshow() {
    clearTimeout(state.slideTimer);
    el.slideProgressBar.style.transition = 'none';
    el.slideProgressBar.style.width = '0%';
  }

  function startProgressBar(durationMs) {
    el.slideProgressBar.style.transition = 'none';
    el.slideProgressBar.style.width = '0%';
    void el.slideProgressBar.offsetWidth;
    el.slideProgressBar.style.transition = 'width ' + durationMs + 'ms linear';
    el.slideProgressBar.style.width = '100%';
  }

  function togglePlayPause() {
    state.isPaused = !state.isPaused;
    el.liveStage.classList.toggle('paused', state.isPaused);
    el.btnTogglePlay.textContent = state.isPaused ? '▶' : '⏸';

    if (state.isPaused) {
      clearTimeout(state.slideTimer);
      el.slideProgressBar.style.transition = 'none';
      API.showToast('หยุดสไลด์โชว์ชั่วคราว', 'info', 1800);
    } else {
      scheduleNextSlide();
      API.showToast('เล่นสไลด์โชว์ต่อแล้ว', 'info', 1800);
    }
  }

  function refreshCurrentSlideHeartBadge() {
    const currentPhoto = state.photos[state.slideIndex];
    if (currentPhoto) {
      updateSlideHeartBadge(currentPhoto.heartCount || 0);
    }
  }

  function updateSlideHeartBadge(count) {
    el.slideHeartCount.textContent = count;
    el.slideHeartBadge.classList.toggle('hidden', count <= 0);
  }

  /* ==========================================================================
   * 4. FLOATING PHOTO + HEARTS QUEUE (เด้งภาพพร้อมหัวใจลอยเมื่อลูกค้ากดถูกใจ)
   * ========================================================================== */

  function processHeartQueue() {
    if (state.heartSpawnerRunning || state.heartQueue.length === 0) return;
    state.heartSpawnerRunning = true;

    const spawnNext = function () {
      if (state.heartQueue.length === 0) {
        state.heartSpawnerRunning = false;
        return;
      }
      const item = state.heartQueue.shift();
      spawnFloatingPhotoWithHearts(item);

      // เว้นระยะ 1.1 วินาทีระหว่างแต่ละการ์ดเพื่อไม่ให้ซ้อนทับกันจนบังจอ
      setTimeout(spawnNext, 1100);
    };

    spawnNext();
  }

  function spawnFloatingPhotoWithHearts(item) {
    const stageWidth = el.floatingLayer.clientWidth || 900;
    const cardWidth = Math.min(250, Math.max(190, stageWidth * 0.18));
    // สุ่มตำแหน่งแนวนอนให้อยู่ในโซนที่ไม่ชิดขอบจนเกินไป (10% - 70% ของจอ)
    const maxLeft = Math.max(24, stageWidth - cardWidth - 36);
    const minLeft = Math.min(48, maxLeft);
    const leftPx = Math.floor(minLeft + Math.random() * (maxLeft - minLeft));

    const rotStart = (Math.random() * 10 - 5).toFixed(1) + 'deg';
    const rotMid = (Math.random() * 6 - 3).toFixed(1) + 'deg';
    const rotEnd = (Math.random() * 8 - 4).toFixed(1) + 'deg';

    // 1. สร้างการ์ดภาพลอย
    const card = document.createElement('div');
    card.className = 'float-photo-card';
    card.style.left = leftPx + 'px';
    card.style.setProperty('--rot-start', rotStart);
    card.style.setProperty('--rot-mid', rotMid);
    card.style.setProperty('--rot-end', rotEnd);

    const thumbUrl = item.thumbUrl || ('https://drive.google.com/thumbnail?id=' + encodeURIComponent(item.fileId) + '&sz=w600');
    const fallbackUrl = 'https://lh3.googleusercontent.com/d/' + encodeURIComponent(item.fileId) + '=w600';

    card.innerHTML =
      '<div class="float-photo-thumb-wrap">' +
        '<img class="float-photo-thumb" src="' + API.escapeHtml(thumbUrl) + '" alt="" referrerpolicy="no-referrer" />' +
        '<span class="float-heart-pill">❤️ +1</span>' +
      '</div>' +
      '<div class="float-photo-caption">' +
        '<span class="float-photo-name">' + API.escapeHtml(item.fileName || 'มีคนถูกใจภาพนี้!') + '</span>' +
        '<span>💖</span>' +
      '</div>';

    const imgEl = card.querySelector('.float-photo-thumb');
    imgEl.addEventListener('error', function () {
      if (imgEl.dataset.fb) return;
      imgEl.dataset.fb = '1';
      imgEl.src = fallbackUrl;
    });

    el.floatingLayer.appendChild(card);

    // 2. สร้างหัวใจหลายดวงลอยคลอขึ้นมารอบการ์ดภาพ
    const heartSymbols = ['❤️', '💖', '♥️', '💕', '❤️'];
    const particleCount = 7;
    for (let i = 0; i < particleCount; i++) {
      (function (idx) {
        setTimeout(function () {
          const p = document.createElement('span');
          p.className = 'float-particle-heart';
          p.textContent = heartSymbols[idx % heartSymbols.length];

          const offsetX = leftPx + (cardWidth * 0.15) + Math.random() * (cardWidth * 0.75);
          const driftX = Math.floor(Math.random() * 56 - 28) + 'px';
          const dur = (3.0 + Math.random() * 1.4).toFixed(2) + 's';
          const sizeRem = (1.2 + Math.random() * 0.9).toFixed(2) + 'rem';

          p.style.left = offsetX + 'px';
          p.style.fontSize = sizeRem;
          p.style.setProperty('--drift-x', driftX);
          p.style.setProperty('--p-dur', dur);

          el.floatingLayer.appendChild(p);
          setTimeout(function () {
            if (p.parentNode) p.parentNode.removeChild(p);
          }, 4600);
        }, idx * 180);
      })(i);
    }

    // ลบการ์ดออกจาก DOM หลังลอยจบและจางหาย
    setTimeout(function () {
      if (card.parentNode) card.parentNode.removeChild(card);
    }, 5000);
  }

  function triggerTestFloatingHeart() {
    const sample =
      state.photos[state.slideIndex] ||
      state.photos[0] || {
        fileId: '',
        fileName: 'ภาพตัวอย่างทดสอบหัวใจลอย',
        thumbUrl: ''
      };

    if (!sample.fileId) {
      API.showToast('ยังไม่มีภาพในระบบ ลองเพิ่มโฟลเดอร์ Drive ในหน้า Admin ก่อนนะครับ', 'warning');
      return;
    }

    state.heartQueue.push({
      heartId: 'test_' + Date.now(),
      fileId: sample.fileId,
      fileName: sample.fileName,
      thumbUrl: sample.thumbUrl
    });
    processHeartQueue();
  }

  /* ==========================================================================
   * 5. SIDEBAR, QR CODE & UTILITIES
   * ========================================================================== */

  function updateSidebarEventInfo(ev) {
    el.sidebarEventName.textContent = ev.eventName || 'Live Event Gallery';
    el.sidebarEventDate.textContent = ev.eventDate ? '📅 ' + ev.eventDate : '';
    el.sidebarSubtitle.textContent =
      ev.liveSubtitle || 'สแกน QR Code เพื่อดูภาพ ดาวน์โหลด และกดหัวใจส่งขึ้นจอสดได้เลย!';
  }

  function updateQrCode(eventId, configBaseUrl) {
    const targetUrl = API.buildGalleryUrl(eventId, configBaseUrl);
    if (targetUrl === state.currentQrUrl) return;
    state.currentQrUrl = targetUrl;

    el.qrBox.innerHTML = '';
    if (typeof window.QRCode === 'function') {
      new window.QRCode(el.qrBox, {
        text: targetUrl,
        width: 180,
        height: 180,
        colorDark: '#750000',
        colorLight: '#ffffff',
        correctLevel: window.QRCode.CorrectLevel.M
      });
    } else {
      // Fallback กรณีโหลดสคริปต์ QRCode ไม่ได้
      const img = document.createElement('img');
      img.alt = 'QR Code';
      img.src =
        'https://api.qrserver.com/v1/create-qr-code/?size=200x200&color=750000&data=' +
        encodeURIComponent(targetUrl);
      el.qrBox.appendChild(img);
    }
  }

  function updateLiveStats() {
    const totalPhotos = state.photos.length;
    const totalHearts = state.photos.reduce(function (sum, p) {
      return sum + Number(p.heartCount || 0);
    }, 0);
    el.statTotalPhotos.textContent = totalPhotos.toLocaleString('th-TH');
    el.statTotalHearts.textContent = totalHearts.toLocaleString('th-TH');
  }

  function showPlaceholder(icon, title, desc) {
    el.placeholderIcon.textContent = icon;
    el.placeholderTitle.textContent = title;
    el.placeholderDesc.textContent = desc;
    el.stagePlaceholder.classList.remove('hidden');
  }

  function hidePlaceholder() {
    el.stagePlaceholder.classList.add('hidden');
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(function () {});
    } else {
      document.exitFullscreen().catch(function () {});
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
