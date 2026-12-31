import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  Download,
  MapPin,
  MessageCircle,
  Play,
  Sparkles,
  Target,
  Users,
} from 'lucide-react';
import localFont from 'next/font/local';
import Head from 'next/head';
import Image from 'next/image';
import Link from 'next/link';
import { useTranslation } from 'next-i18next';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { useContext, useEffect } from 'react';
import { AuthContext } from '../auth/AuthContext';
import FeatureShowcase from '../components/FeatureShowcase';
import { trackAppStoreClick, trackCtaClick, trackHeroVariant } from '../lib/analytics';
import { useScrollDepthTracking, useSectionViewTracking } from '../lib/useScrollTracking';
import nextI18NextConfig from '../next-i18next.config';
import styles from '../styles/RiderHero.module.css';

const display = localFont({
  src: '../styles/barlow-condensed/files/barlow-condensed-latin-900-italic.woff2',
  weight: '900',
  style: 'italic',
  display: 'swap',
});

const explore = [
  { key: 'learn', href: '/trickipedia', icon: Target },
  { key: 'ride', href: '/spots', icon: MapPin },
  { key: 'events', href: '/events', icon: CalendarDays },
  { key: 'scene', href: '/riders', icon: Users },
];

function AppStoreBadges({ location = 'unknown' }) {
  const { t } = useTranslation('home');
  return (
    <div className={styles.stores}>
      <a
        href="https://apps.apple.com/us/app/the-trick-book/id6446022788"
        target="_blank"
        rel="noopener noreferrer"
        className="transition-transform hover:-translate-y-0.5"
        onClick={() => trackAppStoreClick('ios', location)}
      >
        <Image
          src="/Download_on_the_App_Store_Badge_US-UK_RGB_blk_092917.svg"
          width={150}
          height={50}
          alt={t('badges.appStoreAlt')}
        />
      </a>
      <a
        href="https://play.google.com/store/apps/details?id=com.thetrickbook.trickbook"
        target="_blank"
        rel="noopener noreferrer"
        className="transition-transform hover:-translate-y-0.5"
        onClick={() => trackAppStoreClick('android', location)}
      >
        <Image
          src="/google-play-badge.svg"
          width={168}
          height={50}
          alt={t('badges.googlePlayAlt')}
          className="rounded-lg border border-white/60"
        />
      </a>
    </div>
  );
}

