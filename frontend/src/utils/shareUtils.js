/**
 * Web Share API Utility
 * Provides native sharing functionality for mobile devices with fallback to download
 */

import { toast } from 'sonner';

/**
 * Check if Web Share API is supported
 */
export const canShare = () => {
  return typeof navigator.share !== 'undefined';
};

/**
 * Check if Web Share API supports files
 */
export const canShareFiles = () => {
  return canShare() && navigator.canShare && typeof navigator.canShare === 'function';
};

/**
 * Share a file (image, document, video, etc.)
 * @param {Object} options - Share options
 * @param {string} options.title - Title of the share
 * @param {string} options.text - Description text
 * @param {Blob} options.file - File blob to share
 * @param {string} options.fileName - Name of the file
 * @param {Function} options.onFallback - Fallback function if sharing not supported
 */
export const shareFile = async ({ title, text, file, fileName, onFallback }) => {
  // Convert Blob to File object for sharing
  const fileToShare = new File([file], fileName, { type: file.type });
  
  // Check if file sharing is supported
  if (canShareFiles()) {
    try {
      const shareData = {
        title: title,
        text: text,
        files: [fileToShare]
      };
      
      // Check if this specific file can be shared
      if (navigator.canShare(shareData)) {
        await navigator.share(shareData);
        toast.success('Shared successfully!');
        return true;
      } else {
        toast.info('Sharing this file type is not supported. Downloading instead...');
        if (onFallback) onFallback();
        return false;
      }
    } catch (error) {
      // User cancelled or error occurred
      if (error.name !== 'AbortError') {
        console.error('Share failed:', error);
        toast.error('Failed to share. Downloading instead...');
        if (onFallback) onFallback();
      }
      return false;
    }
  } else {
    // Fallback to download
    toast.info('Sharing not supported on this device. Downloading instead...');
    if (onFallback) onFallback();
    return false;
  }
};

/**
 * Share text/link only (no files)
 * @param {Object} options - Share options
 * @param {string} options.title - Title of the share
 * @param {string} options.text - Text to share
 * @param {string} options.url - Optional URL to share
 */
export const shareText = async ({ title, text, url }) => {
  if (canShare()) {
    try {
      const shareData = {
        title: title,
        text: text
      };
      
      if (url) {
        shareData.url = url;
      }
      
      await navigator.share(shareData);
      toast.success('Shared successfully!');
      return true;
    } catch (error) {
      if (error.name !== 'AbortError') {
        console.error('Share failed:', error);
        toast.error('Failed to share');
      }
      return false;
    }
  } else {
    // Fallback: copy to clipboard
    try {
      await navigator.clipboard.writeText(text + (url ? '\n' + url : ''));
      toast.success('Copied to clipboard!');
      return true;
    } catch {
      toast.error('Sharing not supported on this device');
      return false;
    }
  }
};

/**
 * Share an image from canvas
 * @param {HTMLCanvasElement} canvas - Canvas element
 * @param {string} fileName - Name for the file
 * @param {string} title - Title of the share
 * @param {Function} onFallback - Fallback download function
 */
export const shareCanvasImage = async (canvas, fileName, title, onFallback) => {
  return new Promise((resolve) => {
    canvas.toBlob(async (blob) => {
      if (blob) {
        const result = await shareFile({
          title: title,
          text: `Check out my artwork created with Tribe Studio!`,
          file: blob,
          fileName: fileName,
          onFallback: onFallback
        });
        resolve(result);
      } else {
        toast.error('Failed to create image');
        resolve(false);
      }
    }, 'image/png');
  });
};

/**
 * Share a base64 encoded image
 * @param {string} base64Data - Base64 image data
 * @param {string} fileName - Name for the file
 * @param {string} title - Title of the share
 * @param {string} description - Description text
 * @param {Function} onFallback - Fallback download function
 */
export const shareBase64Image = async (base64Data, fileName, title, description, onFallback) => {
  try {
    // Convert base64 to blob
    const response = await fetch(`data:image/png;base64,${base64Data}`);
    const blob = await response.blob();
    
    return await shareFile({
      title: title,
      text: description,
      file: blob,
      fileName: fileName,
      onFallback: onFallback
    });
  } catch (error) {
    console.error('Failed to convert image:', error);
    toast.error('Failed to prepare image for sharing');
    return false;
  }
};

/**
 * Download file as fallback
 * @param {Blob} blob - File blob
 * @param {string} fileName - Name for the file
 */
export const downloadFile = (blob, fileName) => {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
  toast.success('Downloaded successfully!');
};
