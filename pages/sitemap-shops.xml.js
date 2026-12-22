import { catalogSitemap } from '../lib/catalogSitemap';

export default function ShopsSitemap() {
  return null;
}

export const getServerSideProps = catalogSitemap('shops');
