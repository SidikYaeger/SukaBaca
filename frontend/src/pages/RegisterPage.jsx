import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, User, ArrowRight, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button, Card, Input } from '../components/common/UIPrimitives';

export default function RegisterPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const navigate = useNavigate();
  const { register } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (password !== confirmPassword) {
      setErrorMessage('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    if (password.length < 5) {
      setErrorMessage('Kata sandi minimal harus 5 karakter.');
      return;
    }

    setLoading(true);
    try {
      await register(username.trim(), password);
      navigate('/upload', { replace: true });
    } catch (err) {
      setErrorMessage(err.message || 'Pendaftaran gagal. Silakan coba username lain.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col justify-center items-center px-4 py-12">
      <Card data-book-safe-zone variant="elevated" className="w-full max-w-md p-7 sm:p-9 space-y-6">
        <div className="space-y-1.5 text-center">
          <h1 className="text-2xl font-extrabold text-academic-heading tracking-tight">
            Daftar Akun Baru
          </h1>
          <p className="text-xs text-academic-muted">
            Buat akun gratis untuk mengunggah jurnal dan membuat ringkasan AI.
          </p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2"
          >
            <AlertCircle size={15} className="shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="register-username" className="block text-xs font-semibold text-academic-heading">
              Username
            </label>
            <Input
              id="register-username"
              name="username"
              type="text"
              autoComplete="username"
              spellCheck={false}
              required
              icon={User}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Pilih username Anda…"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="register-password" className="block text-xs font-semibold text-academic-heading">
              Kata Sandi
            </label>
            <Input
              id="register-password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              icon={Lock}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 5 karakter…"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="register-confirm-password"
              className="block text-xs font-semibold text-academic-heading"
            >
              Konfirmasi Kata Sandi
            </label>
            <Input
              id="register-confirm-password"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              required
              icon={Lock}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Ulangi kata sandi…"
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            size="md"
            loading={loading}
            className="w-full mt-2"
          >
            <span>{loading ? 'Mendaftarkan…' : 'Daftar Sekarang'}</span>
            {!loading && <ArrowRight size={15} aria-hidden="true" />}
          </Button>
        </form>

        <div className="pt-4 border-t border-academic-border text-center text-xs text-academic-muted">
          Sudah memiliki akun?{' '}
          <Link to="/login" className="text-academic-primary font-semibold hover:underline">
            Masuk
          </Link>
        </div>
      </Card>
    </div>
  );
}
