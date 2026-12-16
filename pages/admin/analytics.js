import {
  Activity,
  ArrowDown,
  Download,
  Eye,
  MousePointer,
  RefreshCw,
  Smartphone,
  UserPlus,
  Users,
} from 'lucide-react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { Component, useContext, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AuthContext } from '../../auth/AuthContext';
import AdminLayout from '../../components/AdminLayout';
import NewsletterAnalytics from '../../components/NewsletterAnalytics';
import {
  fetchAppStores,
  fetchAppUsers,
  fetchClientVersions,
  fetchCtas,
  fetchDownloads,
  fetchFeatureValue,
  fetchFunnel,
  fetchLtv,
  fetchOverview,
  fetchPages,
  fetchReferrers,
  fetchRetention,
  fetchScrollDepth,
  fetchSections,
  fetchTraffic,
  fetchWpr,
} from '../../lib/apiAnalytics';

class ChartErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <p className="text-muted-foreground mb-2">Chart failed to render</p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false })}
            className="text-sm text-yellow-500 flex items-center gap-1 hover:underline"
          >
            <RefreshCw className="w-3 h-3" /> Retry
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const COLORS = ['#fcf150', '#22c55e', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

const SECTION_ORDER = [
  'hero',
  'stats_bar',
  'features',
  'testimonials',
  'how_it_works',
  'community',
  'final_cta',
];

function StatCard({ label, value, icon: Icon, sub }) {
  return (
    <div className="bg-card border border-border rounded-xl p-5">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm text-muted-foreground">{label}</span>
        <Icon className="w-4 h-4 text-yellow-500" />
      </div>
      <p className="text-2xl font-bold text-foreground">
        {typeof value === 'number' ? value.toLocaleString() : value}
      </p>
      {sub && <p className="text-xs text-muted-foreground mt-1">{sub}</p>}
    </div>
  );
}

function ChartCard({ title, children, className = '' }) {
  return (
    <div className={`bg-card border border-border rounded-xl p-5 ${className}`}>
      <h3 className="text-sm font-semibold text-foreground mb-4">{title}</h3>
      {children}
    </div>
  );
}

function excludedNote(excluded) {
  if (!excluded) return null;
  const parts = [
    [excluded.admins, 'admin'],
    [excluded.bots, 'bot'],
    [excluded.flagged, 'flagged account'],
  ]
    .filter(([count]) => count > 0)
    .map(([count, noun]) => `${count} ${noun}${count === 1 ? '' : 's'}`);
  return parts.length ? `excludes ${parts.join(', ')}` : 'no accounts excluded';
}

function shortDate(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `${d.getMonth() + 1}/${d.getDate()}`;
}

// Weekly Progressing Riders: the north-star metric from the retention spec.
// Distinct riders with at least one meaningful action in a rolling seven-day window.
function WprCard({ wpr }) {
  if (!wpr?.current) {
    return (
      <ChartCard title="Weekly Progressing Riders">
        <p className="text-muted-foreground text-center py-8">not available yet</p>
      </ChartCard>
    );
  }
  const series = wpr.series || [];
  const peak = Math.max(1, ...series.map((week) => week.progressingRiders || 0));
  return (
    <ChartCard title="Weekly Progressing Riders">
      <div className="grid grid-cols-2 gap-3 mb-4">
        <StatCard
          label="This week"
          value={wpr.current.progressingRiders}
          icon={Activity}
          sub={excludedNote(wpr.excluded)}
        />
        <StatCard
          label="Depth"
          value={Number(wpr.current.depth || 0).toFixed(1)}
          icon={Users}
          sub={`${wpr.current.actions || 0} meaningful actions per rider`}
        />
      </div>
      <div
        className="flex items-end gap-1 h-24"
        role="img"
        aria-label="Weekly progressing riders, last weeks"
      >
        {series.map((week) => (
          <div key={week.weekStart} className="flex-1 flex flex-col items-center gap-1 min-w-0">
            <span className="text-[10px] text-muted-foreground">{week.progressingRiders}</span>
            <div
              className="w-full bg-yellow-500/80 rounded-t"
              style={{ height: `${Math.max(4, (week.progressingRiders / peak) * 64)}px` }}
              title={`${shortDate(week.weekStart)} to ${shortDate(week.weekEnd)}: ${week.progressingRiders} riders, ${week.actions} actions`}
            />
            <span className="text-[10px] text-muted-foreground truncate">
              {shortDate(week.weekStart)}
            </span>
          </div>
        ))}
      </div>
    </ChartCard>
  );
}

function timeAgo(dateStr) {
  if (!dateStr) return '—';
  const s = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (s < 60) return 'just now';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  return new Date(dateStr).toLocaleDateString();
}

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[#1a1a1a] border border-white/10 rounded-lg px-3 py-2 text-sm">
      <p className="text-gray-400 mb-1">{label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} style={{ color: p.color }}>
          {p.name}: <span className="font-semibold">{p.value?.toLocaleString()}</span>
        </p>
      ))}
    </div>
  );
}

