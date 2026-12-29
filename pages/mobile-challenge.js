import Head from 'next/head';
import Turnstile from '../components/Turnstile';

function sendToken(token) {
  window.ReactNativeWebView?.postMessage(token);
}

// The native signup WebView loads this HTTPS origin, never a local HTML string.
export default function MobileChallenge() {
  return (
    <>
      <Head>
        <title>TrickBook security check</title>
        <meta name="robots" content="noindex,nofollow" />
      </Head>
      <Turnstile action="signup" onToken={sendToken} />
    </>
  );
}
