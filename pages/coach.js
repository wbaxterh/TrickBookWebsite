import { ArrowRight, CalendarDays, Download, Sparkles, Target } from 'lucide-react';
import Head from 'next/head';
import Image from 'next/image';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { previewCoach } from '../lib/apiCoach';
import { sessionCalendar } from '../lib/coachCalendar';

const sports = [
  'Skateboarding',
  'Snowboarding',
  'BMX',
  'Scooter',
  'Surfing',
  'Longboarding',
  'Inline Skating',
  'Skiing',
  'Wakeboarding',
];
const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const limits = { goal: 500, skill: 120, skills: 10, region: 64 };
const card = 'min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-6';
const field = 'block min-w-0 text-sm font-semibold';
const input = 'mt-2 h-11 text-base font-normal';
const sessionDate = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

function today() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function SkillFields({ id, number, remove }) {
  return (
    <fieldset
      className="min-w-0 space-y-3 border-t border-border pt-3"
      aria-label={`Skill ${number}`}
    >
      <div className="flex items-center justify-between gap-2">
        <label className={field} htmlFor={`skill-${id}`}>
          Skill {number} name
        </label>
        {remove && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={`Remove skill ${number}`}
            onClick={remove}
          >
            Remove
          </Button>
        )}
      </div>
      <Input
        id={`skill-${id}`}
        name="skill"
        required
        maxLength={limits.skill}
        className="h-11 text-base scroll-mt-24"
        placeholder="Ollie"
      />
      <div className="grid grid-cols-2 gap-3">
        <label className={field} htmlFor={`landed-${id}`}>
          Landed
          <Input
            id={`landed-${id}`}
            name="landed"
            type="number"
            inputMode="numeric"
            min="0"
            max={Number.MAX_SAFE_INTEGER}
            required
            className={input}
            placeholder="3"
          />
        </label>
        <label className={field} htmlFor={`attempts-${id}`}>
          Total attempts
          <Input
            id={`attempts-${id}`}
            name="attempts"
            type="number"
            inputMode="numeric"
            min="0"
            max={Number.MAX_SAFE_INTEGER}
            required
            className={input}
            placeholder="10"
          />
        </label>
      </div>
    </fieldset>
  );
}

function readSkills(fields) {
  const landed = fields.getAll('landed');
  const attempts = fields.getAll('attempts');
  const names = new Set();
  const skills = [];
  for (const [index, value] of fields.getAll('skill').entries()) {
    const name = value.trim();
    const key = name.toLowerCase();
    const label = `Skill ${index + 1}`;
    if (!name) return { error: `${label}: Enter a skill name.` };
    if (names.has(key)) return { error: `${label}: Use a unique name or combine the counts.` };
    names.add(key);
    const skill = { name, landed: Number(landed[index]), attempts: Number(attempts[index]) };
    if (skill.landed > skill.attempts)
      return { error: `${label}: Landings can’t exceed attempts.` };
    skills.push(skill);
  }
  return { skills };
}

function Session({ session }) {
  const { date, focus, phase, type, minutes, steps } = session;
  const details = [
    typeof phase === 'string' && phase,
    type === 'review' ? 'Review' : 'Practice',
    Number.isFinite(minutes) && `${minutes} min`,
  ].filter(Boolean);
  return (
    <li className="py-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <time dateTime={date} className="font-bold text-yellow-700 dark:text-yellow-300">
          {sessionDate.format(new Date(date))}
        </time>
        <span className="text-muted-foreground">{details.join(' · ')}</span>
      </div>
      <h4 className="mt-2 font-semibold">{focus}</h4>
      <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm leading-relaxed">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </li>
  );
}

