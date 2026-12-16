import { catalogSitemap } from '../lib/catalogSitemap';

export default function SpotsSitemap() {
  return null;
}

export const getServerSideProps = catalogSitemap('spots');
