import AppleIcon from '@mui/icons-material/Apple';
import GoogleIcon from '@mui/icons-material/Google';
import axios from 'axios';
import { Eye, EyeOff } from 'lucide-react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { signIn } from 'next-auth/react';
import { useEffect, useState } from 'react';
import Turnstile from '../components/Turnstile';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import {
  getSignupAttribution,
  storeSignupTouchForOAuth,
  trackSignupStarted,
} from '../lib/analytics';
import { eventReturnPath } from '../lib/onboarding';

const usersUrl = `${process.env.NEXT_PUBLIC_API_BASE_URL || `${process.env.NEXT_PUBLIC_BASE_URL}/api`}/users`;

export default function Signup() {
  const router = useRouter();
  const eventPath = eventReturnPath(router.query);
  const callbackUrl = eventPath || '/spots';
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState(false);
  const [error, setError] = useState('');
  const [visible, setVisible] = useState(false);
  const [token, setToken] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [challengeId, setChallengeId] = useState('');
  useEffect(() => {
    trackSignupStarted('web');
  }, []);
  async function social(provider) {
    setBusy(true);
    try {
      trackSignupStarted(provider);
      storeSignupTouchForOAuth();
      await signIn(provider, { callbackUrl });
    } catch {
      setError('Could not open sign-in. Try again.');
      setBusy(false);
    }
  }
  async function sendCode(email) {
    try {
      const { data } = await axios.post(`${usersUrl}/request-verification`, {
        email,
        turnstileToken: token,
      });
      setChallengeId(data.challengeId);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not send a code. Please try again.');
    } finally {
      setToken('');
      setAttempt((n) => n + 1);
      setBusy(false);
    }
  }
  async function create(event) {
    event.preventDefault();
    if (busy || created || !(challengeId || token)) return;
    const form = new FormData(event.currentTarget);
    const name = form.get('name').trim();
    const email = form.get('email').trim().toLowerCase();
    const password = form.get('password');
    if (name.length < 2) return setError('Enter at least two characters for your name.');
    setBusy(true);
    setError('');
    if (!challengeId) return sendCode(email);
    try {
      await axios.post(usersUrl, {
        name,
        email,
        password,
        challengeId,
        verificationCode: form.get('code'),
        signupAttribution: getSignupAttribution(),
      });
    } catch (err) {
      setError(err.response?.data?.error || 'Could not create your account. Please try again.');
      setBusy(false);
      return;
    }
    setCreated(true);
    try {
      const result = await signIn('credentials', { redirect: false, email, password });
      if (!result?.ok || result.error) throw new Error('Login failed');
      await router.replace(callbackUrl);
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
          {eventPath
            ? 'We’ll take you back to the event so you can save it or add it to your calendar.'
            : 'Find places to ride, learn tricks and track your progress.'}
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
            <label className="block" htmlFor="name">
              Name
              <Input id="name" name="name" autoComplete="name" required className="min-h-11 mt-1" />
            </label>
            <label className="block" htmlFor="email">
              Email
              <Input
                id="email"
                name="email"
                type="email"
                readOnly={busy || !!challengeId}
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
            {challengeId ? (
              <div className="space-y-2">
                <label className="block" htmlFor="code">
                  Enter the 8-digit code we emailed you. It expires in 10 minutes.
                  <Input
                    id="code"
                    name="code"
                    autoComplete="one-time-code"
                    inputMode="numeric"
                    required
                    pattern="[0-9]{8}"
                    maxLength={8}
                    className="min-h-11 mt-1"
                  />
                </label>
                <button
                  className="underline min-h-11"
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setError('');
                    setChallengeId('');
                  }}
                >
                  Change email or request another code
                </button>
              </div>
            ) : (
              <Turnstile key={attempt} action="signup" onToken={setToken} />
            )}
            <Button
              type="submit"
              disabled={busy || (!challengeId && !token)}
              className="w-full min-h-11 bg-yellow-400 text-black hover:bg-yellow-300"
            >
              {busy ? 'Connecting…' : challengeId ? 'Create Account' : 'Send verification code'}
            </Button>
          </form>
        )}
        <p className="text-center mt-5">
          {!created && 'Already have an account? '}
          <Link className="underline" href={{ pathname: '/login', query: { callbackUrl } }}>
            Log in
          </Link>
        </p>
      </section>
    </>
  );
}
