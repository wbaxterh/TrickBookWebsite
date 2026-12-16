import axios from 'axios';

const API_URL = 'https://api.thetrickbook.com/api/analytics';
const CLIENT_API_URL = 'https://api.thetrickbook.com/api/client';

async function get(path, token, days = 30, traffic) {
  const response = await axios.get(
    `${API_URL}${path}?days=${days}${traffic === 'all' ? '&traffic=all' : ''}`,
    {
      headers: { 'x-auth-token': token },
    },
  );
  return response.data;
}

export const fetchOverview = (token, days, traffic) =>
  get('/dashboard/overview', token, days, traffic);
export const fetchTraffic = (token, days, traffic) =>
  get('/dashboard/traffic', token, days, traffic);
export const fetchPages = (token, days, traffic) => get('/dashboard/pages', token, days, traffic);
export const fetchSections = (token, days, traffic) =>
  get('/dashboard/sections', token, days, traffic);
export const fetchScrollDepth = (token, days, traffic) =>
  get('/dashboard/scroll-depth', token, days, traffic);
export const fetchCtas = (token, days, traffic) => get('/dashboard/ctas', token, days, traffic);
export const fetchAppStores = (token, days, traffic) =>
  get('/dashboard/app-stores', token, days, traffic);
export const fetchFunnel = (token, days, traffic) => get('/dashboard/funnel', token, days, traffic);
export const fetchReferrers = (token, days, traffic) =>
  get('/dashboard/referrers', token, days, traffic);
export const fetchAppUsers = (token, days) => get('/dashboard/app-users', token, days);
export const fetchDownloads = (token, days) => get('/dashboard/downloads', token, days);
export async function fetchRetention(token, days) {
  const weeks = Math.max(4, Math.ceil(days / 7));
  const response = await axios.get(`${API_URL}/dashboard/retention?weeks=${weeks}`, {
    headers: { 'x-auth-token': token },
  });
  return response.data;
}
export const fetchFeatureValue = (token, days) => get('/dashboard/feature-value', token, days);
// Weekly Progressing Riders: distinct riders with a meaningful action per rolling week.
export async function fetchWpr(token, weeks = 8) {
  const response = await axios.get(`${API_URL}/dashboard/wpr?weeks=${weeks}`, {
    headers: { 'x-auth-token': token },
  });
  return response.data;
}
export const fetchLtv = (token) => get('/dashboard/ltv', token);
export async function fetchClientVersions(token, days) {
  const response = await axios.get(`${CLIENT_API_URL}/admin/versions?days=${days}`, {
    headers: { 'x-auth-token': token },
  });
  return response.data;
}
