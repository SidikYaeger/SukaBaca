import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { X, Check, Crown, Sparkles, CheckCircle2, BookOpen } from 'lucide-react';
import { useSubscription } from '../context/SubscriptionContext';
import { Badge, Button } from './common/UIPrimitives';

let cachedDisplayTransitionSupport;
function canTransitionDisplay() {
  if (cachedDisplayTransitionSupport !== undefined) return cachedDisplayTransitionSupport;
  if (
    typeof window === 'undefined' ||
    !window.CSS?.supports?.('transition-behavior', 'allow-discrete') ||
    !document.body
  ) {
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = 'none';
  cachedDisplayTransitionSupport = getComputedStyle(probe).display === 'block';
  probe.remove();
  return cachedDisplayTransitionSupport;
}

function supportsTopLayerExit() {
  return (
    typeof window !== 'undefined' &&
    window.CSS?.supports?.('overlay', 'auto') &&
    canTransitionDisplay()
  );
}

const FREE_FEATURES = [
  'Akses pencarian repositori publikasi ilmiah',
  '5 ringkasan AI per hari',
  'Baca abstrak dan pratinjau naskah',
  'Simpan jurnal & lacak riwayat baca',
  'Ekspor ringkasan format PDF',
];

const PRO_FEATURES = [
  'Ringkasan AI tanpa batas per hari',
  'Unduhan naskah penuh tanpa batas',
  'Sintesis literatur lebih mendalam',
  'Ekspor ringkasan format PDF resmi',
  'Prioritas pemrosesan antrean ringkasan AI',
];

export default function UpgradeModal({ onClose }) {
  const { isPro, upgradePlan, cancelPlan } = useSubscription();
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const dialogRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const titleId = useId();

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const closeAnimated = useCallback(async () => {
    const dialog = dialogRef.current;
    if (!dialog || !dialog.open) return;

    if (!supportsTopLayerExit()) {
      if (dialog.hasAttribute('data-closing')) return;
      dialog.setAttribute('data-closing', '');
      const animations = dialog.getAnimations({ subtree: true });
      if (animations.length > 0) {
        await Promise.race([
          Promise.allSettled(animations.map((a) => a.finished)),
          new Promise((r) => setTimeout(r, 2000)),
        ]);
      }
      if (!dialog.hasAttribute('data-closing')) return;
      dialog.removeAttribute('data-closing');
    }

    dialog.close();
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    let active = true;
    dialog.removeAttribute('data-closing');
    if (!dialog.open) {
      dialog.showModal();
    }

    const handleNativeClose = () => {
      if (!active || dialog.open) return;
      onCloseRef.current?.();
    };
    const handleCancel = (event) => {
      event.preventDefault();
      closeAnimated();
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeAnimated();
      }
    };
    dialog.addEventListener('close', handleNativeClose);
    dialog.addEventListener('cancel', handleCancel);
    window.addEventListener('keydown', handleKeyDown);

    let removeFallback = null;
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const isOutside = (e) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      const onPointerDown = (e) => {
        pressedOutside = isOutside(e);
      };
      const onPointerUp = (e) => {
        if (pressedOutside && isOutside(e)) {
          closeAnimated();
        }
      };
      dialog.addEventListener('pointerdown', onPointerDown);
      dialog.addEventListener('pointerup', onPointerUp);
      removeFallback = () => {
        dialog.removeEventListener('pointerdown', onPointerDown);
        dialog.removeEventListener('pointerup', onPointerUp);
      };
    }

    return () => {
      active = false;
      dialog.removeEventListener('close', handleNativeClose);
      dialog.removeEventListener('cancel', handleCancel);
      window.removeEventListener('keydown', handleKeyDown);
      removeFallback?.();
    };
  }, [closeAnimated]);

  const handleUpgrade = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const result = await upgradePlan('pro');
      if (result?.checkoutUrl) {
        window.location.href = result.checkoutUrl;
        return;
      }
      setSuccessMsg('Paket Ultra Academic Pro berhasil diaktifkan!');
      setTimeout(() => {
        closeAnimated();
      }, 1200);
    } catch (err) {
      setErrorMsg(err.message || 'Gagal memulai pembayaran Stripe.');
      setLoading(false);
    }
  };

  const handleCancel = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      await cancelPlan();
      setSuccessMsg('Langganan telah dibatalkan kembali ke Free Access.');
      setTimeout(() => {
        closeAnimated();
      }, 1200);
    } catch (err) {
      setErrorMsg(err.message || 'Gagal membatalkan paket.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="editorial-dialog w-[calc(100%-1.5rem)] max-w-3xl"
      {...{ closedby: 'any' }}
    >
      <div className="bg-academic-elevated border border-academic-border rounded-2xl shadow-soft-modal p-6 sm:p-8 space-y-6 relative text-academic-body">
        {/* Close Button */}
        <button
          type="button"
          onClick={closeAnimated}
          className="absolute top-4 right-4 sm:top-5 sm:right-5 p-1.5 rounded-lg border border-academic-border bg-academic-elevated text-academic-muted hover:text-academic-heading hover:bg-academic-canvas cursor-pointer transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academic-primary/35"
          title="Tutup Modal"
          aria-label="Tutup Modal"
        >
          <X size={16} aria-hidden="true" />
        </button>

        {/* Modal Header */}
        <div className="space-y-2 pr-8">
          <Badge variant="pro">
            <Crown size={12} aria-hidden="true" />
            <span>Paket &amp; Kuota Riset</span>
          </Badge>
          <h2 id={titleId} className="text-xl sm:text-2xl font-extrabold text-academic-heading tracking-tight">
            Pilih Paket Riset Anda
          </h2>
          <p className="text-xs sm:text-sm text-academic-muted">
            Bandingkan kuota ringkasan AI dan akses unduhan naskah penuh untuk kebutuhan akademik Anda.
          </p>
        </div>

        {/* Status Alerts */}
        {errorMsg && (
          <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
            {errorMsg}
          </div>
        )}
        {successMsg && (
          <div
            aria-live="polite"
            className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs flex items-center gap-2"
          >
            <CheckCircle2 size={14} className="shrink-0" aria-hidden="true" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Two-Column Plan Comparison */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
          {/* Free Tier Card */}
          <div className="p-5 sm:p-6 rounded-xl bg-academic-canvas border border-academic-border flex flex-col">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-9 h-9 rounded-lg bg-academic-elevated border border-academic-border flex items-center justify-center text-academic-heading shadow-soft-xs">
                  <BookOpen size={18} aria-hidden="true" />
                </div>
                {!isPro && <Badge variant="brand">Paket Aktif</Badge>}
              </div>

              <div>
                <h3 className="text-xl font-extrabold text-academic-heading tracking-tight">Free</h3>
                <p className="text-xs text-academic-muted mt-0.5">Untuk eksplorasi riset harian</p>
              </div>

              <div>
                <div className="text-2xl font-extrabold text-academic-heading font-sans">
                  Rp 0
                </div>
                <p className="text-[11px] text-academic-muted mt-1">
                  Gratis untuk seluruh mahasiswa &amp; akademisi
                </p>
              </div>

              {!isPro ? (
                <Button variant="secondary" size="sm" disabled className="w-full cursor-default">
                  Paket Saat Ini
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  loading={loading}
                  onClick={handleCancel}
                  className="w-full"
                >
                  {loading ? 'Memproses…' : 'Kembali ke Free'}
                </Button>
              )}
            </div>

            <div className="border-t border-academic-border my-5" />

            <ul className="space-y-2.5 text-xs text-academic-body">
              {FREE_FEATURES.map((feature) => (
                <li key={feature} className="flex items-start gap-2">
                  <Check size={14} className="text-academic-primary shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Pro Tier Card */}
          <div className="p-5 sm:p-6 rounded-xl bg-academic-elevated border border-academic-primary/40 shadow-soft-card flex flex-col">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-9 h-9 rounded-lg bg-academic-accentSoft text-academic-accent flex items-center justify-center">
                  <Crown size={18} aria-hidden="true" />
                </div>
                <Badge variant={isPro ? 'brand' : 'pro'}>
                  {isPro ? 'Paket Aktif' : 'Rekomendasi'}
                </Badge>
              </div>

              <div>
                <h3 className="text-xl font-extrabold text-academic-heading tracking-tight">Pro</h3>
                <p className="text-xs text-academic-muted mt-0.5">Untuk riset intensif tanpa batas</p>
              </div>

              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-sans text-academic-dim line-through">
                    Rp 74.999
                  </span>
                  <Badge variant="pro">Hemat 53%</Badge>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="text-2xl font-extrabold text-academic-heading font-sans">
                    Rp 34.999
                  </span>
                  <span className="text-xs text-academic-muted font-sans">/bulan</span>
                </div>
                <p className="text-[11px] text-academic-muted mt-1">
                  Harga promo aktivasi Ultra Academic Pro
                </p>
                <p className="text-[10px] text-academic-dim mt-0.5">*harga belum termasuk pajak</p>
              </div>

              {!isPro ? (
                <Button
                  variant="primary"
                  size="sm"
                  icon={Sparkles}
                  loading={loading}
                  onClick={handleUpgrade}
                  className="w-full"
                >
                  {loading ? 'Mengaktifkan…' : 'Aktifkan Pro'}
                </Button>
              ) : (
                <Button
                  variant="danger"
                  size="sm"
                  loading={loading}
                  onClick={handleCancel}
                  className="w-full"
                >
                  {loading ? 'Membatalkan…' : 'Batalkan Langganan Pro'}
                </Button>
              )}
            </div>

            <div className="border-t border-academic-border my-5" />

            <div className="space-y-2.5 text-xs text-academic-body">
              <p className="font-bold text-academic-heading">Semua di Free, ditambah:</p>
              <ul className="space-y-2.5">
                {PRO_FEATURES.map((feature) => (
                  <li key={feature} className="flex items-start gap-2">
                    <Check size={14} className="text-academic-primary shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </dialog>
  );
}
