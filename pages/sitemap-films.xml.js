import { catalogSitemap } from '../lib/catalogSitemap';

export default function FilmsSitemap() {
  return null;
}

export const getServerSideProps = catalogSitemap('films');
