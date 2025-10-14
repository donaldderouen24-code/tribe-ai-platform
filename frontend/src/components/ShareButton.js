import React from 'react';
import { Share2, Download } from 'lucide-react';
import { Button } from './ui/button';
import { canShare } from '../utils/shareUtils';

/**
 * ShareButton Component
 * Displays appropriate icon based on device capabilities
 * 
 * @param {Object} props
 * @param {Function} props.onClick - Click handler for share action
 * @param {boolean} props.disabled - Whether button is disabled
 * @param {string} props.className - Additional CSS classes
 * @param {string} props.label - Button label text
 * @param {string} props.variant - Button variant
 * @param {string} props.size - Button size
 */
const ShareButton = ({ 
  onClick, 
  disabled = false, 
  className = '', 
  label,
  variant = 'outline',
  size = 'default'
}) => {
  const shareSupported = canShare();
  
  return (
    <Button
      onClick={onClick}
      disabled={disabled}
      variant={variant}
      size={size}
      className={className}
    >
      {shareSupported ? (
        <>
          <Share2 className="w-4 h-4 mr-2" />
          {label || 'Share'}
        </>
      ) : (
        <>
          <Download className="w-4 h-4 mr-2" />
          {label || 'Download'}
        </>
      )}
    </Button>
  );
};

export default ShareButton;
