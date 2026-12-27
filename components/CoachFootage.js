import { useEffect, useRef, useState } from 'react';
import { requestKaoriOpen } from '../lib/kaoriUi';
import AttemptFrames from './AttemptFrames';

const control = 'min-h-11 rounded-lg border border-border px-2 font-semibold hover:bg-muted';

function timestamp(time) {
  const tenths = Math.round(time * 10);
  return `${Math.floor(tenths / 600)}:${((tenths % 600) / 10).toFixed(1).padStart(4, '0')}`;
}

function nextTry(landed, missed) {
  if (landed && missed) {
    return 'Replay a make and a miss at half speed. Pick one difference in your setup to test on the next try.';
  }
  if (missed) {
    return 'Go back to an easier version. Film three tries with the same approach and check where you lose control.';
  }
  if (landed) {
    return 'Replay a make. Pick one cue from your approach and try to repeat it for three clean finishes.';
  }
  return 'Film from farther back so you can see the full approach, landing and ride away.';
}

function Review({ plan, src }) {
  const video = useRef(null);
  const skills = plan.input?.skills ?? plan.skills;
  const [skill, setSkill] = useState(skills.length === 1 ? skills[0].name : '');
  const [ready, setReady] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [failed, setFailed] = useState(false);
  const [marks, setMarks] = useState([]);
  const [inspect, setInspect] = useState(null);
  const landed = marks.filter((mark) => mark.result === 'Landed').length;
  const missed = marks.filter((mark) => mark.result === 'Missed').length;

  function mark(result) {
    video.current.pause();
    const time = video.current.currentTime;
    setMarks((previous) => {
      const nearby = previous.find((attempt) => Math.abs(attempt.time - time) < 1);
      if (nearby) {
        return previous.map((attempt) => (attempt === nearby ? { ...attempt, result } : attempt));
      }
      return [...previous, { time, result }].sort((a, b) => a.time - b.time);
    });
  }

  if (failed) {
    return <p role="alert">This clip won’t play here. Try another video, like an MP4.</p>;
  }

  return (
    <>
      <video
        ref={video}
        src={src}
        aria-label="Your private clip"
        className="max-h-[45vh] w-full rounded-lg bg-black"
        controls
        playsInline
        muted
        onRateChange={(event) => setSpeed(event.currentTarget.playbackRate)}
        onLoadedMetadata={() => setReady(true)}
        onError={() => setFailed(true)}
      />
      <fieldset className="flex flex-wrap items-center gap-2" aria-label="Playback speed">
        Speed
        {[1, 0.5, 0.25].map((rate) => (
          <button
            key={rate}
            type="button"
            className={`${control} min-w-11 aria-pressed:border-yellow-500`}
            aria-pressed={speed === rate}
            disabled={!ready}
            onClick={() => {
              video.current.playbackRate = rate;
            }}
          >
            {rate}×
          </button>
        ))}
      </fieldset>
      <p>
        Mark each landing once. Tap a time to jump back. Marking within a second of that time
        updates the same try.
      </p>
      <div className="grid grid-cols-3 gap-2">
        {['Landed', 'Missed', 'Unclear'].map((result) => (
          <button
            key={result}
            className={control}
            type="button"
            disabled={!ready}
            onClick={() => mark(result)}
          >
            {result}
          </button>
        ))}
      </div>
      <output className="block">
        {marks.length > 0 && (
          <>
            <span className="font-semibold">
              {landed} landed · {missed} missed · {marks.length - landed - missed} unclear
            </span>
            <span className="mt-1 block">
              <strong>Next try{skills?.length === 1 && ` (${skills[0].name})`}: </strong>
              {nextTry(landed, missed)}
            </span>
          </>
        )}
      </output>
      {landed + missed > 0 && (
        <div className="space-y-2">
          {skills.length > 1 && (
            <label className="block">
              Skill in this clip
              <select
                value={skill}
                onChange={(e) => setSkill(e.target.value)}
                className="block min-h-11 w-full rounded border bg-background"
              >
                <option value="">Choose one skill</option>
                {skills.map((s) => (
                  <option key={s.name}>{s.name}</option>
                ))}
              </select>
            </label>
          )}
          <p>
            Only count tries of one skill. Review the draft before sending. Kaori gets your reported
            counts, never the clip.
          </p>
          <button
            type="button"
            disabled={!skill}
            className={`${control} disabled:opacity-50`}
            onClick={(e) => {
              video.current.pause();
              requestKaoriOpen(
                e.currentTarget,
                `Coach me on ${skill} in ${plan.input.sport}. I reviewed a clip myself and marked ${landed} landed out of ${landed + missed} clear tries, excluding ${marks.length - landed - missed} unclear. You haven't seen the clip. What should I check on my next try?`,
              );
            }}
          >
            Ask Kaori about these counts
          </button>
        </div>
      )}
      {marks.length > 0 && (
        <p>
          Compare frames around a mark on this device. Tap a frame to seek. These checks do not
          grade the trick.
        </p>
      )}
      <ol className="max-h-48 overflow-y-auto">
        {marks.map(({ time, result }) => (
          <li key={time} className="flex items-center justify-between border-t border-border">
            <button
              className="min-h-11 px-1 tabular-nums underline"
              type="button"
              onClick={() => {
                video.current.pause();
                video.current.currentTime = time;
              }}
            >
              {timestamp(time)} · {result}
            </button>
            <button
              type="button"
              className="min-h-11 px-2 underline"
              aria-expanded={inspect === time}
              aria-label={`Compare frames at ${timestamp(time)}`}
              onClick={() => {
                video.current.pause();
                setInspect(inspect === time ? null : time);
              }}
            >
              {inspect === time ? 'Hide' : 'Frames'}
            </button>
            <button
              className="min-h-11 px-2"
              type="button"
              aria-label={`Delete mark at ${timestamp(time)}`}
              onClick={() => {
                if (inspect === time) setInspect(null);
                setMarks(marks.filter((attempt) => attempt.time !== time));
              }}
            >
              Delete
            </button>
          </li>
        ))}
      </ol>
      {inspect !== null && <AttemptFrames key={inspect} src={src} time={inspect} player={video} />}
    </>
  );
}