function Plan({ plan, edit }) {
  return (
    <div className="ph-no-capture space-y-5 [overflow-wrap:anywhere]">
      <section className={`${card} border-yellow-500/40`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold">Your session plan</h2>
          <Button variant="outline" type="button" onClick={edit}>
            Edit plan
          </Button>
        </div>
        <p className="mt-3 leading-relaxed">{plan.summary}</p>
        {plan.skills.length > 0 && (
          <dl className="mt-4 grid gap-2 sm:grid-cols-2">
            {plan.skills.map(({ name, landed, attempts }) => (
              <div
                key={name}
                className="flex flex-wrap justify-between gap-2 rounded-lg bg-background px-3 py-2 text-sm"
              >
                <dt className="font-semibold">{name}</dt>
                <dd className="tabular-nums text-muted-foreground">
                  {landed} of {attempts} landed
                </dd>
              </div>
            ))}
          </dl>
        )}
        {plan.nextStep && (
          <p className="mt-4 text-sm leading-relaxed">
            <strong>Next step: </strong>
            {plan.nextStep}
          </p>
        )}
      </section>
      <div className="grid items-start gap-5 md:grid-cols-[3fr_2fr]">
        <section className={card}>
          <h3 className="text-lg font-bold">Session breakdown</h3>
          {plan.sessions.length ? (
            <>
              <Button asChild className="mt-4 w-full gap-2">
                <a
                  download="kaori-sessions.ics"
                  href={`data:text/calendar;charset=utf-8,${encodeURIComponent(plan.calendar)}`}
                >
                  <Download size={16} /> Download sessions (.ics)
                </a>
              </Button>
              <p className="mt-2 text-xs text-muted-foreground">
                Imports as all-day entries. Anyone on a shared calendar can see the drills.
              </p>
              <ol className="mt-4 divide-y divide-border">
                {plan.sessions.map((session) => (
                  <Session key={`${session.date}-${session.focus}`} session={session} />
                ))}
              </ol>
            </>
          ) : (
            <p className="mt-3">No sessions scheduled. Try different riding days.</p>
          )}
        </section>
        <aside className="min-w-0 space-y-5">
          {plan.guides.length > 0 && (
            <section className={card}>
              <h3 className="text-lg font-bold">Trickipedia guides</h3>
              {plan.guides.map(({ webUrl, name, foundationFor }) => (
                <a
                  key={webUrl}
                  href={webUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 block font-semibold hover:underline"
                >
                  {name} ↗
                  {typeof foundationFor === 'string' && foundationFor && (
                    <span className="block text-sm font-normal text-muted-foreground">
                      Foundation for {foundationFor}
                    </span>
                  )}
                </a>
              ))}
            </section>
          )}
          <section className={card}>
            <h3 className="text-lg font-bold">Events to explore</h3>
            {plan.calendarUnavailable && (
              <p className="mt-3">The event calendar is unavailable right now. Check back later.</p>
            )}
            {!plan.calendarUnavailable && !plan.events.length && (
              <p className="mt-3">No matching events right now.</p>
            )}
            {plan.events.length > 0 && (
              <>
                <p className="mt-2 text-sm text-muted-foreground">
                  Suggestions only. Check eligibility and entry rules with the organizer.
                </p>
                <ul className="mt-2 divide-y divide-border">
                  {plan.events.map(({ slug, title, when }) => (
                    <li key={slug}>
                      <Link
                        href={`/events/${encodeURIComponent(slug)}`}
                        className="block py-3 hover:underline"
                      >
                        <strong>{title}</strong>
                        <span className="mt-1 block text-sm text-muted-foreground">{when}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <Link
              href="/events"
              className="mt-3 inline-flex items-center gap-2 text-sm font-semibold hover:underline"
            >
              Browse events <ArrowRight size={16} />
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}

export default function Coach() {
  const [plan, setPlan] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [skillIds, setSkillIds] = useState([0]);
  const nextSkill = useRef(1);
  const heading = useRef(null);

  function addSkill() {
    if (skillIds.length >= limits.skills) return;
    const id = nextSkill.current++;
    setSkillIds([...skillIds, id]);
    setError('');
    requestAnimationFrame(() => document.getElementById(`skill-${id}`)?.focus());
  }

  function removeSkill(id) {
    setSkillIds(skillIds.filter((key) => key !== id));
    setError('');
  }

  function showPlan(next) {
    setPlan(next);
    heading.current.focus();
    heading.current.scrollIntoView({ block: 'start' });
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    const availability = fields.getAll('day').map(Number);
    const goal = fields.get('goal').trim();
    const { skills, error: skillError } = readSkills(fields);
    const region = fields.get('region').trim();
    if (!goal) return setError('Enter a goal.');
    if (skillError) return setError(skillError);
    if (!availability.length) return setError('Choose at least one riding day.');
    setBusy(true);
    setError('');
    try {
      const result = await previewCoach({
        sport: fields.get('sport'),
        goal,
        availability,
        skills,
        startDate: today(),
        region: region || undefined,
      });
      showPlan({ ...result, calendar: sessionCalendar(result.sessions) });
    } catch {
      setError('Kaori couldn’t build your plan. Check your entries and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Head>
        <title>Kaori Coach | The Trick Book</title>
      </Head>
      <div className="mx-auto max-w-5xl px-4 py-6 text-foreground md:py-10">
        <header className="relative isolate mb-5 overflow-hidden rounded-2xl bg-black px-5 py-7 text-white sm:p-10">
          <Image
            src="/hero-ride.jpg"
            alt=""
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 1024px"
            className="-z-20 object-cover object-[62%_28%]"
          />
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-black via-black/75 to-black/25" />
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-yellow-300">
            <Sparkles size={16} /> Session planner · Preview
          </p>
          <h1
            ref={heading}
            tabIndex={-1}
            className="my-3 scroll-mt-32 text-4xl font-black tracking-tight outline-none sm:text-6xl"
          >
            Kaori Coach
          </h1>
          <p className="max-w-md text-gray-100">
            Turn your last session into a practice plan for the days you can ride, starting today.
          </p>
        </header>
        {plan && <Plan plan={plan} edit={() => showPlan(null)} />}
        <form
          hidden={!!plan}
          onSubmit={submit}
          onChange={() => setError('')}
          autoComplete="off"
          className="ph-no-capture"
        >
          <fieldset disabled={busy} className="grid min-w-0 items-start gap-5 md:grid-cols-2">
            <section className={`${card} space-y-4`}>
              <h2 className="flex items-center gap-2 text-lg font-bold">
                <Target className="text-yellow-500" size={20} /> Your riding
              </h2>
              <label className={field}>
                Sport
                <select
                  name="sport"
                  className={`${input} block w-full rounded-md border border-input bg-background px-3`}
                >
                  {sports.map((label) => (
                    <option key={label} value={label.toLowerCase()}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className={field} htmlFor="goal">
                Goal
                <Input
                  id="goal"
                  name="goal"
                  required
                  maxLength={limits.goal}
                  className={input}
                  placeholder="Land five clean ollies in a row"
                />
              </label>
              <p className="text-sm text-muted-foreground">
                Include the tricks you’re building on so Kaori can suggest related guides. Use 0 of
                0 for a new trick.
              </p>
              {skillIds.map((id, index) => (
                <SkillFields
                  key={id}
                  id={id}
                  number={index + 1}
                  remove={skillIds.length > 1 ? () => removeSkill(id) : null}
                />
              ))}
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={addSkill}
                disabled={skillIds.length >= limits.skills}
              >
                Add skill ({skillIds.length}/{limits.skills})
              </Button>
            </section>
            <section className={`${card} space-y-5 md:sticky md:top-20`}>
              <h2 className="flex items-center gap-2 text-lg font-bold">
                <CalendarDays className="text-yellow-500" size={20} /> Your schedule
              </h2>
              <fieldset className="grid min-w-0 grid-cols-4 gap-2">
                <legend className="mb-2 text-sm font-semibold">Which days can you ride?</legend>
                {days.map((day, index) => (
                  <label key={day} className="cursor-pointer">
                    <input
                      type="checkbox"
                      name="day"
                      value={index}
                      aria-label={day}
                      className="peer sr-only"
                    />
                    <span className="flex h-11 items-center justify-center rounded-lg border border-input text-sm font-bold peer-checked:border-yellow-400 peer-checked:bg-yellow-400 peer-checked:text-black peer-focus-visible:ring-2 peer-focus-visible:ring-ring hover:border-yellow-500">
                      {day.slice(0, 3)}
                    </span>
                  </label>
                ))}
              </fieldset>
              <label className={field} htmlFor="region">
                State or province for events (optional)
                <Input
                  id="region"
                  name="region"
                  maxLength={limits.region}
                  className={input}
                  placeholder="California"
                />
              </label>
              <p className="text-sm text-muted-foreground">
                TrickBook receives these details to build your preview. Leave out names, addresses
                and other personal details.
              </p>
              {error && (
                <p role="alert" className="text-sm text-red-600 dark:text-red-400">
                  {error}
                </p>
              )}
              <Button
                type="submit"
                size="lg"
                disabled={busy}
                className="w-full gap-2 bg-yellow-400 font-bold hover:bg-yellow-300"
              >
                {busy ? 'Building your plan…' : 'Preview my plan'} <ArrowRight size={18} />
              </Button>
            </section>
          </fieldset>
        </form>
        <p className="mt-5 text-center text-sm text-muted-foreground">
          Kaori offers practice ideas, not professional coaching or a prediction of your future
          level. Ride within your limits.
        </p>
      </div>
    </>
  );
}
