// Origins trusted to embed /embed (checked via CSP frame-ancestors, see
// next.config.ts) and to call /api/demo/generate-reply directly (checked via
// the Origin header, see that route) — same trust boundary, one source of
// truth so the two checks can't drift apart.
export const EMBED_ALLOWED_ORIGINS = [
  "https://sabertabatabaei.com",
  "https://www.sabertabatabaei.com",
  // Local dev convenience — see next.config.ts for why this is low risk.
  "http://localhost:3000",
  "http://localhost:3001",
];
