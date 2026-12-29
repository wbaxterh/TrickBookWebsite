import Script from 'next/script';
import { useEffect, useRef, useState } from 'react';

const sitekey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

export default function Turnstile({ action, onToken }) {
  const container = useRef(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!ready || !sitekey) return;
    const widget = window.turnstile.render(container.current, {
      sitekey,
      action,
      size: 'flexible',
      callback: (token) => {
        setFailed(false);
        onToken(token);
      },
      'expired-callback': () => onToken(''),
      'timeout-callback': () => onToken(''),
      'error-callback': () => {
        onToken('');
        setFailed(true);
      },
    });
    return () => window.turnstile.remove(widget);
  }, [ready, action, onToken]);
  return (
    <div>
      {sitekey && (
        <Script
          src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
          onReady={() => setReady(true)}
          onError={() => setFailed(true)}
        />
      )}
      <div ref={container} />
      {(!sitekey || failed) && (
        <p role="alert">Security check unavailable. Reload the page and try again.</p>
      )}
    </div>
  );
}
