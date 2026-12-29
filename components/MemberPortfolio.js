import axios from 'axios';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import FeedVideo from './media/FeedVideo';
import { Button } from './ui/button';

const api = `${process.env.NEXT_PUBLIC_BASE_URL || 'https://api.thetrickbook.com'}/api/portfolios`;
const headers = (token) => ({ 'x-auth-token': token });

function Sample({ post }) {
  if (post.mediaType === 'video') return <FeedVideo post={post} />;
  return (
    <img
      src={post.image}
      alt="Member-selected work"
      className="aspect-square w-full rounded-lg bg-black object-contain"
      loading="lazy"
    />
  );
}

export function MemberPortfolio({ token, userId }) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    axios
      .get(`${api}/${userId}`, { headers: headers(token), signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setResult({ token, samples: data.samples });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult(null);
      });
    return () => controller.abort();
  }, [userId, token]);
  if (result?.token !== token || !result.samples?.length) return null;
  return (
    <section aria-label="Member portfolio" className="mb-8 rounded-xl border bg-card p-5">
      <h2 className="text-xl font-bold">Portfolio</h2>
      <p className="mb-4 text-sm text-muted-foreground">Roles are self-reported by this member.</p>
      <div className="grid gap-4 sm:grid-cols-3">
        {result.samples.map((post) => (
          <figure key={post._id}>
            <Sample post={post} />
            <figcaption className="mt-2 font-semibold">{post.role}</figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

export function PortfolioEditor({ token, userId }) {
  const [data, setData] = useState(null);
  const [items, setItems] = useState([]);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [reload, setReload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    axios
      .get(`${api}/me`, { headers: headers(token), signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        setData(data);
        setItems(data.selected.map((post) => ({ id: post._id, role: post.role })));
      })
      .catch(() => {
        if (!controller.signal.aborted) setMessage('Portfolio unavailable. Try again.');
      });
    return () => controller.abort();
  }, [token, reload]);

  async function save(remove) {
    setBusy(true);
    setMessage('');
    try {
      const options = { headers: headers(token) };
      if (remove) await axios.delete(`${api}/me`, options);
      else await axios.put(`${api}/me`, { items, adultConfirmed: confirmed }, options);
      setMessage(
        remove
          ? 'Portfolio removed. Your posts are unchanged.'
          : 'Portfolio published to your profile.',
      );
      setConfirmed(false);
      setData(null);
      setReload((value) => value + 1);
    } catch {
      setMessage(
        'Could not confirm this change. Reload to check your portfolio and post visibility.',
      );
    } finally {
      setBusy(false);
    }
  }

  const posts = data ? [...data.selected, ...data.available] : [];
  return (
    <section
      id="portfolio"
      aria-label="Edit portfolio"
      className="scroll-mt-24 space-y-4 rounded-xl border bg-card p-6"
    >
      <h2 className="text-xl font-semibold">Portfolio</h2>
      <p className="text-sm text-muted-foreground">
        Choose up to three recent public posts. Signed-in members can see them on your profile.
        Roles are self-reported, separate from editorial credits.
      </p>
      {data && !data.canPublish && (
        <p>
          Publishing requires an adult profile with discoverability and activity sharing enabled.
        </p>
      )}
      {data?.canPublish && !posts.length && (
        <p>
          No eligible posts yet.{' '}
          <Link className="underline" href="/media/feed/upload">
            Upload a public photo or video
          </Link>
        </p>
      )}
      {data?.canPublish && posts.length > 0 && (
        <fieldset disabled={busy} className="space-y-4">
          <legend className="text-sm font-semibold">Featured work ({items.length}/3)</legend>
          <div className="grid max-h-96 grid-cols-2 gap-4 overflow-y-auto p-1 sm:grid-cols-3">
            {posts.map((post, index) => {
              const selected = items.find((item) => item.id === post._id);
              return (
                <div key={post._id} className="min-w-0 space-y-2">
                  <Sample post={post} />
                  <label className="block text-sm">
                    Role in post {index + 1}
                    <select
                      className="block w-full rounded border bg-background p-2"
                      value={selected?.role || ''}
                      disabled={!selected && items.length >= 3}
                      onChange={(event) => {
                        const role = event.target.value;
                        setMessage('');
                        setConfirmed(false);
                        setItems((prev) =>
                          role
                            ? selected
                              ? prev.map((item) =>
                                  item.id === post._id ? { ...item, role } : item,
                                )
                              : [...prev, { id: post._id, role }]
                            : prev.filter((item) => item.id !== post._id),
                        );
                      }}
                    >
                      <option value="">Not featured</option>
                      {data.roles.map((role) => (
                        <option key={role}>{role}</option>
                      ))}
                    </select>
                  </label>
                </div>
              );
            })}
          </div>
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-1"
              checked={confirmed}
              onChange={(event) => setConfirmed(event.target.checked)}
            />
            I’m 18 or older, worked on these posts in the roles shown, and have permission to share
            them.
          </label>
          <Button type="button" disabled={!items.length || !confirmed} onClick={() => save(false)}>
            {data.published ? 'Update portfolio' : 'Publish portfolio'}
          </Button>
        </fieldset>
      )}
      {data?.published && (
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="outline" disabled={busy} onClick={() => save(true)}>
            Remove portfolio
          </Button>
          <Link className="text-sm underline" href={`/profile/${userId}`}>
            View profile
          </Link>
        </div>
      )}
      <output className="block text-sm">{message || (!data ? 'Loading portfolio…' : '')}</output>
      {message && !data && (
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setMessage('');
            setReload((value) => value + 1);
          }}
        >
          Reload portfolio
        </Button>
      )}
    </section>
  );
}
