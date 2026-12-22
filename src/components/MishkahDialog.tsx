'use client';

import React, { useEffect, useRef } from 'react';
import { useFocusTrap } from '@/lib/useFocusTrap';

interface MishkahDialogProps {
  open: boolean;
  onClose?: () => void;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  className?: string;
  children: React.ReactNode;
}

/**
 * Accessible dialog primitive combining keyboard Tab focus-trapping,
 * Escape-to-close handling, focus restoration, and background inert management.
 */
export function MishkahDialog({
  open,
  onClose,
  ariaLabel,
  ariaLabelledBy,
  className = '',
  children,
}: MishkahDialogProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  useFocusTrap(ref, open, onClose);

  useEffect(() => {
    if (!open || typeof document === 'undefined') return;
    const shell = document.getElementById('mishkah-workspace-shell');
    if (!shell) return;
    const hadInert = shell.hasAttribute('inert');
    shell.setAttribute('inert', '');
    return () => {
      if (!hadInert) shell.removeAttribute('inert');
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      className={className}
    >
      {children}
    </div>
  );
}
