import "server-only";
import { log } from "@/lib/logger";

// AppError: expected, user-facing failures (bad input, not found, blocked
// send window…). Anything else that escapes a route is a bug → fatal log +
// generic message, never a stack trace to the client.

export class AppError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 400,
  ) {
    super(message);
    this.name = "AppError";
  }
}

type RouteContext = { params: Promise<Record<string, string>> };
type Handler = (req: Request, ctx: RouteContext) => Promise<Response>;

export function withErrorHandler(scope: string, handler: Handler): Handler {
  return async (req, ctx) => {
    try {
      return await handler(req, ctx);
    } catch (err) {
      if (err instanceof AppError) {
        await log("error", scope, `${err.code}: ${err.message}`, {
          context: { method: req.method, path: new URL(req.url).pathname },
        });
        return Response.json(
          { error: { code: err.code, message: err.message } },
          { status: err.status },
        );
      }
      const message = err instanceof Error ? err.message : String(err);
      const stack = err instanceof Error ? err.stack : undefined;
      await log("fatal", scope, message, {
        stack,
        context: { method: req.method, path: new URL(req.url).pathname },
      });
      return Response.json(
        {
          error: {
            code: "internal_error",
            message: "Something went wrong. Please try again.",
          },
        },
        { status: 500 },
      );
    }
  };
}
