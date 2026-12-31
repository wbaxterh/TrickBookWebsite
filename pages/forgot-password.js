import { ArrowLeft, CheckCircle, Loader2, Mail } from 'lucide-react';
import Head from 'next/head';
import Link from 'next/link';
import { useState } from 'react';
import Header from '../components/Header';
import Turnstile from '../components/Turnstile';
import { Button } from '../components/ui/button';
import { Card, CardContent } from '../components/ui/card';
import { Input } from '../components/ui/input';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('idle'); // idle, loading, success, error
  const [message, setMessage] = useState('');
  const [emailFocused, setEmailFocused] = useState(false);
  const [token, setToken] = useState('');
  const [attempt, setAttempt] = useState(0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!token || status === 'loading') return;

    if (!email) {
      setStatus('error');
      setMessage('Please enter your email address');
      return;
    }

    setStatus('loading');

    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL || 'https://api.thetrickbook.com/api'}/users/forgot-password`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ email: email.trim(), turnstileToken: token }),
        },
      );

      const data = await response.json();

      if (response.ok) {
        setStatus('success');
        setMessage(data.message || 'Check your email for a reset link.');
      } else {
        setStatus('error');
        setMessage(data.error || 'Something went wrong. Please try again.');
      }
    } catch (_error) {
      setStatus('error');
      setMessage('Network error. Please try again.');
    } finally {
      setToken('');
      setAttempt((n) => n + 1);
    }
  };

  return (
    <>
      <Head>
        <title>Forgot Password | TrickBook</title>
        <link rel="icon" href="/favicon.png" />
        <meta name="description" content="Reset your TrickBook password" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <Header />

      <div className="min-h-screen bg-background flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md space-y-6">
          {/* Header */}
          <div className="text-center space-y-2">
            <h1 className="text-3xl font-bold text-foreground">Forgot Password?</h1>
            <p className="text-muted-foreground">No worries, we'll send you reset instructions</p>
          </div>

          {/* Card */}
          <Card className="border-border">
            <CardContent className="pt-6 space-y-4">
              {status === 'success' ? (
                <div className="text-center space-y-4 py-4">
                  <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center mx-auto">
                    <CheckCircle className="h-8 w-8 text-green-500" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-foreground mb-2">Check your email</h3>
                    <p className="text-sm text-muted-foreground">{message}</p>
                  </div>
                  <Link href="/login">
                    <Button className="w-full bg-yellow-500 hover:bg-yellow-600 text-black">
                      Back to Sign In
                    </Button>
                  </Link>
                </div>
              ) : (
                <>
                  {/* Error Message */}
                  {status === 'error' && (
                    <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-500 text-sm text-center">
                      {message}
                    </div>
                  )}

                  <form onSubmit={handleSubmit} className="space-y-4">
                    {/* Email Field */}
                    <div className="space-y-2">
                      <label htmlFor="email" className="text-sm font-medium text-foreground">
                        Email Address
                      </label>
                      <div className="relative">
                        <div
                          className={`absolute left-3 top-1/2 -translate-y-1/2 flex items-center gap-2 pointer-events-none transition-all duration-200 ease-out ${
                            emailFocused || email
                              ? 'opacity-0 -translate-x-2'
                              : 'opacity-100 translate-x-0'
                          }`}
                        >
                          <Mail className="h-4 w-4 text-muted-foreground" />
                          <span className="text-muted-foreground text-sm">you@example.com</span>
                        </div>
                        <Input
                          id="email"
                          name="email"
                          type="email"
                          className="h-11 px-3"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          onFocus={() => setEmailFocused(true)}
                          onBlur={() => setEmailFocused(false)}
                          disabled={status === 'loading'}
                        />
                      </div>
                    </div>

                    <Turnstile key={attempt} action="password_reset" onToken={setToken} />
                    <Button
                      type="submit"
                      disabled={status === 'loading' || !token}
                      className="w-full bg-yellow-500 hover:bg-yellow-600 text-black font-medium"
                    >
                      {status === 'loading' ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Sending...
                        </>
                      ) : (
                        'Send Reset Link'
                      )}
                    </Button>
                  </form>
                </>
              )}
            </CardContent>
          </Card>

          {/* Back to Login Link */}
          <Link
            href="/login"
            className="flex items-center justify-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Sign In
          </Link>
        </div>
      </div>
    </>
  );
}
