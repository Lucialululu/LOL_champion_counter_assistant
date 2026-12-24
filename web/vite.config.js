import { defineConfig } from 'vite';
import counters from './api/counters.js';

// Runs the Vercel function locally, so "npm run dev" needs no Vercel account.
const api = (server) => { server.middlewares.use('/api/counters', (req, res) => counters(req, res)); };

export default defineConfig({
  plugins: [{ name: 'local-api', configureServer: api, configurePreviewServer: api }],
});
