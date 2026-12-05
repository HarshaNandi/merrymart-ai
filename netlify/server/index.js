import app from '../../server/index.js';

// Netlify Server accepts Express apps directly; no serverless-http wrapper.
export default app;
export const config = { path: '/api/*' };
