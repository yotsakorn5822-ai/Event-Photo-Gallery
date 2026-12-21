/**
 * ============================================================================
 * LIVE EVENT PHOTO GALLERY — GLOBAL CONFIGURATION
 * แก้ไขเฉพาะไฟล์นี้เมื่อเปลี่ยนลิงก์ Apps Script หรือปรับค่ารีเฟรชเริ่มต้น
 * ============================================================================
 */

window.APP_CONFIG = {
  // 👇 วางลิงก์ Web App URL ที่ได้จากการ Deploy Google Apps Script ตรงนี้
  API_URL: 'https://script.google.com/macros/s/AKfycbxtL-QXhUtBtxkdAwUu2i3U2Ld-JEhSgCt5H6CUbpPX23PCm1I8SxQVruiC7PVnVdT1/exec',

  // ค่าเริ่มต้นกรณีโหลดจาก Google Sheets ยังไม่เสร็จ
  DEFAULT_SITE_TITLE: 'Live Event Photo Gallery',
  DEFAULT_SLIDE_INTERVAL_MS: 6000,
  DEFAULT_HEART_POLL_MS: 4000,
  DEFAULT_PHOTO_SYNC_MS: 30000,

  // ข้อความแจ้งความเป็นส่วนตัวหน้ากรอกเบอร์โทร
  PRIVACY_NOTICE:
    'เว็บไม่ได้เก็บข้อมูลไปทำอื่นใดทั้งสิ้น เก็บไว้สำหรับ Log in เพื่อเก็บข้อมูลการใช้งานของลูกค้า เช่น ภาพที่กดดาวไว้ หรือประวัติการดาวน์โหลดหรือค้นหา',

  // คีย์สำหรับบันทึกข้อมูลใน localStorage
  STORAGE_KEYS: {
    PHONE: 'evgal_user_phone',
    GUEST_ID: 'evgal_guest_id',
    GUEST_STARS_PREFIX: 'evgal_guest_stars_',
    GUEST_DOWNLOADS_PREFIX: 'evgal_guest_downloads_',
    GUEST_SEARCHES_PREFIX: 'evgal_guest_searches_',
    ADMIN_TOKEN: 'evgal_admin_token',
    ADMIN_SESSION: 'evgal_admin_session'
  },

  isConfigured: function () {
    return (
      typeof this.API_URL === 'string' &&
      this.API_URL.startsWith('https://script.google.com/macros/s/')
    );
  }
};
