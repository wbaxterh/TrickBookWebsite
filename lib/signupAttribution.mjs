export const SIGNUP_TOUCH_COOKIE = '__Secure-tb-signup-touch';

export function prepareSignupAttribution(touch, sessionId) {
  const out = { sessionId };
  if (typeof touch?.landing_path === 'string') {
    out.landing_path = touch.landing_path.split(/[?#]/)[0].slice(0, 240);
  }
  try {
    const ref = new URL(touch?.initial_referrer);
    if (/^https?:$/.test(ref.protocol)) out.initial_referrer = ref.origin;
  } catch {}
  for (const key of ['utm_source', 'utm_medium', 'utm_campaign']) {
    const value = touch?.[key];
    if (typeof value === 'string') out[key] = value.slice(0, 100);
  }
  return out;
}

export function readSignupTouch(value) {
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}
