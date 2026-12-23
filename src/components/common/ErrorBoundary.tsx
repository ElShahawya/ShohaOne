import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Home, WifiOff, ShieldCheck } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
  fallbackMessage?: string;
  moduleName?: string;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  isOffline: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null,
    isOffline: typeof navigator !== 'undefined' ? !navigator.onLine : false
  };

  public static getDerivedStateFromError(error: Error): Partial<State> {
    return {
      hasError: true,
      error,
      errorInfo: null,
      isOffline: typeof navigator !== 'undefined' ? !navigator.onLine : false
    };
  }

  private isChunkError(error: Error | null): boolean {
    const msg = String(error?.message || '').toLowerCase();
    return (
      msg.includes('dynamically imported module') ||
      msg.includes('loading chunk') ||
      msg.includes('chunkloaderror') ||
      msg.includes('importing a module script failed')
    );
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught an error in module:', this.props.moduleName || 'Unknown', error, errorInfo);
    this.setState({ errorInfo });
    if (typeof window !== 'undefined' && this.isChunkError(error)) {
      const key = 'shaha_eb_chunk_reload_at';
      const last = Number(sessionStorage.getItem(key) || '0');
      if (Date.now() - last > 15000) {
        sessionStorage.setItem(key, String(Date.now()));
        if ('caches' in window) {
          caches
            .keys()
            .then(keys => Promise.all(keys.map(k => caches.delete(k))))
            .finally(() => globalThis.location.reload());
        } else {
          globalThis.location.reload();
        }
      }
    }
  }

  public handleRetry = () => {
    if (typeof window !== 'undefined' && this.isChunkError(this.state.error)) {
      this.handleCleanReload();
      return;
    }
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
      isOffline: typeof navigator !== 'undefined' ? !navigator.onLine : false
    });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  public handleCleanReload = () => {
    if (typeof window === 'undefined') return;
    if ('caches' in window) {
      caches
        .keys()
        .then(keys => Promise.all(keys.map(k => caches.delete(k))))
        .finally(() => globalThis.location.reload());
    } else {
      globalThis.location.reload();
    }
  };

  public handleGoHome = () => {
    if (typeof window !== 'undefined') {
      window.location.href = window.location.pathname;
    }
  };

  public render() {
    if (this.state.hasError) {
      const offline = this.state.isOffline;
      const isChunk = this.isChunkError(this.state.error);

      return (
        <div
          dir="rtl"
          role="alert"
          className="my-6 p-6 sm:p-8 rounded-3xl liquid-glass-panel border border-emerald-500/20 dark:border-emerald-500/25 shadow-2xl text-center max-w-xl mx-auto space-y-5 select-none animate-fade-in"
        >
          <div
            className={`w-16 h-16 mx-auto rounded-2xl flex items-center justify-center shadow-inner ${
              offline
                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
            }`}
          >
            {offline ? <WifiOff className="w-8 h-8" /> : <AlertTriangle className="w-8 h-8" />}
          </div>

          <div className="space-y-2">
            <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
              {offline
                ? 'انقطع الاتصال بالإنترنت مؤقتاً'
                : isChunk
                ? 'يتوفر تحديث جديد للمنصة'
                : this.props.fallbackTitle || 'حدث خطأ مؤقت في تحميل هذا القسم'}
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed font-semibold max-w-md mx-auto">
              {offline
                ? 'تأكد من اتصالك بالشبكة ثم اضغط إعادة المحاولة؛ بياناتك المحلية محفوظة بأمان.'
                : isChunk
                ? 'تم تحديث ملفات شها ون لتحسين الأداء. اضغط تحديث الصفحة لتحميل أحدث نسخة بسلاسة.'
                : this.props.fallbackMessage ||
                  'نعتذر عن هذا العطل المؤقت. تم عزل المشكلة تلقائياً لحماية باقي خدمات شها ون.'}
            </p>
          </div>

          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 px-3 py-1.5 rounded-full border border-emerald-500/20">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>
              {this.props.moduleName ? `تم عزل القسم: ${this.props.moduleName}` : 'حماية العزل التلقائي نشطة'}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={this.handleRetry}
              className="px-5 py-2.5 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white font-black text-xs flex items-center gap-2 shadow-md active:scale-95 transition-all cursor-pointer min-h-[44px]"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{isChunk ? 'تحديث المنصة الآن' : 'إعادة المحاولة'}</span>
            </button>

            <button
              type="button"
              onClick={this.handleGoHome}
              className="px-4 py-2.5 rounded-2xl bg-white/80 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-black text-xs flex items-center gap-2 border border-slate-200/80 dark:border-slate-700 active:scale-95 transition-all cursor-pointer min-h-[44px]"
            >
              <Home className="w-4 h-4" />
              <span>العودة للرئيسية</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
