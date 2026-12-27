import { useContext, useEffect, useState } from 'react';
import { AuthContext } from '../auth/AuthContext';
import { coachMemory } from '../lib/apiCoach';
import { Button } from './ui/button';

const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function AccountMemory({ token, plan, load }) {
  const [saved, setSaved] = useState(null);
  const [busy, setBusy] = useState(true);
  const [notice, setNotice] = useState('');
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let active = true;
    coachMemory(token, 'GET')
      .then((value) => {
        if (active) {
          setSaved(value);
          setLoaded(true);
        }
      })
      .catch(() => {
        if (active) setNotice('Could not load coaching memory. Reload to retry.');
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  async function change(method) {
    if (
      saved &&
      !window.confirm(
        method === 'DELETE'
          ? 'Forget this coaching baseline? Your chat history and device journal stay separate.'
          : 'Replace the saved coaching baseline with this plan’s inputs?',
      )
    )
      return;
    setBusy(true);
    try {
      const value = await coachMemory(token, method, method === 'PUT' ? plan.input : undefined);
      setSaved(value);
      setNotice(value ? 'Saved for Kaori chat and Live.' : 'Coaching baseline deleted.');
    } catch {
      setNotice('Could not confirm that change. Reload to check your baseline.');
    } finally {
      setBusy(false);
    }
  }
  if (!plan && !saved && !notice) return null;
  return (
    <section
      aria-label="Coaching memory"
      className="ph-no-capture ph-no-capture-snapshot mb-4 space-y-2 rounded-2xl border border-border bg-card p-4 text-sm [overflow-wrap:anywhere]"
    >
      <h2 className="font-bold">Coaching memory</h2>
      <p>
        Keep one baseline on your account for Kaori chat and Live. When you ask for coaching, Kaori
        can use your sport, goal, riding days and counts with its AI provider. Your notes, region
        and videos stay out of this baseline.
      </p>
      {saved && (
        <div>
          <p>
            <strong>{saved.sport}</strong> · {saved.goal} ·{' '}
            {saved.availability.map((i) => days[i]).join(', ')} · Saved{' '}
            {new Date(saved.savedAt).toLocaleDateString()}
          </p>
          <p>{saved.skills.map((s) => `${s.name}: ${s.landed}/${s.attempts}`).join(' · ')}</p>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {plan && loaded && (
          <Button type="button" disabled={busy} onClick={() => change('PUT')}>
            {saved ? 'Replace coaching baseline' : 'Remember for chat and Live'}
          </Button>
        )}
        {saved && !plan && (
          <Button
            type="button"
            disabled={busy}
            onClick={() => {
              if (window.confirm('Replace your form entries with the saved baseline?')) load(saved);
            }}
          >
            Use saved counts
          </Button>
        )}
        {saved && (
          <Button variant="outline" type="button" disabled={busy} onClick={() => change('DELETE')}>
            Forget coaching baseline
          </Button>
        )}
      </div>
      {notice && <output>{notice}</output>}
    </section>
  );
}
export default function CoachMemory(props) {
  const { token, loggedIn, userId } = useContext(AuthContext);
  return loggedIn && token && userId ? (
    <AccountMemory key={userId} token={token} {...props} />
  ) : null;
}
