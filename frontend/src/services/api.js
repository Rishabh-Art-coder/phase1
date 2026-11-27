// Central axios instance - poore app me yahi use hoga (token interceptor Phase 2).
import axios from 'axios';
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  withCredentials: true,
});
