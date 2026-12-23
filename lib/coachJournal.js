import { sessionCalendar } from './coachCalendar';

export const journalKey = 'trickbook:coach:journal:v1';
const sports = [
  'skateboarding',
  'snowboarding',
  'bmx',
  'scooter',
  'surfing',
  'longboarding',
  'inline skating',
  'skiing',
  'wakeboarding',
];

function check(condition) {
  if (!condition) throw new Error('Invalid coach journal');
}

function text(value, max, optional = false) {
  check(typeof value === 'string' && value.length <= max && (optional || value.trim()));
  return value;
}

function date(value) {
  check(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value));
  check(new Date(value).toISOString().slice(0, 10) === value);
  return value;
}

function list(items, max, project, min = 1) {
  check(Array.isArray(items) && items.length >= min && items.length <= max);
  return items.map(project);
}

function counts({ landed, attempts }) {
  check(Number.isSafeInteger(landed) && Number.isSafeInteger(attempts));
  check(landed >= 0 && landed <= attempts);
  return { landed, attempts };
}

// Project both API and storage data onto the same small, link-free snapshot.
export function snapshot({
  input,
  summary,
  nextStep,
  sessions,
  skills: assessed,
  unscheduledSkills,
}) {
  const { sport, goal, availability, skills, region, startDate } = input;
  check(sports.includes(sport));
  const baseline = list(skills, 10, (s) => ({ name: text(s.name, 120), ...counts(s) }));
  check(new Set(baseline.map((s) => s.name.trim().toLowerCase())).size === baseline.length);
  return {
    input: {
      sport,
      goal: text(goal, 500),
      availability: list(availability, 7, (day) => {
        check(Number.isInteger(day) && day >= 0 && day <= 6);
        return day;
      }),
      skills: baseline,
      ...(region != null && region !== '' && { region: text(region, 64) }),
      startDate: date(startDate),
    },
    summary: text(summary, 2000),
    skills: list(assessed ?? baseline, 10, assessedSkill, 0),
    unscheduledSkills: list(unscheduledSkills ?? [], 10, (name) => text(name, 120), 0),
    nextStep: nextStep == null ? null : text(nextStep, 2000),
    sessions: list(sessions, 28, (s) => ({
      date: date(s.date),
      focus: text(s.focus, 600),
      type: s.type === 'review' ? 'review' : 'practice',
      steps: list(s.steps, 12, (step) => text(step, 1000), 0),
      ...(s.phase != null && { phase: text(s.phase, 100) }),
      ...(Number.isSafeInteger(s.minutes) && { minutes: s.minutes }),
    })),
  };
}

function assessedSkill(skill) {
  return {
    name: text(skill.name, 120),
    ...counts(skill),
    ...(typeof skill.reason === 'string' && { reason: text(skill.reason, 1000, true) }),
  };
}

export function restorePlan(plan) {
  return {
    ...plan,
    calendar: sessionCalendar(plan.sessions),
    events: [],
    guides: [],
    calendarUnavailable: true,
  };
}

export function readJournal(raw) {
  check(raw.length <= 128000);
  const data = JSON.parse(raw);
  const plan = snapshot(data.plan);
  const { sessions, input } = plan;
  const logs = list(
    data.logs,
    sessions.length,
    (log) => {
      if (log === null) return null;
      check(input.skills.some((s) => s.name === log.skill));
      return { skill: log.skill, ...counts(log), note: text(log.note, 500, true) };
    },
    sessions.length,
  );
  return { plan, logs };
}

export function adaptedInput({ plan: { input }, logs }) {
  const now = new Date();
  const startDate = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
  const skills = input.skills.map((skill) => {
    const total = { ...skill };
    for (const log of logs) {
      if (log?.skill !== skill.name) continue;
      total.landed += log.landed;
      total.attempts += log.attempts;
    }
    counts(total);
    return total;
  });
  return { ...input, skills, startDate };
}
