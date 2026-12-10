'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowRight,
  CalendarDays,
  Check,
  Eye,
  EyeOff,
  Loader2,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { createClient } from '@/utils/supabase/client';
import { BrandMark } from '@/components/brand/BrandMark';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();
  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading) return;
    setError('');
    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (authError) {
        setError(
          authError.message.includes('Invalid login credentials')
            ? 'El correo o la contraseña no coinciden. Revisa tus datos e inténtalo de nuevo.'
            : authError.message.includes('Email not confirmed')
              ? 'Confirma tu correo para entrar. Revisa también la carpeta de spam.'
              : 'No pudimos iniciar sesión. Comprueba tu conexión y vuelve a intentarlo.',
        );
        setLoading(false);
        return;
      }
      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', data.user!.id)
        .single();
      router.replace(profile?.role === 'super_admin' ? '/admin' : '/dashboard');
    } catch {
      setError('No pudimos conectar. Revisa tu conexión a internet y vuelve a intentarlo.');
      setLoading(false);
    }
  };
  return (
    <main className="grid min-h-[100dvh] bg-white text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100 lg:grid-cols-2">
      <section
        className="relative hidden flex-col justify-between bg-[#151517] p-12 text-white lg:flex xl:p-16"
        aria-label="Renova CRM"
      >
        <Link href="/" className="flex w-fit items-center gap-3">
          <span className="rounded-xl bg-white p-2">
            <BrandMark size={32} priority />
          </span>
          <span className="text-2xl font-bold tracking-tight">
            renova<span className="text-rose-400">.</span>
          </span>
        </Link>
        <div className="my-12 max-w-lg">
          <span className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 px-3 py-1.5 text-xs text-zinc-300">
            <span className="size-1.5 rounded-full bg-rose-400" />
            Hecho para cuidar tu negocio
          </span>
          <h2 className="text-4xl font-semibold tracking-tight">
            Más tiempo para tus clientes.
            <br />
            <span className="text-rose-300">Más calma para ti.</span>
          </h2>
          <p className="mt-6 max-w-md text-base leading-relaxed text-zinc-300">
            Tu agenda, tu equipo y cada detalle de tus clientes, en un mismo espacio.
          </p>
          <div className="mt-10 space-y-5">
            {[
              { icon: CalendarDays, text: 'Una agenda organizada, sin cruces.' },
              { icon: Users, text: 'El historial de cada cliente, a mano.' },
              { icon: Check, text: 'Atenciones y cobros bajo control.' },
            ].map((item) => (
              <div key={item.text} className="flex items-center gap-3 text-sm text-zinc-200">
                <item.icon size={19} className="text-rose-300" aria-hidden="true" />
                {item.text}
              </div>
            ))}
          </div>
        </div>
        <p className="text-xs text-zinc-400">Renova CRM · Gestión para spas y salones.</p>
      </section>
      <section className="flex flex-col items-center justify-center px-6 py-10 sm:px-12">
        <div className="w-full max-w-sm">
          <Link href="/" className="mb-12 flex w-fit items-center gap-2 lg:hidden">
            <BrandMark size={34} priority />
            <span className="text-xl font-bold tracking-tight">
              renova<span className="text-primary">.</span>
            </span>
          </Link>
          <h1 className="text-3xl font-semibold tracking-tight">Qué bueno tenerte de vuelta</h1>
          <p className="mt-3 text-base text-zinc-600 dark:text-zinc-400">
            Inicia sesión para continuar con tu negocio.
          </p>
          <form onSubmit={handleLogin} className="mt-8 space-y-5" aria-busy={loading}>
            {error && (
              <div
                id="login-error"
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-200"
              >
                {error}
              </div>
            )}
            <div>
              <label htmlFor="email" className="mb-2 block text-sm font-semibold">
                Correo Electrónico
              </label>
              <div className="relative">
                <Mail
                  size={18}
                  className="pointer-events-none absolute left-3.5 top-3.5 text-zinc-400"
                  aria-hidden="true"
                />
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="min-h-12 w-full rounded-xl border border-zinc-300 bg-white py-3 pl-11 pr-4 text-base outline-none transition-shadow focus:border-primary focus:ring-3 focus:ring-primary/10 dark:border-zinc-700 dark:bg-zinc-900"
                  placeholder="tu@negocio.com"
                  required
                  disabled={loading}
                  aria-describedby={error ? 'login-error' : undefined}
                />
              </div>
            </div>
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="password" className="text-sm font-semibold">
                  Contraseña
                </label>
                <Link
                  href="/recuperar-password"
                  className="py-1 text-sm font-medium text-primary hover:underline"
                >
                  ¿Olvidaste tu contraseña?
                </Link>
              </div>
              <div className="relative">
                <LockKeyhole
                  size={18}
                  className="pointer-events-none absolute left-3.5 top-3.5 text-zinc-400"
                  aria-hidden="true"
                />
                <input
                  id="password"
                  name="password"
                  type={visible ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  onKeyUp={(event) => setCapsLock(event.getModifierState('CapsLock'))}
                  onKeyDown={(event) => setCapsLock(event.getModifierState('CapsLock'))}
                  className="min-h-12 w-full rounded-xl border border-zinc-300 bg-white py-3 pl-11 pr-12 text-base outline-none transition-shadow focus:border-primary focus:ring-3 focus:ring-primary/10 dark:border-zinc-700 dark:bg-zinc-900"
                  placeholder="Tu contraseña"
                  required
                  disabled={loading}
                  aria-describedby={capsLock ? 'caps-lock-hint' : undefined}
                />
                <button
                  type="button"
                  className="absolute right-1 top-1 flex size-10 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  onClick={() => setVisible((value) => !value)}
                  aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  aria-pressed={visible}
                  disabled={loading}
                >
                  {visible ? (
                    <EyeOff size={19} aria-hidden="true" />
                  ) : (
                    <Eye size={19} aria-hidden="true" />
                  )}
                </button>
              </div>
              {capsLock && (
                <p
                  id="caps-lock-hint"
                  role="status"
                  className="mt-2 text-sm text-amber-700 dark:text-amber-300"
                >
                  La tecla de mayúsculas está activada.
                </p>
              )}
            </div>
            <button
              type="submit"
              disabled={loading || !email.trim() || !password}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 size={18} className="animate-spin" aria-hidden="true" />
                  Abriendo tu espacio…
                </>
              ) : (
                <>
                  Acceder al Panel
                  <ArrowRight size={18} aria-hidden="true" />
                </>
              )}
            </button>
          </form>
          <p className="mt-6 flex items-center justify-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            <ShieldCheck size={15} aria-hidden="true" />
            Acceso privado para ti y tu equipo.
          </p>
          <div className="mt-10 border-t border-zinc-200 pt-6 text-center text-sm text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
            ¿Aún no conoces Renova?{' '}
            <Link href="/demo" className="font-semibold text-primary hover:underline">
              Explorar la demo
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
