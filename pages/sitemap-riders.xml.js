import { catalogSitemap } from '../lib/catalogSitemap';

export default function RidersSitemap() {
  return null;
}

export const getServerSideProps = catalogSitemap('riders');
