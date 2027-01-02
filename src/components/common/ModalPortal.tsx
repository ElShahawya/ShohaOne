import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';

let activeModalCount = 0;
let previousBodyOverflow = '';

interface ModalPortalProps {
  isOpen?: boolean;
  onClose?: () => void;
  lockScroll?: boolean;
  zIndexClass?: string;
  children: React.ReactNode;
}

/**
 * Renders dialogs, modals, and bottom-sheets directly into document.body via React Portal.
 * Prevents ancestor CSS transforms, animations, or overflow containers from trapping
 * position:fixed overlays below the active viewport.
 */
export const ModalPortal: React.FC<ModalPortalProps> = ({
  isOpen = true,
  onClose,
  lockScroll = true,
  zIndexClass,
  children
}) => {
  useEffect(() => {
    if (!isOpen || !lockScroll || typeof document === 'undefined') return;
    if (activeModalCount === 0) {
      previousBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    activeModalCount += 1;

    return () => {
      activeModalCount = Math.max(0, activeModalCount - 1);
      if (activeModalCount === 0) {
        document.body.style.overflow = previousBodyOverflow;
      }
    };
  }, [isOpen, lockScroll]);

  useEffect(() => {
    if (!isOpen || !onClose || typeof window === 'undefined') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const content = zIndexClass ? (
    <div className={`fixed inset-0 ${zIndexClass}`}>{children}</div>
  ) : (
    children
  );

  return createPortal(content, document.body);
};
