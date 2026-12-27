import { useEffect, useRef, useState } from 'react';

const offsets = [-1, -0.25, 0, 1];
const labels = ['1s before', '0.25s before', 'At mark', '1s after'];

// Use a second decoder so inspecting a mark never moves the rider's playhead.
export default function AttemptFrames({ src, time, player }) {
  const frames = useRef([]);
  const [status, setStatus] = useState('Reading frames…');
  const [available, setAvailable] = useState([]);
  useEffect(() => {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    let index = 0;
    let stopped = false;
    let flat = false;
    const found = [];
    function finish(message) {
      if (stopped) return;
      stopped = true;
      clearTimeout(timeout);
      video.onloadedmetadata = video.onseeked = video.onerror = null;
      video.removeAttribute('src');
      video.load();
      if (message) setStatus(message);
    }
    const timeout = setTimeout(
      () => finish('Frame preview timed out. Use slow motion instead.'),
      12000,
    );
    function seek() {
      while (index < offsets.length) {
        const target = time + offsets[index];
        if (target >= 0 && target < video.duration) {
          video.currentTime = target;
          return;
        }
        index++;
      }
      const advice = [];
      if (!found.includes(0)) advice.push('Start recording earlier to show the approach.');
      if (!found.includes(3)) advice.push('Keep filming after landing to show the ride away.');
      if (flat) advice.push('A sampled frame has very little contrast. Check visibility.');
      finish(
        advice.join(' ') ||
          'Compare the approach and ride away. If the landing is hidden, mark it unclear.',
      );
    }
    video.onerror = () => finish('Frame preview unavailable. Use slow motion instead.');
    video.onloadedmetadata = seek;
    video.onseeked = () => {
      if (stopped) return;
      try {
        const canvas = frames.current[index];
        const scale = Math.min(320 / video.videoWidth, 320 / video.videoHeight, 1);
        canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
        canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
        let min = 255,
          max = 0;
        for (let i = 0; i < data.length; i += 16) {
          const light = (data[i] + 2 * data[i + 1] + data[i + 2]) / 4;
          min = Math.min(min, light);
          max = Math.max(max, light);
        }
        flat ||= max - min < 12;
        found.push(index++);
        setAvailable([...found]);
        seek();
      } catch {
        finish('Could not read this frame. Use slow motion instead.');
      }
    };
    video.src = src;
    return () => finish();
  }, [src, time]);
  return (
    <section aria-label="Attempt frames" className="space-y-2">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {offsets.map((offset, i) => (
          <button
            key={offset}
            type="button"
            disabled={!available.includes(i)}
            className="min-h-11 overflow-hidden rounded border border-border bg-background text-xs disabled:opacity-50"
            onClick={() => {
              player.current.pause();
              player.current.currentTime = time + offset;
            }}
          >
            <canvas
              className="aspect-video w-full bg-black object-contain"
              ref={(node) => {
                frames.current[i] = node;
              }}
            />
            <span className="block py-2">{labels[i]}</span>
          </button>
        ))}
      </div>
      <p aria-live="polite">{status}</p>
    </section>
  );
}
