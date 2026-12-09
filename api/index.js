// Vercel serverless entry: serves the whole Express API under /api/*.
// backend/dist is produced by `npm run vercel-build` before functions are bundled.
const app = require('../backend/dist/app.js').default

module.exports = app
