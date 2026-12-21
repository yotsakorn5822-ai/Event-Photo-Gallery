/**
 * ============================================================================
 * LIVE EVENT PHOTO GALLERY — API CLIENT & SHARED UTILITIES
 * ============================================================================
 */

window.AppAPI = (function () {
  const CFG = window.APP_CONFIG;

  /* ---------- 1. API Requests (CORS-Safe for Google Apps Script) ---------- */

  async function get(action, params) {
    ensureApiUrl();
    const url = new URL(CFG.API_URL);
    url.searchParams.set('action', action);

    if (params && typeof params === 'object') {
      Object.keys(params).forEach(function (k) {
        const v = params[k];
        if (v !== undefined && v !== null && v !== '') {
          url.searchParams.set(k, String(v));
        }
      });
    }

    const res = await fetch(url.toString(), {
      method: 'GET',
      redirect: 'follow'
    });
    return parseGasResponse(res);
  }

  async function post(action, payload) {
    ensureApiUrl();
    const bodyObj = Object.assign({ action: action }, payload || {});

    // ใช้ text/plain เพื่อเลี่ยง CORS Preflight (OPTIONS) ที่ Google Apps Script ไม่รองรับ
    const res = await fetch(CFG.API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(bodyObj),
      redirect: 'follow'
    });
    return parseGasResponse(res);
  }

  async function parseGasResponse(res) {
    if (!res.ok) {
      throw new Error('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ (HTTP ' + res.status + ')');
    }
    const text = await res.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch (e) {
      throw new Error('เซิร์ฟเวอร์ตอบกลับไม่ถูกต้อง กรุณาตรวจสอบสิทธิ์ Deploy (Anyone)');
    }
    if (!json.ok) {
      throw new Error(json.error || 'เกิดข้อผิดพลาดในการดำเนินการ');
    }
    return json.data;
  }

  function ensureApiUrl() {
    if (!CFG || !CFG.isConfigured()) {
      throw new Error('ยังไม่ได้ใส่ลิงก์ Web App URL ในไฟล์ js/config.js');
    }
  }

  /* ---------- 2. Multi-Event URL & QR Helpers ---------- */

  function getUrlEventId() {
    const params = new URLSearchParams(window.location.search);
    return (params.get('event') || '').trim();
  }

  function getPublicBaseUrl(configBaseUrl) {
    if (configBaseUrl && configBaseUrl.trim()) {
      return configBaseUrl.trim().replace(/\/+$/, '');
    }
    // คำนวณ URL ปัจจุบันโดยตัดชื่อไฟล์ท้ายออก (เช่น /live.html -> โฟลเดอร์รากของเว็บ)
    const loc = window.location;
    const dirPath = loc.pathname.replace(/\/[^/]*$/, '');
    return (loc.origin + dirPath).replace(/\/+$/, '');
  }

  function buildGalleryUrl(eventId, configBaseUrl) {
    const base = getPublicBaseUrl(configBaseUrl);
    return eventId
      ? base + '/index.html?event=' + encodeURIComponent(eventId)
      : base + '/index.html';
  }

  function buildLiveUrl(eventId, configBaseUrl) {
    const base = getPublicBaseUrl(configBaseUrl);
    return eventId
      ? base + '/live.html?event=' + encodeURIComponent(eventId)
      : base + '/live.html';
  }

  /* ---------- 3. Phone & Guest Identity Storage ---------- */

  function normalizePhone(val) {
    return String(val || '').replace(/\D/g, '');
  }

  function isValidThaiPhone(val) {
    return /^0\d{8,9}$/.test(normalizePhone(val));
  }

  function getSavedPhone() {
    return normalizePhone(localStorage.getItem(CFG.STORAGE_KEYS.PHONE) || '');
  }

  function setSavedPhone(phone) {
    const cleaned = normalizePhone(phone);
    if (cleaned) {
      localStorage.setItem(CFG.STORAGE_KEYS.PHONE, cleaned);
    }
  }

  function clearSavedPhone() {
    localStorage.removeItem(CFG.STORAGE_KEYS.PHONE);
  }

  function getOrCreateGuestId() {
    let gid = localStorage.getItem(CFG.STORAGE_KEYS.GUEST_ID);
    if (!gid) {
      const rand = Math.random().toString(36).slice(2, 10);
      gid = 'guest_' + rand + Date.now().toString(36).slice(-4);
      localStorage.setItem(CFG.STORAGE_KEYS.GUEST_ID, gid);
    }
    return gid;
  }

  function getActiveUser() {
    const phone = getSavedPhone();
    if (phone) {
      return {
        mode: 'PHONE',
        userType: 'PHONE',
        userKey: phone,
        phone: phone
      };
    }
    const gid = getOrCreateGuestId();
    return {
      mode: 'GUEST',
      userType: 'GUEST',
      userKey: gid,
      phone: ''
    };
  }

  /* ---------- 4. Guest Local History (Stars / Downloads / Searches) ---------- */

  function readJsonStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function getGuestStars(eventId) {
    if (!eventId) return [];
    return readJsonStorage(CFG.STORAGE_KEYS.GUEST_STARS_PREFIX + eventId, []);
  }

  function saveGuestStars(eventId, list) {
    if (!eventId) return;
    localStorage.setItem(CFG.STORAGE_KEYS.GUEST_STARS_PREFIX + eventId, JSON.stringify(list || []));
  }

  function clearGuestStars(eventId) {
    if (!eventId) return;
    localStorage.removeItem(CFG.STORAGE_KEYS.GUEST_STARS_PREFIX + eventId);
  }

  function getGuestDownloads(eventId) {
    if (!eventId) return [];
    return readJsonStorage(CFG.STORAGE_KEYS.GUEST_DOWNLOADS_PREFIX + eventId, []);
  }

  function addGuestDownload(eventId, item) {
    if (!eventId || !item || !item.fileId) return;
    const list = getGuestDownloads(eventId);
    list.unshift({
      fileId: item.fileId,
      fileName: item.fileName || '',
      timestamp: new Date().toISOString()
    });
    localStorage.setItem(
      CFG.STORAGE_KEYS.GUEST_DOWNLOADS_PREFIX + eventId,
      JSON.stringify(list.slice(0, 80))
    );
  }

  function getGuestSearches(eventId) {
    if (!eventId) return [];
    return readJsonStorage(CFG.STORAGE_KEYS.GUEST_SEARCHES_PREFIX + eventId, []);
  }

  function addGuestSearch(eventId, term) {
    const cleaned = String(term || '').trim();
    if (!eventId || !cleaned) return;
    const list = getGuestSearches(eventId).filter(function (x) {
      return x.term.toLowerCase() !== cleaned.toLowerCase();
    });
    list.unshift({ term: cleaned, timestamp: new Date().toISOString() });
    localStorage.setItem(
      CFG.STORAGE_KEYS.GUEST_SEARCHES_PREFIX + eventId,
      JSON.stringify(list.slice(0, 20))
    );
  }

  /* ---------- 5. UI & Format Utilities ---------- */

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatThaiDateTime(val) {
    if (!val) return '-';
    const d = new Date(val);
    if (isNaN(d.getTime())) return String(val);
    return d.toLocaleString('th-TH', {
      day: '2-digit',
      month: 'short',
      year: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function showToast(message, type, durationMs) {
    let container = document.getElementById('toastContainer');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toastContainer';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = 'toast toast-' + (type || 'info');
    toast.textContent = message;
    container.appendChild(toast);

    const ms = durationMs || 3500;
    setTimeout(function () {
      toast.classList.add('fade-out');
      setTimeout(function () {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 280);
    }, ms);
  }

  function triggerDownload(url, fileName) {
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    if (fileName) a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  return {
    get: get,
    post: post,
    getUrlEventId: getUrlEventId,
    getPublicBaseUrl: getPublicBaseUrl,
    buildGalleryUrl: buildGalleryUrl,
    buildLiveUrl: buildLiveUrl,
    normalizePhone: normalizePhone,
    isValidThaiPhone: isValidThaiPhone,
    getSavedPhone: getSavedPhone,
    setSavedPhone: setSavedPhone,
    clearSavedPhone: clearSavedPhone,
    getOrCreateGuestId: getOrCreateGuestId,
    getActiveUser: getActiveUser,
    getGuestStars: getGuestStars,
    saveGuestStars: saveGuestStars,
    clearGuestStars: clearGuestStars,
    getGuestDownloads: getGuestDownloads,
    addGuestDownload: addGuestDownload,
    getGuestSearches: getGuestSearches,
    addGuestSearch: addGuestSearch,
    escapeHtml: escapeHtml,
    formatThaiDateTime: formatThaiDateTime,
    showToast: showToast,
    triggerDownload: triggerDownload
  };
})();
