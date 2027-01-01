import { eventReturnPath, eventSignupLink } from '../onboarding';

test('an event invitation keeps its destination through account creation', () => {
  const signup = new URL(eventSignupLink('tampa-pro-2027'), 'https://thetrickbook.com');
  expect(eventReturnPath(Object.fromEntries(signup.searchParams))).toBe('/events/tampa-pro-2027');
  expect(eventReturnPath({ source: 'shop', event: 'tampa-pro-2027' })).toBeNull();
});

test.each([
  '//other.example',
  '../login',
  'jam?redirect=/login',
  '%2F',
  ['jam'],
  undefined,
])('does not turn untrusted event input into a redirect: %p', (event) => {
  expect(eventReturnPath({ source: 'event', event })).toBeNull();
  expect(eventSignupLink(event)).toBe('/signup');
});
