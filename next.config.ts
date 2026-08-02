import type { NextConfig } from "next";
import { EMBED_ALLOWED_ORIGINS } from "./src/lib/demo/allowedOrigins";

// Embed domains allowed to frame /embed — the public demo page. Everything
// else in the app explicitly refuses to be framed (defense in depth; no
// route here handles anything sensitive today, but this is the right
// default regardless). Local-dev entries are low real-world risk:
// frame-ancestors is checked against the *viewer's* browser context, so an
// attacker can't leverage "the victim's own localhost" as an origin from
// the outside.

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        // Default: refuse to be framed anywhere. Relying only on the CSP
        // frame-ancestors directive (not X-Frame-Options too) means the
        // /embed override below — same header key — cleanly replaces this
        // for that one route instead of the two conflicting.
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'none';" },
        ],
      },
      {
        source: "/embed",
        headers: [
          {
            key: "Content-Security-Policy",
            value: `frame-ancestors 'self' ${EMBED_ALLOWED_ORIGINS.join(" ")};`,
          },
        ],
      },
    ];
  },
};

export default nextConfig;
