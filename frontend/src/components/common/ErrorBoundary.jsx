import React from 'react';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';
import { Button, Card } from './UIPrimitives';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || '',
    };
  }

  handleReload = () => {
    window.location.reload();
  };

  handleGoHome = () => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.assign('/home');
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex-1 flex items-center justify-center px-4 py-16">
          <Card variant="elevated" className="max-w-md w-full p-7 sm:p-8 text-center space-y-4">
            <div className="mx-auto w-12 h-12 rounded-xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center">
              <AlertTriangle size={22} aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-lg font-extrabold text-academic-heading tracking-tight">
                Terjadi kesalahan tampilan
              </h1>
              <p className="text-xs sm:text-sm text-academic-muted leading-relaxed">
                Halaman mengalami gangguan saat dirender. Silakan muat ulang atau kembali ke beranda.
              </p>
            </div>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
              <Button variant="primary" size="sm" icon={RotateCcw} onClick={this.handleReload}>
                Muat Ulang Halaman
              </Button>
              <Button variant="secondary" size="sm" icon={Home} onClick={this.handleGoHome}>
                Kembali ke Beranda
              </Button>
            </div>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}
