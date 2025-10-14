// Mobile utilities for Tribe AI

// Web Share API - Share content from the app
export const shareContent = async (title, text, url = null, files = null) => {
  if (!navigator.share) {
    // Fallback for browsers that don't support Web Share API
    if (navigator.clipboard && text) {
      await navigator.clipboard.writeText(text);
      return { success: true, method: 'clipboard', message: 'Copied to clipboard!' };
    }
    return { success: false, message: 'Sharing not supported on this device' };
  }

  try {
    const shareData = { title, text };
    if (url) shareData.url = url;
    if (files) shareData.files = files;

    await navigator.share(shareData);
    return { success: true, method: 'share', message: 'Shared successfully!' };
  } catch (error) {
    if (error.name === 'AbortError') {
      return { success: false, message: 'Share cancelled' };
    }
    return { success: false, message: 'Failed to share' };
  }
};

// Haptic Feedback - Vibrate on interactions
export const hapticFeedback = (type = 'light') => {
  if (!navigator.vibrate) return;

  const patterns = {
    light: 10,
    medium: 20,
    heavy: 30,
    success: [10, 50, 10],
    error: [50, 100, 50],
    warning: [30, 50, 30]
  };

  navigator.vibrate(patterns[type] || patterns.light);
};

// Check if running as PWA
export const isPWA = () => {
  return window.matchMedia('(display-mode: standalone)').matches ||
         window.navigator.standalone === true;
};

// Check if mobile device
export const isMobile = () => {
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
};

// Get device type
export const getDeviceType = () => {
  const ua = navigator.userAgent;
  if (/iPad/.test(ua)) return 'iPad';
  if (/iPhone/.test(ua)) return 'iPhone';
  if (/Android/.test(ua)) return 'Android';
  return 'Desktop';
};

// Prevent pull-to-refresh on mobile (optional)
export const preventPullToRefresh = () => {
  let touchStartY = 0;
  
  document.addEventListener('touchstart', (e) => {
    touchStartY = e.touches[0].clientY;
  }, { passive: false });

  document.addEventListener('touchmove', (e) => {
    const touchY = e.touches[0].clientY;
    const touchDelta = touchY - touchStartY;
    
    if (touchDelta > 0 && window.scrollY === 0) {
      e.preventDefault();
    }
  }, { passive: false });
};

// Request notification permission
export const requestNotificationPermission = async () => {
  if (!('Notification' in window)) {
    return { success: false, message: 'Notifications not supported' };
  }

  if (Notification.permission === 'granted') {
    return { success: true, message: 'Already granted' };
  }

  if (Notification.permission !== 'denied') {
    const permission = await Notification.requestPermission();
    return { 
      success: permission === 'granted',
      message: permission === 'granted' ? 'Permission granted' : 'Permission denied'
    };
  }

  return { success: false, message: 'Permission denied' };
};

export default {
  shareContent,
  hapticFeedback,
  isPWA,
  isMobile,
  getDeviceType,
  preventPullToRefresh,
  requestNotificationPermission
};
