import Head from 'next/head';
import Link from 'next/link';

const api = process.env.NEXT_PUBLIC_API_BASE_URL || 'https://api.thetrickbook.com/api';

export default function Creator({ name, works }) {
  return (
    <main className="container mx-auto max-w-3xl px-4 py-12">
      <Head>
        <title>{`${name} | Production credits | TrickBook`}</title>
      </Head>
      <p className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
        Production credits
      </p>
      <h1 className="mt-2 text-4xl font-black">{name}</h1>
      <p className="my-5 text-muted-foreground">
        Credits from published films and edits. Each source links to the original upload.
      </p>
      <ul className="space-y-4">
        {works.map((work) => (
          <li key={`${work.filmSlug}:${work.role}`} className="rounded-xl border p-5">
            <p className="mb-2 text-sm font-medium">
              {work.role}
              {work.releaseYear ? ` · Released ${work.releaseYear}` : ''}
            </p>
            <Link
              href={`/media/couch/${encodeURIComponent(work.filmSlug)}`}
              className="text-xl font-bold underline underline-offset-4"
            >
              {work.title}
            </Link>
            <p className="mt-4 text-sm text-muted-foreground">
              <a
                className="underline"
                href={work.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                {work.publisher}
              </a>{' '}
              · Reviewed {work.reviewedOn}
            </p>
          </li>
        ))}
      </ul>
    </main>
  );
}

export async function getServerSideProps({ params, res }) {
  res.setHeader('Cache-Control', 'no-store');
  const response = await fetch(`${api}/couch/creators/${encodeURIComponent(params.slug)}`);
  if (response.status === 404) return { notFound: true };
  if (!response.ok) throw new Error(`Creator lookup returned ${response.status}`);
  return { props: await response.json() };
}
