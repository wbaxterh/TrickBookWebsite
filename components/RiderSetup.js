import axios from 'axios';
import { useRouter } from 'next/router';
import { useContext, useEffect, useRef, useState } from 'react';
import { AuthContext } from '../auth/AuthContext';
import { trackOnboarding } from '../lib/analytics';
import { SPORT_OPTIONS } from '../lib/eventFormatters';
import { destination, goals } from '../lib/onboarding';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog';

const me = `${process.env.NEXT_PUBLIC_API_BASE_URL || `${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:9000'}/api`}/user/me`;

export default function RiderSetup() {
  const { loggedIn, token, userId } = useContext(AuthContext);
  const { pathname } = useRouter();
  if (!loggedIn || !token || !userId || ['/signup', '/login', '/auth/signin'].includes(pathname))
    return null;
  return <Setup key={userId} token={token} />;
}

function Setup({ token }) {
  const router = useRouter();
  const onEvent = router.pathname === '/events/[slug]';
  const [view, setView] = useState('loading');
  const [sports, setSports] = useState([]);
  const [goal, setGoal] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const active = useRef(null);
  useEffect(() => {
    const controller = new AbortController();
    active.current = controller;
    axios
      .get(me, { headers: { 'x-auth-token': token }, signal: controller.signal, timeout: 8000 })
      .then(({ data }) => {
        if (
          controller.signal.aborted ||
          !data?.id ||
          data.sports?.length ||
          ['completed', 'skipped'].includes(data.onboarding?.status)
        )
          return;
        // Let riders finish the save/calendar action they came for before setup.
        const pending = data.onboarding?.status === 'pending' && !onEvent;
        setView(pending ? 'form' : 'invite');
        trackOnboarding(pending ? 'shown' : 'invited');
      })
      .catch(() => {
        if (!controller.signal.aborted) setView('unavailable');
      });
    return () => controller.abort();
  }, [token, onEvent]);

  async function submit(skipped) {
    if (busy || (!skipped && !sports.length)) return;
    setBusy(true);
    setError('');
    const signal = active.current.signal;
    try {
      const { data } = await axios.put(
        `${me}/onboarding`,
        skipped ? { skipped: true } : { sports, goal },
        { headers: { 'x-auth-token': token }, signal, timeout: 8000 },
      );
      if (signal.aborted) return;
      if (
        data?.onboarding?.status !== (skipped ? 'skipped' : 'completed') ||
        (!skipped && !sports.every((s) => data.sports?.includes(s)))
      )
        throw new Error('Unconfirmed');
    } catch (err) {
      if (signal.aborted) return;
      setBusy(false);
      if (err.response?.status === 409 || skipped) setView('closed');
      else setError('Your choices didn’t save. Try again or skip for now.');
      trackOnboarding('save_failed');
      return;
    }
    setView('closed');
    trackOnboarding(
      skipped ? 'skipped' : 'saved',
      skipped ? {} : { sport_count: sports.length, goal },
    );
    if (!skipped && !onEvent && (goal || router.asPath === '/spots'))
      router.push(destination(sports[0], goal));
  }

  if (view === 'unavailable')
    return (
      <p className="text-center text-sm py-2">
        Couldn’t load preferences.{' '}
        <a className="underline" href="/settings">
          Edit sports in Settings
        </a>
      </p>
    );
  if (view === 'invite')
    return (
      <aside className="flex flex-wrap justify-center items-center gap-x-4 px-3 bg-muted text-sm">
        <button
          type="button"
          className="min-h-11 font-semibold underline"
          onClick={() => {
            setView('form');
            trackOnboarding('shown');
          }}
        >
          {onEvent
            ? 'Pick your sports for more events like this'
            : 'Pick your sports for better recommendations'}
        </button>
        <button type="button" disabled={busy} className="min-h-11" onClick={() => submit(true)}>
          Not now
        </button>
      </aside>
    );
  if (view !== 'form') return null;
  const button =
    'min-h-11 rounded-xl border border-border px-3 py-2 text-sm font-medium aria-pressed:bg-yellow-400 aria-pressed:text-black focus-visible:outline-offset-2';
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) submit(true);
      }}
    >
      <DialogContent className="max-h-[90dvh] w-[94vw] max-w-xl overflow-y-auto bg-background text-foreground p-5">
        <DialogTitle className="font-black text-2xl">What do you ride?</DialogTitle>
        <DialogDescription>
          Pick all that fit. We’ll start with your first pick. You can edit your sports in Settings.
        </DialogDescription>
        <div className="flex gap-2 flex-wrap">
          {SPORT_OPTIONS.filter((s) => s.id !== 'all').map(({ id, label, emoji }) => (
            <button
              type="button"
              key={id}
              disabled={busy}
              aria-pressed={sports.includes(id)}
              className={button}
              onClick={() =>
                setSports((old) => (old.includes(id) ? old.filter((s) => s !== id) : [...old, id]))
              }
            >
              <span aria-hidden="true">{sports.includes(id) ? '✓' : emoji}</span> {label}
            </button>
          ))}
        </div>
        {!onEvent && (
          <fieldset disabled={busy}>
            <legend className="font-bold mb-2">
              What are you here for?{' '}
              <span className="font-normal text-sm text-muted-foreground">Optional</span>
            </legend>
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(goals).map(([id, label]) => (
                <button
                  type="button"
                  className={button}
                  key={id}
                  aria-pressed={goal === id}
                  onClick={() => setGoal(goal === id ? null : id)}
                >
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="flex items-center gap-3">
          <button
            type="button"
            className="min-h-11 text-sm underline"
            disabled={busy}
            onClick={() => submit(true)}
          >
            Skip for now
          </button>
          <button
            type="button"
            className="flex-1 min-h-11 rounded-xl bg-yellow-400 text-black font-bold disabled:opacity-50"
            disabled={busy || !sports.length}
            onClick={() => submit(false)}
          >
            {busy
              ? 'Saving…'
              : error
                ? 'Try again'
                : onEvent
                  ? 'Save & back to event'
                  : goals[goal] || 'Save & continue'}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
