import { MessageCircle } from 'lucide-react';
import { requestKaoriOpen } from '../lib/kaoriUi';
import CoachFootage from './CoachFootage';

function Skill({ skill }) {
  const { name, landed, attempts, reason } = skill;
  const percent = attempts ? Math.round((landed / attempts) * 100) : null;
  return (
    <div className="rounded-xl border border-border bg-background p-3">
      <dl className="flex flex-wrap justify-between gap-1 text-sm">
        <dt className="font-semibold">{name}</dt>
        <dd className="tabular-nums text-muted-foreground">
          {landed} of {attempts} landed
        </dd>
      </dl>
      <div aria-hidden="true" className="my-2 h-1.5 overflow-hidden rounded bg-muted">
        <div className="h-full rounded bg-yellow-500" style={{ width: `${percent ?? 0}%` }} />
      </div>
      <p className="text-xs text-muted-foreground">
        {percent === null ? 'New skill' : `${percent}% of reported attempts`}
        {attempts < 10 && ' · Build a baseline over 10 attempts'}
      </p>
      {typeof reason === 'string' && <p className="mt-2 text-sm">{reason}</p>}
    </div>
  );
}

function coachingQuestion(plan) {
  const focus = plan.sessions.find((s) => s.type === 'practice')?.focus;
  const skill = plan.skills.find((s) => s.name === focus) || plan.skills[0];
  if (!skill || !plan.input) return '';
  const result = skill.attempts
    ? `I landed ${skill.landed} of ${skill.attempts} attempts.`
    : 'I have not tried this yet.';
  return `I'm practicing ${skill.name} in ${plan.input.sport}. ${result} My goal: ${plan.input.goal}. What should I focus on in my next practice session? Give me one drill and a way to check my progress.`;
}

export default function CoachProgress({ plan }) {
  const question = coachingQuestion(plan);
  return (
    <>
      {plan.skills.length > 0 && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {plan.skills.map((skill) => (
            <Skill key={skill.name} skill={skill} />
          ))}
        </div>
      )}
      {plan.unscheduledSkills?.length > 0 && (
        <p className="mt-3 text-sm">
          <strong>Outside this four-week plan:</strong> {plan.unscheduledSkills.join(', ')}. Add
          riding days or narrow your skill list to make room.
        </p>
      )}
      {plan.nextStep && (
        <p className="mt-4 text-sm leading-relaxed">
          <strong>Next step: </strong>
          {plan.nextStep}
        </p>
      )}
      {question && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-yellow-500/60 px-3 text-sm font-semibold hover:bg-yellow-500/10"
            onClick={(e) => requestKaoriOpen(e.currentTarget, question)}
          >
            <MessageCircle size={16} aria-hidden="true" /> Ask Kaori about my next drill
          </button>
          <span className="max-w-sm text-xs text-muted-foreground">
            Review the draft before sending. It uses your goal and first practice skill, never your
            clip or journal notes.
          </span>
        </div>
      )}
      <CoachFootage key={JSON.stringify(plan.input)} plan={plan} />
    </>
  );
}
