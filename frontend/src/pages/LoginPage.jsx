import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Lock, User, ArrowRight, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button, Card, Input } from '../components/common/UIPrimitives';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const redirectPath = location.state?.from || '/upload';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setLoading(true);

    try {
      await login(username.trim(), password);
      navigate(redirectPath, { replace: true });
    } catch (err) {
      setErrorMessage(err.message || 'Username atau kata sandi tidak valid.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col justify-center items-center px-4 py-12">
      <Card data-book-safe-zone variant="elevated" className="w-full max-w-md p-7 sm:p-9 space-y-6">
        <div className="space-y-1.5 text-center">
          <h1 className="text-2xl font-extrabold text-academic-heading tracking-tight">
            Masuk ke SukaBaca
          </h1>
          <p className="text-xs text-academic-muted">
            Akses ringkasan AI, simpanan jurnal, dan ruang kerja riset Anda.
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
            <label htmlFor="login-username" className="block text-xs font-semibold text-academic-heading">
              Username
            </label>
            <Input
              id="login-username"
              name="username"
              type="text"
              autoComplete="username"
              spellCheck={false}
              required
              icon={User}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Masukkan username Anda…"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="login-password" className="block text-xs font-semibold text-academic-heading">
              Kata Sandi
            </label>
            <Input
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              icon={Lock}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan kata sandi…"
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            size="md"
            loading={loading}
            className="w-full mt-2"
          >
            <span>{loading ? 'Memverifikasi…' : 'Masuk Sekarang'}</span>
            {!loading && <ArrowRight size={15} aria-hidden="true" />}
          </Button>
        </form>

        <div className="pt-4 border-t border-academic-border text-center text-xs text-academic-muted">
          Belum memiliki akun peneliti?{' '}
          <Link to="/register" className="text-academic-primary font-semibold hover:underline">
            Daftar Gratis
          </Link>
        </div>
      </Card>
    </div>
  );
}
