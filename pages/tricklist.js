import { Typography } from '@mui/material';
import Head from 'next/head';
import Link from 'next/link';
import PageHeader from '../components/PageHeader';
import styles from '../styles/trickipedia.module.css';

export default function Trickipedia() {
  return (
    <>
      <Head>
        <title>The Trick Book - Trickipedia</title>
        <link rel="icon" href="/favicon.png" />
        <meta
          name="description"
          content="Learn action sports tricks with step-by-step instructions, tutorials and progression paths."
        />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="robots" content="index, follow" />
        <link rel="canonical" href="https://thetrickbook.com/trickipedia" />
        <meta name="author" content="Wes Huber" />
        <meta
          name="keywords"
          content="Trick, Book, Skateboarding, Snowboarding, Trickbook, TheTrickBook, App"
        />
      </Head>
      <div className={`mx-auto w-full px-3 ${styles.trickipediaContainer}`}>
        <PageHeader title="Trickipedia" col="w-full sm:w-1/3" />
        <section className={`my-5 p-5 ${styles.missionStatement}`}>
          <Typography variant="h2">Trickipedia</Typography>
          <Typography variant="h5">Choose a category / sport</Typography>
          <Link
            href="/coach"
            className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-yellow-400 px-4 font-bold text-black hover:bg-yellow-300"
          >
            Plan a session with Kaori Coach
          </Link>
        </section>
        <section className={`m-5 ${styles.aboutUs}`}>
          {[
            'Skateboarding',
            'Snowboarding',
            'BMX',
            'Scooter',
            'Surfing',
            'Inline Skating',
            'Longboarding',
          ].map((sport) => (
            <Typography key={sport} variant="h2">
              <Link href={`/trickipedia/${sport.toLowerCase().replace(/\s+/g, '-')}`}>{sport}</Link>
            </Typography>
          ))}
        </section>
      </div>
    </>
  );
}