export default function Home() {
  const { t } = useTranslation('home');
  const { loggedIn } = useContext(AuthContext);
  useScrollDepthTracking();

  const heroRef = useSectionViewTracking('hero_intent');
  const companionRef = useSectionViewTracking('kaori_companion');
  const appRef = useSectionViewTracking('app_conversion');

  useEffect(() => trackHeroVariant('boardsports-five'), []);

  return (
    <>
      <Head>
        <title>{t('meta.title')}</title>
        <link rel="icon" href="/favicon.png" />
        <meta name="description" content={t('meta.description')} />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="robots" content="index, follow" />
        <link rel="canonical" href="https://thetrickbook.com/" />
        <meta name="author" content="TrickBook" />
        <meta name="keywords" content={t('meta.keywords')} />
        <meta property="og:title" content={t('meta.title')} />
        <meta property="og:description" content={t('meta.ogDescription')} />
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://thetrickbook.com" />
      </Head>

      <div className="bg-[#080908] text-white">
        <section ref={heroRef} className={styles.hero} dir="ltr">
          <div className={styles.art}>
            <Image
              className={styles.skate}
              alt=""
              src="/hero-skate.webp"
              width={723}
              height={850}
              priority
              unoptimized
            />
            <Image
              className={styles.snow}
              alt=""
              src="/hero-snow.webp"
              width={760}
              height={816}
              priority
              unoptimized
            />
            <Image
              className={styles.wake}
              alt=""
              src="/hero-wake.webp"
              width={227}
              height={551}
              priority
              unoptimized
            />
            <Image
              className={styles.scooter}
              alt=""
              src="/hero-scooter.webp"
              width={509}
              height={700}
              priority
              unoptimized
            />
            <div className={styles.phone}>
              <Image
                src="/features/trickipedia.jpg"
                width={780}
                height={1688}
                sizes="(max-width: 767px) 140px, (max-width: 1480px) 17vw, 256px"
                alt={t('showcase.trickipedia.alt')}
                priority
              />
            </div>
            <Image
              className={styles.surf}
              alt=""
              src="/hero-surf.webp"
              width={435}
              height={445}
              priority
              unoptimized
            />
          </div>
          <div className={styles.copy}>
            <h1
              className={`${display.className} mb-4 text-[min(13.5vw,78px)] uppercase leading-[0.88] tracking-[-0.025em] md:text-[min(8.4vw,128px)]`}
            >
              {t('intent.headline.line1')}{' '}
              <span className="block text-yellow-300">{t('intent.headline.line2')}</span>{' '}
              {t('intent.headline.line3')}
            </h1>
            <p className="mb-4 max-w-[26rem] text-base leading-snug text-gray-100 md:max-w-[42vw] lg:max-w-[26rem] lg:text-lg">
              {t('intent.subline')}
            </p>
            <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2">
              <Link
                href={loggedIn ? '/trickbook' : '/signup'}
                className="inline-flex items-center gap-3 rounded-lg bg-yellow-300 px-5 py-3 font-bold !text-black no-underline transition-colors hover:bg-yellow-200"
                onClick={() => trackCtaClick(loggedIn ? 'open_trickbook' : 'join_free', 'hero')}
              >
                {t(loggedIn ? 'intent.open' : 'intent.join')} <ArrowRight aria-hidden size={20} />
              </Link>
              <a
                href="#features"
                className="py-3 text-sm font-semibold !text-white underline underline-offset-4 hover:!text-yellow-300"
                onClick={() => trackCtaClick('see_features', 'hero')}
              >
                {t('product.heroCta')}
              </a>
            </div>
            <AppStoreBadges location="homepage_hero" />
          </div>
        </section>

        <nav aria-label={t('intent.explore')} className="border-y border-white/10 bg-[#101110]">
          <div className="mx-auto grid max-w-[1440px] grid-cols-2 px-[4vw] md:grid-cols-4 xl:px-12">
            {explore.map(({ key, href, icon: Icon }) => (
              <Link
                key={key}
                href={href}
                onClick={() => trackCtaClick(key, 'home_explore')}
                className="group flex items-center gap-2 px-2 py-5 text-sm font-bold !text-white no-underline hover:!text-yellow-300 lg:gap-4 lg:px-6 lg:py-8 lg:text-lg"
              >
                <Icon aria-hidden className="h-5 w-5 shrink-0 text-yellow-300" />
                {t(`intent.${key}.title`)}
                <ArrowUpRight
                  aria-hidden
                  className="ml-auto hidden h-4 w-4 text-gray-400 group-hover:text-yellow-300 lg:block"
                />
              </Link>
            ))}
          </div>
        </nav>

        <section id="features" className="border-b border-white/5 py-20 md:py-28">
          <div className="container mx-auto px-4">
            <div className="mx-auto mb-14 max-w-3xl text-center">
              <p className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-yellow-300">
                {t('product.eyebrow')}
              </p>
              <h2 className="mb-5 text-4xl font-black tracking-tight md:text-6xl">
                {t('product.title')}
              </h2>
            </div>
            <FeatureShowcase />
          </div>
        </section>

        <section ref={companionRef} className="relative overflow-hidden py-20 md:py-28">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_75%_45%,rgba(56,189,248,0.12),transparent_30%)]" />
          <div className="relative container mx-auto px-4">
            <div className="grid items-center gap-12 lg:grid-cols-2">
              <div>
                <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-sky-300/20 bg-sky-300/10 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-sky-200">
                  <Sparkles className="h-4 w-4" /> {t('kaori.badge')}
                </div>
                <h2 className="mb-5 text-4xl font-black tracking-tight md:text-6xl">
                  {t('kaoriSimple.title')}
                </h2>
                <p className="mb-8 max-w-xl text-lg leading-relaxed text-gray-400">
                  {t('kaori.description')}
                </p>
                <Link
                  href={loggedIn ? '/kaori-live' : '/signup'}
                  className="inline-flex items-center gap-2 rounded-xl border border-sky-300/30 bg-sky-300/10 px-6 py-3 font-bold !text-sky-200 no-underline hover:bg-sky-300/15 hover:!text-sky-100"
                  onClick={() => trackCtaClick('meet_kaori', 'kaori_companion')}
                >
                  <MessageCircle className="h-4 w-4" /> {t('kaori.cta')}{' '}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
              <div className="rounded-3xl border border-white/10 bg-[#111720] p-6 shadow-2xl">
                <p className="ml-auto mb-4 max-w-[85%] rounded-2xl rounded-br-sm bg-white/10 px-4 py-3 text-sm text-gray-200">
                  {t('kaori.userMessage')}
                </p>
                <p className="mb-4 max-w-[90%] rounded-2xl rounded-bl-sm bg-sky-300/10 px-4 py-3 text-sm leading-relaxed text-sky-50">
                  {t('kaori.reply')}
                </p>
                <span className="inline-flex items-center gap-2 text-xs font-bold text-sky-300">
                  <Play className="h-4 w-4" /> {t('kaori.voiceHint')}
                </span>
              </div>
            </div>
          </div>
        </section>

        <section ref={appRef} className="border-t border-white/5 bg-[#0d0e0d] py-20 md:py-28">
          <div className="container mx-auto px-4">
            <div className="mx-auto grid max-w-5xl items-center gap-10 overflow-hidden rounded-[2rem] border border-yellow-300/15 bg-[linear-gradient(135deg,rgba(250,204,21,0.10),rgba(255,255,255,0.025))] p-8 md:grid-cols-[1fr_auto] md:p-14">
              <div>
                <p className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-yellow-300">
                  {t('appCta.eyebrow')}
                </p>
                <h2 className="mb-4 text-4xl font-black tracking-tight md:text-5xl">
                  {t('appCta.title')}
                </h2>
                <p className="mb-8 max-w-xl text-lg leading-relaxed text-gray-300">
                  {t('appCta.text')}
                </p>
                <div className="mb-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-gray-400">
                  {['free', 'fast', 'private'].map((key) => (
                    <span key={key} className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-emerald-300" />
                      {t(`appCta.${key}`)}
                    </span>
                  ))}
                </div>
                <AppStoreBadges location="homepage_app_value" />
              </div>
              <div className="hidden h-36 w-36 items-center justify-center rounded-3xl bg-yellow-300 text-black md:flex">
                <Download className="h-14 w-14" />
              </div>
            </div>
            <details className="mx-auto mt-6 max-w-5xl text-sm leading-relaxed text-gray-400">
              <summary className="cursor-pointer hover:text-white">{t('intent.credits')}</summary>
              <ul className="mt-3 space-y-1">
                <li>
                  <a href="https://www.flickr.com/photos/czar_hey/53461284709/">Scooter Air</a> by
                  Enoch Leung. Original and mirrored, outlined cutout:{' '}
                  <a href="https://creativecommons.org/licenses/by-sa/2.0/">CC BY-SA 2.0</a>.
                </li>
                <li>
                  <a href="https://commons.wikimedia.org/wiki/File:Surfing_in_a_one-piece_swimsuit_(cropped).jpg">
                    Surfing in a one-piece swimsuit
                  </a>{' '}
                  by Phuket@photographer.net. Cropped and outlined under{' '}
                  <a href="https://creativecommons.org/licenses/by/2.0/">CC BY 2.0</a>.
                </li>
                <li>
                  Skateboarding by{' '}
                  <a href="https://unsplash.com/photos/fQELbkwlyLM">Ilya Yarmosh</a> and
                  snowboarding by{' '}
                  <a href="https://unsplash.com/photos/f1U_gskGxxo">Alessandro Maculotti</a> on
                  Unsplash. Wakeboarding by TrickBook.
                </li>
              </ul>
            </details>
          </div>
        </section>
      </div>
    </>
  );
}

export async function getStaticProps({ locale }) {
  return {
    props: {
      ...(await serverSideTranslations(locale ?? 'en', ['common', 'home'], nextI18NextConfig)),
    },
  };
}