export default function CoachFootage({ plan }) {
  const [src, setSrc] = useState(null);
  const picker = useRef(null);

  useEffect(() => {
    if (src) return () => URL.revokeObjectURL(src);
  }, [src]);

  return (
    <details
      className="ph-no-capture ph-no-capture-snapshot mt-4 min-w-0 rounded-2xl border border-border bg-card px-4 py-2 sm:px-6"
      onToggle={(event) => {
        if (!event.currentTarget.open) event.currentTarget.querySelector('video')?.pause();
      }}
    >
      <summary className="cursor-pointer py-3 font-semibold">
        Review a private clip (optional)
      </summary>
      <div className="mx-auto max-w-xl space-y-3 break-words pb-3 text-sm">
        <p>
          You review the footage and mark each try yourself. Nothing gets uploaded or saved.
          Changing clips, resetting or leaving this plan clears your marks.
        </p>
        <label className="block font-semibold">
          Choose a video
          <input
            ref={picker}
            className="mt-1 block min-h-11 w-full text-sm file:mr-2 file:min-h-11 file:px-3"
            type="file"
            accept="video/*"
            onChange={(event) => {
              const file = event.target.files[0];
              if (file) setSrc(URL.createObjectURL(file));
            }}
          />
        </label>
        {src && (
          <>
            <Review key={src} src={src} plan={plan} />
            <button
              type="button"
              className={control}
              onClick={() => {
                setSrc(null);
                picker.current.value = '';
                picker.current.focus();
              }}
            >
              Reset review
            </button>
          </>
        )}
      </div>
    </details>
  );
}
