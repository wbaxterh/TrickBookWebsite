import axios from 'axios';
import { formatEventDate } from './eventFormatters';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'https://api.thetrickbook.com/api';

export async function coachMemory(token, method, input) {
  const data = input
    ? {
        remember: true,
        sport: input.sport,
        goal: input.goal,
        availability: input.availability,
        skills: input.skills.map(({ name, landed, attempts }) => ({ name, landed, attempts })),
      }
    : undefined;
  const response = await axios({
    url: `${API_BASE_URL}/coach/memory`,
    method,
    headers: { 'x-auth-token': token },
    data,
    timeout: 10000,
  });
  return response.data?.baseline ?? null;
}

function hasText(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function validSession(session) {
  const date = session?.date;
  return (
    hasText(session?.focus) &&
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString().startsWith(date)
  );
}

function trustedGuide(guide) {
  if (!hasText(guide?.name) || !hasText(guide.webUrl)) return false;
  try {
    const url = new URL(guide.webUrl);
    return (
      url.href.startsWith('https://thetrickbook.com/trickipedia/') &&
      url.pathname.length > '/trickipedia/'.length
    );
  } catch {
    return false;
  }
}

function eventDetails(event) {
  if (!hasText(event?.title) || !hasText(event.slug) || !/^[a-z0-9_-]+$/i.test(event.slug))
    return [];
  try {
    const timezone = event.timezone || 'UTC';
    const { date, time } = formatEventDate({ ...event, timezone });
    const zone = new Intl.DateTimeFormat('en-US', { timeZone: timezone, timeZoneName: 'short' })
      .formatToParts(new Date(event.startAt))
      .find((part) => part.type === 'timeZoneName')?.value;
    return [
      { ...event, when: `${date} · ${time}${event.timeTba ? '' : ` (${zone || timezone})`}` },
    ];
  } catch {
    // A bad venue timezone should not take down a rider's plan.
    return [{ ...event, when: 'Check event for date and time' }];
  }
}

export async function previewCoach(input) {
  const { data } = await axios.post(`${API_BASE_URL}/coach/preview`, input, { timeout: 15000 });
  if (
    !hasText(data?.assessment?.summary) ||
    !Array.isArray(data.sessions) ||
    !data.sessions.every(validSession)
  ) {
    throw new Error('Incomplete coach preview');
  }
  return {
    summary: data.assessment.summary,
    unscheduledSkills: Array.isArray(data.unscheduledSkills)
      ? data.unscheduledSkills.filter(hasText)
      : [],
    skills: Array.isArray(data.assessment.skills)
      ? data.assessment.skills.filter(
          (skill) =>
            hasText(skill?.name) &&
            Number.isSafeInteger(skill.landed) &&
            Number.isSafeInteger(skill.attempts) &&
            skill.landed >= 0 &&
            skill.landed <= skill.attempts,
        )
      : input.skills,
    nextStep: hasText(data.nextStep) ? data.nextStep : null,
    sessions: data.sessions.map((session) => ({
      ...session,
      steps: Array.isArray(session.steps) ? session.steps.filter(hasText) : [],
    })),
    guides: Array.isArray(data.guides) ? data.guides.filter(trustedGuide) : [],
    events: Array.isArray(data.events) ? data.events.flatMap(eventDetails) : [],
    calendarUnavailable: data.calendarUnavailable || !Array.isArray(data.events),
  };
}
