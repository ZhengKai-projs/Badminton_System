'use client';

import { createContext, useContext, useState, useCallback } from 'react';

interface ToastMsg { id: number; text: string; type: 'success' | 'error' | 'info'; }
interface ToastCtx { toast: (text: string, type?: ToastMsg['type']) => void; }

const Ctx = createContext<ToastCtx>({ toast: () => {} });

export function useToast() { return useContext(Ctx); }

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastMsg[]>([]);

  const toast = useCallback((text: string, type: ToastMsg['type'] = 'success') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, text, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3000);
  }, []);

  const icon = (t: ToastMsg['type']) => t === 'success' ? '✓' : t === 'error' ? '✕' : 'ℹ';

  return (
    <Ctx.Provider value={{ toast }}>
      {children}
      <div className="toast-container">
        {toasts.map(t => (
          <div key={t.id} className={`toast ${t.type}`}>
            {icon(t.type)} {t.text}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