export default function AnalyticsDashboard() {
  const { loggedIn, role, token } = useContext(AuthContext);
  const router = useRouter();
  const [trafficMode, setTrafficMode] = useState('filtered');
  const [days, setDays] = useState(30);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({});

  useEffect(() => {
    if (loggedIn === null) return;
    if (!loggedIn || role !== 'admin') {
      router.push('/login');
    }
  }, [loggedIn, role, router]);

  useEffect(() => {
    if (!token) return;
    let stale = false;
    setLoading(true);
    setData({});

    Promise.all([
      fetchOverview(token, days, trafficMode).catch(() => null),
      fetchTraffic(token, days, trafficMode).catch(() => []),
      fetchPages(token, days, trafficMode).catch(() => []),
      fetchSections(token, days, trafficMode).catch(() => []),
      fetchScrollDepth(token, days, trafficMode).catch(() => []),
      fetchCtas(token, days, trafficMode).catch(() => []),
      fetchAppStores(token, days, trafficMode).catch(() => []),
      fetchFunnel(token, days, trafficMode).catch(() => ({ steps: [] })),
      fetchReferrers(token, days, trafficMode).catch(() => []),
      fetchAppUsers(token, days).catch(() => null),
      fetchDownloads(token, days).catch(() => null),
      fetchRetention(token, days).catch(() => null),
      fetchFeatureValue(token, days).catch(() => null),
      fetchLtv(token).catch(() => null),
      fetchClientVersions(token, days).catch(() => null),
      fetchWpr(token, 8).catch(() => null),
    ])
      .then(
        ([
          overview,
          traffic,
          pages,
          sections,
          scrollDepth,
          ctas,
          appStores,
          funnel,
          referrers,
          appUsers,
          downloads,
          retention,
          featureValue,
          ltv,
          clientVersions,
          wpr,
        ]) => {
          if (stale) return;
          setData({
            overview: overview || {},
            traffic: traffic || [],
            pages: pages || [],
            sections: sections || [],
            scrollDepth: scrollDepth || [],
            ctas: ctas || [],
            appStores: appStores || [],
            funnel: funnel || { steps: [] },
            referrers: referrers || [],
            appUsers: appUsers || null,
            downloads: downloads || null,
            retention: retention || null,
            featureValue: featureValue || null,
            ltv: ltv || null,
            clientVersions: clientVersions || null,
            wpr: wpr || null,
          });
          setLoading(false);
        },
      )
      .catch(() => {
        if (stale) return;
        setData({});
        setLoading(false);
      });
    return () => {
      stale = true;
    };
  }, [token, days, trafficMode]);

  if (loggedIn === null || !loggedIn || role !== 'admin') return null;

  // Copy before sorting: recharts 3 stores chart data in an immer-based store
  // that freezes the array in place, so an in-place sort of state crashes on
  // the next re-render (e.g. when switching the day range).
  const sortedSections = [...(data.sections || [])].sort(
    (a, b) => SECTION_ORDER.indexOf(a.section) - SECTION_ORDER.indexOf(b.section),
  );

  const funnelSteps = data.funnel?.steps || [];
  const funnelMax = funnelSteps[0]?.count || 1;

  // Merge per-store daily downloads into one chart-friendly series
  const downloadsDaily = (() => {
    const byDate = {};
    for (const d of data.downloads?.ios?.daily || []) {
      byDate[d.date] = { ...byDate[d.date], date: d.date, ios: d.downloads };
    }
    for (const d of data.downloads?.android?.daily || []) {
      byDate[d.date] = { ...byDate[d.date], date: d.date, android: d.installs };
    }
    return Object.values(byDate).sort((a, b) => a.date.localeCompare(b.date));
  })();

  const appUsers = data.appUsers;

  return (
    <>
      <Head>
        <title>Analytics Dashboard | Admin | TrickBook</title>
      </Head>

      <AdminLayout>
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-8 gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Analytics Dashboard</h1>
            <p className="text-sm text-muted-foreground">
              Rider engagement, site performance & newsletter campaigns
            </p>
          </div>
          <div className="flex gap-2">
            {[7, 14, 30, 90].map((d) => (
              <button
                type="button"
                key={d}
                onClick={() => setDays(d)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  days === d
                    ? 'bg-yellow-500 text-black'
                    : 'bg-card border border-border text-muted-foreground hover:text-foreground'
                }`}
              >
                {d}d
              </button>
            ))}
          </div>
        </div>

        <NewsletterAnalytics token={token} days={days} />

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="animate-spin w-8 h-8 border-2 border-yellow-500 border-t-transparent rounded-full" />
            <span className="ml-3 text-muted-foreground">Loading analytics...</span>
          </div>
        ) : (
          <ChartErrorBoundary key={days}>
            {/* TrickBook App */}
            <h2 className="text-lg font-semibold text-foreground mb-4">TrickBook App</h2>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
              <StatCard
                label="Daily Active"
                value={appUsers?.dau ?? '—'}
                icon={Activity}
                sub="last 24h"
              />
              <StatCard
                label="Weekly Active"
                value={appUsers?.wau ?? '—'}
                icon={Activity}
                sub="last 7 days"
              />
              <StatCard
                label="Monthly Active"
                value={appUsers?.mau ?? '—'}
                icon={Activity}
                sub="last 30 days"
              />
              <StatCard label="Total Users" value={appUsers?.totalUsers ?? '—'} icon={Users} />
              <StatCard
                label="New Signups"
                value={appUsers?.newUsers30d ?? '—'}
                icon={UserPlus}
                sub={`${appUsers?.newUsers7d ?? 0} in last 7 days`}
              />
              <StatCard
                label="Last Signup"
                value={appUsers?.lastSignup?.name || '—'}
                icon={Smartphone}
                sub={timeAgo(appUsers?.lastSignup?.createdAt)}
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-4 gap-8 mb-8">
              <WprCard wpr={data.wpr} />

              <ChartCard title="Activation & Retention">
                <div className="grid grid-cols-2 gap-3 mb-4">
                  <StatCard
                    label="48h Activation"
                    value={
                      data.retention ? `${Math.round(data.retention.activationRate * 100)}%` : '—'
                    }
                    icon={Activity}
                    sub={`${data.retention?.activated || 0} of ${data.retention?.signups || 0} signups`}
                  />
                  {(data.retention?.retention || []).map((row) => (
                    <StatCard
                      key={row.label || row.day}
                      label={`${row.label || `D${row.day}`} Retention`}
                      value={
                        row.eligible ? `${Math.round((row.retained / row.eligible) * 100)}%` : '—'
                      }
                      icon={Users}
                      sub={
                        row.fromDay
                          ? `${row.retained}/${row.eligible} eligible, days ${row.fromDay} to ${row.toDay}`
                          : `${row.retained}/${row.eligible} eligible`
                      }
                    />
                  ))}
                </div>
                {data.retention?.excluded && (
                  <p className="text-xs text-muted-foreground">
                    {excludedNote(data.retention.excluded)}
                  </p>
                )}
              </ChartCard>

              <ChartCard title="Most-Valued Actions">
                <div className="space-y-2">
                  {(data.featureValue?.rows || []).slice(0, 8).map((row) => (
                    <div
                      key={row.event}
                      className="flex justify-between text-sm border-b border-border py-1"
                    >
                      <span className="text-foreground">{row.event.replaceAll('_', ' ')}</span>
                      <span className="text-muted-foreground">
                        {row.riders} riders · {row.actions} actions
                      </span>
                    </div>
                  ))}
                  {!data.featureValue?.rows?.length && (
                    <p className="text-muted-foreground text-center py-8">
                      No meaningful actions yet
                    </p>
                  )}
                </div>
              </ChartCard>

              <ChartCard title="LTV Run-Rate">
                <div className="grid grid-cols-2 gap-3">
                  <StatCard
                    label="Paying Riders"
                    value={data.ltv?.payingUsers ?? '—'}
                    icon={Users}
                    sub={`${Math.round((data.ltv?.paidConversionRate || 0) * 100)}% conversion`}
                  />
                  <StatCard
                    label="Est. MRR"
                    value={`$${((data.ltv?.estimatedMrrCents || 0) / 100).toFixed(0)}`}
                    icon={Activity}
                    sub="active subscriber run-rate"
                  />
                  <StatCard
                    label="Monthly ARPU"
                    value={`$${((data.ltv?.monthlyArpuCents || 0) / 100).toFixed(2)}`}
                    icon={Activity}
                    sub="across all riders"
                  />
                  <StatCard
                    label="LTV Proxy"
                    value={`$${((data.ltv?.ltvProxyCents || 0) / 100).toFixed(2)}`}
                    icon={Activity}
                    sub={`${data.ltv?.assumptions?.assumedLifetimeMonths || 12}-month assumption`}
                  />
                </div>
              </ChartCard>

              <ChartCard title="Active App Versions">
                <div className="space-y-2">
                  {(data.clientVersions?.versions || []).slice(0, 10).map((row) => (
                    <div
                      key={`${row.platform}-${row.appVersion}-${row.buildNumber}`}
                      className="flex justify-between text-sm border-b border-border py-1"
                    >
                      <span className="text-foreground">
                        {row.platform} {row.appVersion} ({row.buildNumber})
                      </span>
                      <span className="text-muted-foreground">
                        {row.installations} devices · {row.users} users
                      </span>
                    </div>
                  ))}
                  {!data.clientVersions?.versions?.length && (
                    <p className="text-muted-foreground text-center py-8">
                      No version heartbeats yet
                    </p>
                  )}
                </div>
              </ChartCard>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
              {/* Store Downloads */}
              <ChartCard title="App Downloads (store data)">
                {data.downloads ? (
                  <div>
                    <div className="space-y-3 mb-4">
                      {[
                        {
                          name: 'iOS App Store',
                          store: data.downloads.ios,
                          total: data.downloads.ios?.totalDownloads,
                          unit: 'downloads',
                        },
                        {
                          name: 'Google Play',
                          store: data.downloads.android,
                          total: data.downloads.android?.totalInstalls,
                          unit: 'installs',
                        },
                      ].map(({ name, store, total, unit }) => (
                        <div key={name} className="flex justify-between items-start text-sm gap-4">
                          <span className="text-foreground font-medium shrink-0">{name}</span>
                          {store?.configured && !store?.error ? (
                            <div className="text-right">
                              <span className="font-semibold text-foreground">
                                {(total ?? 0).toLocaleString()}
                              </span>
                              <span className="text-muted-foreground text-xs ml-1">
                                {unit} / {days}d
                              </span>
                              {store.activeDevices != null && (
                                <p className="text-xs text-muted-foreground">
                                  {store.activeDevices.toLocaleString()} active devices
                                </p>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground text-right">
                              {store?.error
                                ? `Error: ${store.error}`
                                : store?.note || 'Not configured'}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                    {downloadsDaily.length > 0 && (
                      <ResponsiveContainer width="100%" height={160}>
                        <LineChart data={downloadsDaily}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                          <XAxis
                            dataKey="date"
                            stroke="#666"
                            tick={{ fontSize: 11 }}
                            tickFormatter={(d) => d.slice(5)}
                          />
                          <YAxis stroke="#666" tick={{ fontSize: 11 }} allowDecimals={false} />
                          <Tooltip content={<CustomTooltip />} />
                          <Line
                            type="monotone"
                            dataKey="ios"
                            stroke="#3b82f6"
                            strokeWidth={2}
                            name="iOS"
                            dot={false}
                          />
                          <Line
                            type="monotone"
                            dataKey="android"
                            stroke="#22c55e"
                            strokeWidth={2}
                            name="Android"
                            dot={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                ) : (
                  <p className="text-muted-foreground text-center py-12">No download data yet</p>
                )}
              </ChartCard>

              {/* Latest App Activity */}
              <ChartCard title="Latest App Activity">
                {(appUsers?.latestActivity || []).length > 0 ? (
                  <div className="space-y-2">
                    {appUsers.latestActivity.map((a) => (
                      <div
                        key={a.type}
                        className="flex justify-between items-center text-sm py-1 border-b border-border"
                      >
                        <span className="text-foreground">{a.type}</span>
                        <span className="text-muted-foreground shrink-0">{timeAgo(a.when)}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted-foreground text-center py-12">No activity data yet</p>
                )}
              </ChartCard>
            </div>

            {/* Website */}
            <h2 className="text-lg font-semibold text-foreground mb-4">Website</h2>
            <TrafficQuality
              quality={data.overview?.quality}
              mode={trafficMode}
              onChange={setTrafficMode}
            />
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
              <StatCard label="Pageviews" value={data.overview?.pageviews || 0} icon={Eye} />
              <StatCard label="Sessions" value={data.overview?.uniqueSessions || 0} icon={Users} />
              <StatCard
                label="CTA Clicks"
                value={data.overview?.ctaClicks || 0}
                icon={MousePointer}
              />
              <StatCard
                label="App Store Clicks"
                value={data.overview?.appStoreClicks || 0}
                icon={Download}
              />
            </div>

            {/* Traffic Over Time */}
            <ChartCard title="Traffic Over Time" className="mb-8">
              {(data.traffic || []).length > 0 ? (
                <ResponsiveContainer width="100%" height={280}>
                  <LineChart data={data.traffic}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                    <XAxis
                      dataKey="date"
                      stroke="#666"
                      tick={{ fontSize: 12 }}
                      tickFormatter={(d) => d.slice(5)}
                    />
                    <YAxis stroke="#666" tick={{ fontSize: 12 }} />
                    <Tooltip content={<CustomTooltip />} />
                    <Line
                      type="monotone"
                      dataKey="pageviews"
                      stroke="#fcf150"
                      strokeWidth={2}
                      name="Pageviews"
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="uniqueVisitors"
                      stroke="#22c55e"
                      strokeWidth={2}
                      name="Sessions"
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-muted-foreground text-center py-12">No traffic data yet</p>
              )}
            </ChartCard>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
              {/* Conversion Funnel */}
              <ChartCard title="Funnel event counts">
                {funnelSteps.length > 0 ? (
                  <div className="space-y-3">
                    {funnelSteps.map((step, i) => {
                      const pct = funnelMax > 0 ? (step.count / funnelMax) * 100 : 0;
                      const dropoff =
                        i > 0 && funnelSteps[i - 1].count > 0
                          ? Math.round((1 - step.count / funnelSteps[i - 1].count) * 100)
                          : null;
                      return (
                        <div key={step.name}>
                          <div className="flex justify-between text-sm mb-1">
                            <span className="text-foreground">{step.name}</span>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-foreground">
                                {step.count.toLocaleString()}
                              </span>
                              {dropoff !== null && dropoff > 0 && (
                                <span className="text-xs text-red-400 flex items-center">
                                  <ArrowDown className="w-3 h-3" />
                                  {dropoff}%
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="w-full h-6 bg-white/5 rounded-md overflow-hidden">
                            <div
                              className="h-full rounded-md transition-all duration-500"
                              style={{
                                width: `${Math.max(pct, 2)}%`,
                                backgroundColor: COLORS[i % COLORS.length],
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-muted-foreground text-center py-12">No funnel data yet</p>
                )}
              </ChartCard>

              {/* Section Engagement */}
              <ChartCard title="Landing Page Section Engagement">
                {sortedSections.length > 0 ? (
                  <ResponsiveContainer width="100%" height={280}>
                    <BarChart data={sortedSections} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                      <XAxis type="number" stroke="#666" tick={{ fontSize: 12 }} />
                      <YAxis
                        type="category"
                        dataKey="section"
                        stroke="#666"
                        tick={{ fontSize: 11 }}
                        width={100}
                      />
                      <Tooltip content={<CustomTooltip />} />
                      <Bar dataKey="views" name="Views" radius={[0, 4, 4, 0]}>
                        {sortedSections.map((entry, i) => (
                          <Cell key={entry.section} fill={COLORS[i % COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-muted-foreground text-center py-12">No section data yet</p>
                )}
              </ChartCard>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
              {/* Scroll Depth */}
              <ChartCard title="Scroll Depth">
                {(data.scrollDepth || []).length > 0 ? (
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={data.scrollDepth}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                      <XAxis
                        dataKey="depth"
                        stroke="#666"
                        tick={{ fontSize: 12 }}
                        tickFormatter={(d) => `${d}%`}
                      />
                      <YAxis stroke="#666" tick={{ fontSize: 12 }} />
                      <Tooltip content={<CustomTooltip />} />
                      <Bar dataKey="count" name="Users" fill="#fcf150" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-muted-foreground text-center py-12">No scroll data yet</p>
                )}
              </ChartCard>

              {/* App Store Split */}
              <ChartCard title="App Store Clicks">
                {(data.appStores || []).length > 0 ? (
                  <div>
                    <ResponsiveContainer width="100%" height={160}>
                      <PieChart>
                        <Pie
                          data={data.appStores}
                          dataKey="clicks"
                          nameKey="store"
                          cx="50%"
                          cy="50%"
                          outerRadius={60}
                          label={({ store, clicks }) => `${store}: ${clicks}`}
                        >
                          {data.appStores.map((entry, i) => (
                            <Cell
                              key={`${entry.store}-${entry.location}`}
                              fill={COLORS[i % COLORS.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="space-y-2 mt-2">
                      {data.appStores.map((item) => (
                        <div
                          key={`${item.store}-${item.location}`}
                          className="flex justify-between text-sm"
                        >
                          <span className="text-muted-foreground">
                            {item.store} ({item.location})
                          </span>
                          <span className="font-medium text-foreground">{item.clicks}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-muted-foreground text-center py-12">No store click data yet</p>
                )}
              </ChartCard>

              {/* CTA Performance */}
              <ChartCard title="CTA Performance">
                {(data.ctas || []).length > 0 ? (
                  <div className="space-y-3">
                    {data.ctas.map((cta) => (
                      <div
                        key={`${cta.ctaName}-${cta.location}`}
                        className="flex justify-between items-center text-sm"
                      >
                        <div>
                          <span className="text-foreground font-medium">{cta.ctaName}</span>
                          <span className="text-muted-foreground text-xs ml-2">
                            ({cta.location})
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="font-semibold text-foreground">{cta.clicks}</span>
                          <span className="text-muted-foreground text-xs ml-1">clicks</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted-foreground text-center py-12">No CTA data yet</p>
                )}
              </ChartCard>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
              {/* Top Pages */}
              <ChartCard title="Top Pages">
                {(data.pages || []).length > 0 ? (
                  <div className="space-y-2 max-h-[300px] overflow-y-auto">
                    {data.pages.map((page) => (
                      <div
                        key={page.page}
                        className="flex justify-between items-center text-sm py-1 border-b border-border"
                      >
                        <span className="text-foreground truncate mr-4 max-w-[200px]">
                          {page.page}
                        </span>
                        <div className="flex gap-4 text-right shrink-0">
                          <span className="text-muted-foreground">
                            {page.uniqueVisitors} sessions
                          </span>
                          <span className="font-semibold text-foreground">{page.views} views</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted-foreground text-center py-12">No page data yet</p>
                )}
              </ChartCard>

              {/* Referrers */}
              <ChartCard title="Top Referrers">
                {(data.referrers || []).length > 0 ? (
                  <div className="space-y-2 max-h-[300px] overflow-y-auto">
                    {data.referrers.map((ref) => (
                      <div
                        key={ref.referrer}
                        className="flex justify-between items-center text-sm py-1 border-b border-border"
                      >
                        <span className="text-foreground truncate mr-4 max-w-[250px]">
                          {ref.referrer}
                        </span>
                        <span className="font-semibold text-foreground shrink-0">
                          {ref.visits} visits
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted-foreground text-center py-12">No referrer data yet</p>
                )}
              </ChartCard>
            </div>
          </ChartErrorBoundary>
        )}
      </AdminLayout>
    </>
  );
}

function TrafficQuality({ quality, mode, onChange }) {
  if (!quality) return <p role="alert">Traffic filtering unavailable. Counts may include bots.</p>;
  const rate = (row) =>
    row.sessions ? ((100 * row.signups) / row.sessions).toFixed(2) + '%' : 'N/A';
  return (
    <section className="mb-6 space-y-3 text-sm">
      <label className="flex gap-2 items-center">
        <input
          type="checkbox"
          checked={mode === 'all'}
          onChange={(e) => onChange(e.target.checked ? 'all' : 'filtered')}
        />
        Include suspected bots and automated browsers
      </label>
      <p className="text-muted-foreground">
        Sessions with automation signals (all traffic):{' '}
        {Object.entries(quality.breakdown)
          .map(([name, count]) => name + ': ' + count)
          .join(' / ') || 'None detected'}
        . Browser signatures are estimates.
      </p>
      <details>
        <summary className="cursor-pointer font-medium">
          Web signup conversion: {rate(quality)} ({quality.signups} of {quality.sessions} sessions)
        </summary>
        <p className="my-2 text-muted-foreground">
          First recorded campaign or referring site. Pageview and signup must share a session in
          this period. Up to 12 sources, ordered by converted sessions.
        </p>
        <table className="w-full text-left">
          <thead>
            <tr>
              <th>Source</th>
              <th>Sessions</th>
              <th>Converted</th>
              <th>Rate</th>
            </tr>
          </thead>
          <tbody>
            {quality.sources.map((row) => (
              <tr key={row.name}>
                <td className="break-all">{row.name}</td>
                <td>{row.sessions}</td>
                <td>{row.signups}</td>
                <td>{rate(row)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
