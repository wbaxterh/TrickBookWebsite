import AppleIcon from '@mui/icons-material/Apple';
import GoogleIcon from '@mui/icons-material/Google';
import axios from 'axios';
import { Eye, EyeOff } from 'lucide-react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { signIn } from 'next-auth/react';
import { useEffect, useState } from 'react';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import {
  getSignupAttribution,
  storeSignupTouchForOAuth,
  trackSignupStarted,
} from '../lib/analytics';

export default function Signup() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState(false);
  const [error, setError] = useState('');
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    trackSignupStarted('web');
  }, []);
  async function social(provider) {
    setBusy(true);
    try {
      trackSignupStarted(provider);
      storeSignupTouchForOAuth();
      await signIn(provider, { callbackUrl: '/spots' });
    } catch {
      setError('Could not open sign-in. Try again.');
      setBusy(false);
    }
  }
  async function create(event) {
    event.preventDefault();
    if (busy || created) return;
    const form = new FormData(event.currentTarget);
    const name = form.get('name').trim();
    const email = form.get('email').trim();
    const password = form.get('password');
    if (!name) return setError('Enter your name.');
    setBusy(true);
    setError('');
    try {
      await axios.post(
        `${process.env.NEXT_PUBLIC_API_BASE_URL || `${process.env.NEXT_PUBLIC_BASE_URL}/api`}/users`,
        { name, email, password, signupAttribution: getSignupAttribution() },
      );
    } catch (err) {
      setError(
        err.response?.status === 400
          ? 'Check your details or log in if you already have an account.'
          : 'Could not create your account. Please try again.',
      );
      setBusy(false);
      return;
    }
    setCreated(true);
    try {
      const result = await signIn('credentials', { redirect: false, email, password });
      if (!result?.ok || result.error) throw new Error('Login failed');
      await router.replace('/spots');
    } catch {
      setError('Account created. Log in to finish setup.');
      setBusy(false);
    }
  }
  return (
    <>
      <Head>
        <title>Join TrickBook</title>
      </Head>
      <section className="mx-auto max-w-md px-5 py-10 text-foreground">
        <h1 className="text-3xl font-black tracking-tight">Join TrickBook</h1>
        <p className="mt-2 mb-6 text-muted-foreground">
          Find places to ride, learn tricks and track your progress.
        </p>
        {error && (
          <p role="alert" className="mb-4">
            {error}
          </p>
        )}
        {!created && (
          <form className="space-y-4" onSubmit={create}>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              className="w-full min-h-11"
              onClick={() => social('google')}
            >
              <GoogleIcon className="mr-2" />
              Continue with Google
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              className="w-full min-h-11"
              onClick={() => social('apple')}
            >
              <AppleIcon className="mr-2" />
              Continue with Apple
            </Button>
            <p className="text-center text-sm text-muted-foreground">or sign up with email</p>
            <label className="block">
              Name
              <Input name="name" autoComplete="name" required className="min-h-11 mt-1" />
            </label>
            <label className="block">
              Email
              <Input
                name="email"
                type="email"
                autoComplete="email"
                required
                className="min-h-11 mt-1"
              />
            </label>
            <div>
              <label htmlFor="password">Password</label>
              <div className="relative mt-1">
                <Input
                  id="password"
                  name="password"
                  type={visible ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={8}
                  required
                  placeholder="8+ characters"
                  className="min-h-11 !pr-12"
                />
                <button
                  type="button"
                  className="absolute right-0 inset-y-0 w-11 grid place-items-center rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-yellow-500"
                  aria-pressed={visible}
                  aria-label={visible ? 'Hide password' : 'Show password'}
                  onClick={() => setVisible(!visible)}
                >
                  {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>
            <Button
              type="submit"
              disabled={busy}
              className="w-full min-h-11 bg-yellow-400 text-black hover:bg-yellow-300"
            >
              {busy ? 'Connecting…' : 'Create Account'}
            </Button>
          </form>
        )}
        <p className="text-center mt-5">
          {!created && 'Already have an account? '}
          <Link className="underline" href="/login?callbackUrl=/spots">
            Log in
          </Link>
        </p>
      </section>
    </>
  );
}
