import { sendXml } from '../lib/catalogSitemap';

export default function SitemapIndex() {
  return null;
}

export function getServerSideProps({ res }) {
  const entries = ['core', 'riders', 'shops', 'films', 'spots'].map(
    (name) => `<sitemap><loc>https://thetrickbook.com/sitemap-${name}.xml</loc></sitemap>`,
  );
  return sendXml(res, 'sitemapindex', entries);
}
