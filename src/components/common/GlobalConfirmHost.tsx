import React, { useEffect, useState, useCallback } from 'react';
import { ConfirmDialog } from './ConfirmDialog';
import type { InternalConfirmPayload } from '../../lib/notify';

/**
 * Global Liquid Glass confirmation host mounted once at root level.
 * Queues and resolves `requestConfirm(...)` promises from any component or context.
 */
export const GlobalConfirmHost: React.FC = () => {
  const [queue, setQueue] = useState<InternalConfirmPayload[]>([]);

  useEffect(() => {
    const onRequest = (event: Event) => {
      const payload = (event as CustomEvent<InternalConfirmPayload>).detail;
      if (!payload || typeof payload.resolve !== 'function') return;
      setQueue(prev => [...prev, payload]);
    };
    window.addEventListener('shaha_confirm_request', onRequest);
    return () => window.removeEventListener('shaha_confirm_request', onRequest);
  }, []);

  const current = queue[0] || null;

  const settleCurrent = useCallback((accepted: boolean) => {
    setQueue(prev => {
      if (prev.length === 0) return prev;
      const [head, ...rest] = prev;
      try {
        head.resolve(accepted);
      } catch {}
      return rest;
    });
  }, []);

  return (
    <ConfirmDialog
      isOpen={Boolean(current)}
      title={current?.title || 'تأكيد العملية'}
      description={current?.description || ''}
      confirmLabel={current?.confirmLabel || 'تأكيد'}
      cancelLabel={current?.cancelLabel || 'إلغاء'}
      variant={current?.variant || 'danger'}
      onConfirm={() => settleCurrent(true)}
      onCancel={() => settleCurrent(false)}
    />
  );
};
