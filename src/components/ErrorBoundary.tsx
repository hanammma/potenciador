import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Error inesperado' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen constellation-sky flex items-center justify-center p-6">
          <div className="surface-card max-w-md w-full rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-xl font-bold">
              Algo interrumpió la sincronización
            </h2>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              Ocurrió un problema al guardar o leer tus datos. Tus cambios locales
              siguen respaldados en este navegador.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-semibold text-sm hover:bg-amber-400 transition-colors cursor-pointer"
            >
              Recargar aplicación
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
