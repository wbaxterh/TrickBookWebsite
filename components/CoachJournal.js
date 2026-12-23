import { useEffect, useRef, useState } from 'react';
import { previewCoach } from '../lib/apiCoach';
import { sessionCalendar } from '../lib/coachCalendar';
import { adaptedInput, journalKey, readJournal, restorePlan, snapshot } from '../lib/coachJournal';
import { Button } from './ui/button';
import { Input } from './ui/input';

const field = 'mt-1 block h-11 w-full rounded-md border border-input bg-background px-3 text-base';

function SessionLog({ journal, save }) {
  const { plan, logs } = journal;
  const [index, setIndex] = useState(Math.max(0, logs.indexOf(null)));
  const [error, setError] = useState('');
  const log = logs[index];
  const skills = plan.input.skills;
  const focus = skills.find((s) => s.name === plan.sessions[index].focus);

  function submit(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const landed = Number(data.get('landed'));
    const attempts = Number(data.get('attempts'));
    if (landed > attempts) return setError('Landings can’t exceed attempts.');
    const next = logs.slice();
    next[index] = { skill: data.get('skill'), landed, attempts, note: data.get('note').trim() };
    setError('');
    if (save(next)) setIndex(Math.max(0, next.indexOf(null)));
  }

  return (
    <div className="space-y-3 border-t border-border pt-3">
      <label className="block font-semibold">
        Session
        <select
          aria-label="Session"
          className={field}
          value={index}
          onChange={(event) => {
            setIndex(Number(event.target.value));
            setError('');
          }}
        >
          {plan.sessions.map(({ date, focus, type }, i) => (
            <option key={date} value={i}>
              {logs[i] ? 'Done · ' : ''}
              {date} · {type === 'review' ? 'Review: ' : ''}
              {focus}
            </option>
          ))}
        </select>
      </label>
      <form key={`${index}-${!!log}`} className="space-y-3" autoComplete="off" onSubmit={submit}>
        <label className="block">
          Skill practiced
          <select className={field} name="skill" defaultValue={log?.skill ?? focus?.name}>
            {skills.map(({ name }) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <p className="text-muted-foreground">Count just this session. Leave blank for a review.</p>
        <div className="grid grid-cols-2 gap-3">
          {['landed', 'attempts'].map((name) => (
            <label key={name} htmlFor={`journal-${name}`}>
              {name === 'landed' ? 'Landed' : 'Attempts'}
              <Input
                id={`journal-${name}`}
                className="mt-1 h-11 text-base"
                name={name}
                type="number"
                inputMode="numeric"
                min="0"
                max={Number.MAX_SAFE_INTEGER}
                defaultValue={log?.[name]}
                placeholder="0"
              />
            </label>
          ))}
        </div>
        <label className="block">
          Notes (optional)
          <textarea
            className="mt-1 block h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-base"
            name="note"
            defaultValue={log?.note}
            maxLength={500}
            placeholder="What helped? One cue for next time."
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <Button type="submit">{log ? 'Update session' : 'Complete session'}</Button>
          {log && (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                if (window.confirm('Remove this session’s counts and notes?')) {
                  save(logs.map((entry, i) => (index === i ? null : entry)));
                  setError('');
                }
              }}
            >
              Undo completion
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}

function currentSnapshot(plan) {
  try {
    return snapshot(plan);
  } catch {
    return null;
  }
}

export default function CoachJournal({ plan, onResume }) {
  const [raw, setRaw] = useState();
  const [journal, setJournal] = useState(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(null);

  useEffect(() => {
    pending.current = plan;
    return () => {
      pending.current = null;
    };
  }, [plan]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(journalKey);
      setRaw(stored);
      if (stored !== null) setJournal(readJournal(stored));
    } catch {
      setMessage('Can’t read the journal in this browser.');
    }
  }, []);

  const current = currentSnapshot(plan);
  const active = journal && JSON.stringify(current) === JSON.stringify(journal.plan);
  const completed = journal?.logs.filter(Boolean).length;

  function unchanged() {
    if (localStorage.getItem(journalKey) === raw) return true;
    setMessage('The journal changed in another tab. Reload before continuing.');
    return false;
  }

  function write(value, success) {
    try {
      if (!unchanged()) return false;
      const serialized = value && JSON.stringify(value);
      const next = serialized && readJournal(serialized);
      if (next) localStorage.setItem(journalKey, serialized);
      else localStorage.removeItem(journalKey);
      setJournal(next);
      setRaw(serialized);
      setMessage(success);
      return true;
    } catch {
      setMessage('Couldn’t update this device. Check browser storage and try again.');
      return false;
    }
  }

  function savePlan() {
    if (journal && !window.confirm('Replace the saved plan and erase its session logs and notes?'))
      return;
    write({ plan: current, logs: current.sessions.map(() => null) }, 'Plan saved on this device.');
  }

  async function adapt() {
    setBusy(true);
    setMessage('');
    try {
      if (!unchanged()) return;
      const input = adaptedInput(journal);
      const result = await previewCoach(input);
      if (pending.current === plan && unchanged())
        onResume({ ...result, input, calendar: sessionCalendar(result.sessions) });
    } catch {
      setMessage('Couldn’t preview an updated plan. Your saved sessions are safe. Try again.');
    } finally {
      setBusy(false);
    }
  }

  if (!current && raw == null) return null;
  return (
    <section
      aria-label="Ride journal"
      className="mb-5 min-w-0 space-y-3 break-words rounded-2xl border border-border bg-card p-4 text-sm sm:p-6"
    >
      <h2 className="text-lg font-bold">Ride journal</h2>
      <p className="text-muted-foreground">
        One plan, saved only in this browser. Anyone sharing it can see your plan, counts and notes,
        even after sign-out.
      </p>
      {journal && (
        <p className="font-semibold" aria-live="polite">
          {active ? 'Saved' : 'Saved plan'} · {journal.plan.input.goal} · {completed} of{' '}
          {journal.logs.length} sessions complete
        </p>
      )}
      {active && (
        <fieldset disabled={busy} className="min-w-0 space-y-3">
          <SessionLog
            journal={journal}
            save={(logs) => write({ ...journal, logs }, 'Session log updated.')}
          />
          {journal.logs.some((log) => log?.attempts) && (
            <>
              <p className="text-muted-foreground">
                Preview sends your original plan inputs plus logged counts to Kaori. Notes stay
                here. Your saved plan stays until you replace it.
              </p>
              <Button type="button" variant="outline" onClick={adapt}>
                {busy ? 'Updating…' : 'Preview adapted plan'}
              </Button>
            </>
          )}
        </fieldset>
      )}
      <div className="flex flex-wrap gap-2">
        {journal && !active && (
          <Button
            type="button"
            onClick={() => {
              setMessage('');
              onResume(restorePlan(journal.plan));
            }}
          >
            Resume saved plan
          </Button>
        )}
        {current && !active && (journal || raw === null) && (
          <Button type="button" variant={journal ? 'outline' : 'default'} onClick={savePlan}>
            {journal ? 'Replace saved plan' : 'Save plan on this device'}
          </Button>
        )}
        {raw != null && (
          <Button
            type="button"
            disabled={busy}
            variant="ghost"
            onClick={() => {
              if (window.confirm('Delete the saved plan, counts and notes from this browser?'))
                write(null, 'Saved journal deleted.');
            }}
          >
            Delete local journal
          </Button>
        )}
      </div>
      {message && <output className="block">{message}</output>}
    </section>
  );
}
