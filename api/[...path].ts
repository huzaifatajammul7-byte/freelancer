import handler from '../server/handler.ts';

// Catch-all so every nested route (/api/auth/login, /api/projects/101/award, ...)
// reaches Express with the original request path intact.
export default handler;
