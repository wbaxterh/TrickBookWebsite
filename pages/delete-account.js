import Head from 'next/head';

export default function DeleteAccount() {
  return (
    <main className="mx-auto max-w-xl px-6 py-16 space-y-6 text-foreground">
      <Head>
        <title>Delete your TrickBook account | The Trick Book</title>
      </Head>
      <h1 className="text-3xl font-bold">Delete your TrickBook account</h1>
      <p>
        You can request permanent deletion without installing the app. Email us from your account
        address with your rider name. Never send your password or verification code.
      </p>
      <a
        className="block underline font-semibold"
        href="mailto:support@thetrickbook.com?subject=Delete%20my%20TrickBook%20account"
      >
        Request deletion at support@thetrickbook.com
      </a>
      <p>
        After we verify ownership, we aim to delete your profile, progress, lists, posts, uploaded
        media and associated messages within 30 days. We may retain records needed for legal,
        billing or safety obligations for as long as required.
      </p>
      <p>
        Cancel Plus separately through your original billing provider to prevent future charges.
        Deletion does not request a refund.
      </p>
      <a href="/privacy-policy" className="underline">
        Privacy policy
      </a>
    </main>
  );
}
