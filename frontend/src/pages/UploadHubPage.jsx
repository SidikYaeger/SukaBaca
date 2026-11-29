import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Upload, Search, Crown, History, ArrowUpRight, CheckCircle2, AlertCircle } from 'lucide-react';
import UpgradeModal from '../components/UpgradeModal';
import ScatteredBooksStack3D from '../components/upload/ScatteredBooksStack3D';
import { useAuth } from '../context/AuthContext';
import { useSubscription } from '../context/SubscriptionContext';
import { Badge, Button, Card } from '../components/common/UIPrimitives';

export default function UploadHubPage() {
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [checkoutBanner, setCheckoutBanner] = useState(null);
  const handledCheckoutRef = useRef('');
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const { subscription, remainingQuota, isPro, confirmCheckout, refreshSubscription } = useSubscription();

  useEffect(() => {
    const checkoutStatus = searchParams.get('checkout');
    const sessionId = searchParams.get('session_id');
    if (!checkoutStatus) return;

    const dedupeKey = `${checkoutStatus}:${sessionId || ''}`;
    if (handledCheckoutRef.current === dedupeKey) return;
    handledCheckoutRef.current = dedupeKey;

    if (checkoutStatus === 'success') {
      const verify = async () => {
        try {
          if (sessionId) {
            await confirmCheckout(sessionId);
          } else {
            await refreshSubscription();
          }
          setCheckoutBanner({
            type: 'success',
            message: 'Pembayaran berhasil! Paket Ultra Academic Pro kini aktif pada akun Anda.',
          });
        } catch (err) {
          setCheckoutBanner({
            type: 'error',
            message: err.message || 'Gagal memverifikasi pembayaran Stripe. Silakan muat ulang halaman.',
          });
        } finally {
          setSearchParams({}, { replace: true });
        }
      };
      verify();
    } else if (checkoutStatus === 'cancel') {
      setCheckoutBanner({
        type: 'info',
        message: 'Pembayaran Stripe dibatalkan. Anda masih menggunakan paket saat ini.',
      });
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, confirmCheckout, refreshSubscription]);

  return (
    <>
      <div className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-8">
        {checkoutBanner && (
          <div
            role={checkoutBanner.type === 'error' ? 'alert' : 'status'}
            className={`p-4 rounded-xl border text-xs flex items-center justify-between gap-3 ${
              checkoutBanner.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : checkoutBanner.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-700'
                : 'bg-academic-elevated border-academic-border text-academic-body'
            }`}
          >
            <div className="flex items-center gap-2">
              {checkoutBanner.type === 'success' ? (
                <CheckCircle2 size={16} className="shrink-0" aria-hidden="true" />
              ) : (
                <AlertCircle size={16} className="shrink-0" aria-hidden="true" />
              )}
              <span className="font-medium">{checkoutBanner.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setCheckoutBanner(null)}
              className="text-xs font-semibold underline cursor-pointer shrink-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academic-primary/35"
            >
              Tutup
            </button>
          </div>
        )}

        {/* Scholar Welcome & Subscription Banner */}
        <Card
          variant="elevated"
          className="p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6"
        >
          <div className="space-y-2">
            <Badge variant="brand">Dashboard Peneliti</Badge>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-academic-heading tracking-tight">
              Selamat Datang, {user || 'Peneliti'}
            </h1>
            <p className="text-xs sm:text-sm text-academic-muted">
              Kelola publikasi ilmiah, pantau kuota ringkasan AI, dan lanjutkan riset Anda.
            </p>
          </div>

          {/* Subscription Status Card */}
          <div className="p-4 rounded-xl bg-academic-canvas border border-academic-border min-w-[260px] w-full md:w-auto space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-academic-muted">Paket Aktif</span>
              <span className="text-xs font-bold text-academic-heading flex items-center gap-1.5">
                <Crown
                  size={13}
                  className={isPro ? 'text-academic-accent' : 'text-academic-muted'}
                  aria-hidden="true"
                />
                {subscription.plan}
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-academic-muted">Kuota Harian</span>
              <Badge variant={isPro ? 'pro' : 'brand'} className="font-sans">
                {isPro ? 'Unlimited' : `${remainingQuota} Tersisa`}
              </Badge>
            </div>

            <Button
              variant={isPro ? 'secondary' : 'primary'}
              size="sm"
              className="w-full"
              onClick={() => setShowUpgradeModal(true)}
            >
              {isPro ? 'Kelola Paket' : 'Upgrade ke Pro'}
            </Button>
          </div>
        </Card>

        {/* Action Hub Cards */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <Link to="/upload-form" className="block group rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academic-primary/35">
            <Card variant="interactive" className="p-6 h-full flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="w-11 h-11 rounded-xl bg-academic-primarySoft text-academic-primary flex items-center justify-center">
                  <Upload size={20} aria-hidden="true" />
                </div>
                <h2 className="text-lg font-bold text-academic-heading group-hover:text-academic-primary transition-colors duration-150">
                  Unggah Jurnal Baru
                </h2>
                <p className="text-xs sm:text-sm text-academic-muted leading-relaxed">
                  Publikasikan naskah riset dalam format PDF atau DOCX ke repositori SukaBaca.
                </p>
              </div>
              <div className="pt-4 border-t border-academic-border flex items-center justify-between text-xs font-semibold text-academic-primary">
                <span>Mulai Unggah</span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </div>
            </Card>
          </Link>

          <Link to="/search" className="block group rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academic-primary/35">
            <Card variant="interactive" className="p-6 h-full flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="w-11 h-11 rounded-xl bg-academic-accentSoft text-academic-accent flex items-center justify-center">
                  <Search size={20} aria-hidden="true" />
                </div>
                <h2 className="text-lg font-bold text-academic-heading group-hover:text-academic-primary transition-colors duration-150">
                  Jelajahi Repositori
                </h2>
                <p className="text-xs sm:text-sm text-academic-muted leading-relaxed">
                  Temukan publikasi ilmiah dengan pencarian cerdas, filter tahun, dan peringkat ulasan.
                </p>
              </div>
              <div className="pt-4 border-t border-academic-border flex items-center justify-between text-xs font-semibold text-academic-primary">
                <span>Cari Publikasi</span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </div>
            </Card>
          </Link>

          <Link to="/history" className="block group rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academic-primary/35">
            <Card variant="interactive" className="p-6 h-full flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="w-11 h-11 rounded-xl bg-academic-subtle text-academic-heading flex items-center justify-center">
                  <History size={20} aria-hidden="true" />
                </div>
                <h2 className="text-lg font-bold text-academic-heading group-hover:text-academic-primary transition-colors duration-150">
                  Riwayat &amp; Tersimpan
                </h2>
                <p className="text-xs sm:text-sm text-academic-muted leading-relaxed">
                  Akses cepat daftar artikel yang pernah Anda baca atau tandai sebagai referensi penting.
                </p>
              </div>
              <div className="pt-4 border-t border-academic-border flex items-center justify-between text-xs font-semibold text-academic-primary">
                <span>Buka Arsip</span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </div>
            </Card>
          </Link>
        </section>

        <ScatteredBooksStack3D />
      </div>

      {showUpgradeModal && <UpgradeModal onClose={() => setShowUpgradeModal(false)} />}
    </>
  );
}
