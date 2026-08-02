import { notFound } from "next/navigation";
import { AlertTriangle, Activity } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { createServiceClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata = { title: "Dev logs · ReplyPilot" };

// Development-only observability page. In production this stays 404 until
// Step 4 adds owner auth (then: auth + DEV_LOGS_ENABLED required).

interface LogRow {
  id: string;
  level: "debug" | "info" | "warn" | "error" | "fatal";
  stage: string;
  scope: string;
  message: string;
  stack: string | null;
  context: unknown;
  created_at: string;
}

const LEVEL_STYLES: Record<LogRow["level"], string> = {
  debug: "bg-muted text-muted-foreground",
  info: "bg-blue-100 text-blue-800 dark:bg-blue-500/15 dark:text-blue-300",
  warn: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  error: "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300",
  fatal: "bg-red-600 text-white dark:bg-red-500",
};

const LEVELS = ["debug", "info", "warn", "error", "fatal"] as const;

// Plain helper (not a component/hook) so the Date.now() call doesn't trip
// the react-hooks purity lint rule, which flags impure calls made directly
// inside component bodies — irrelevant here since this runs fresh per
// request on the server, but the rule can't tell the difference.
function twentyFourHoursAgoIso(): string {
  return new Date(Date.now() - 24 * 3600_000).toISOString();
}

export default async function DevLogsPage({
  searchParams,
}: {
  searchParams: Promise<{ level?: string; scope?: string; stage?: string }>;
}) {
  const enabled =
    process.env.NODE_ENV === "development" &&
    process.env.DEV_LOGS_ENABLED === "true";
  if (!enabled) notFound();

  const { level, scope, stage } = await searchParams;

  const db = createServiceClient();
  let query = db
    .from("error_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);
  if (level && (LEVELS as readonly string[]).includes(level))
    query = query.eq("level", level);
  if (scope) query = query.ilike("scope", `${scope}%`);
  if (stage) query = query.eq("stage", stage);

  const { data, error } = await query;
  if (error) throw new Error(`dev/logs query failed: ${error.message}`);
  const logs = (data ?? []) as LogRow[];

  // Summary: errors/fatals in last 24h + latest error per scope.
  const { count: errCount } = await db
    .from("error_logs")
    .select("id", { count: "exact", head: true })
    .in("level", ["error", "fatal"])
    .gte("created_at", twentyFourHoursAgoIso());

  const latestErrorByScope = new Map<string, LogRow>();
  for (const row of logs) {
    if ((row.level === "error" || row.level === "fatal") && !latestErrorByScope.has(row.scope)) {
      latestErrorByScope.set(row.scope, row);
    }
  }

  const scopes = [...new Set(logs.map((l) => l.scope))];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Dev logs</h1>
        <p className="text-sm text-muted-foreground">
          Last 200 runtime log entries from <code>error_logs</code>. Development only.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <AlertTriangle className="size-4" aria-hidden />
              Errors + fatals, last 24h
            </CardTitle>
          </CardHeader>
          <CardContent>
            <span
              className={cn(
                "text-3xl font-semibold",
                (errCount ?? 0) > 0 ? "text-red-600 dark:text-red-400" : "",
              )}
            >
              {errCount ?? 0}
            </span>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <Activity className="size-4" aria-hidden />
              Latest error per scope
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            {latestErrorByScope.size === 0 ? (
              <p className="text-sm text-muted-foreground">None in view 🎉</p>
            ) : (
              [...latestErrorByScope.entries()].slice(0, 4).map(([s, row]) => (
                <p key={s} className="truncate text-xs">
                  <code className="font-medium">{s}</code>{" "}
                  <span className="text-muted-foreground">
                    {new Date(row.created_at).toLocaleTimeString("en-US")} — {row.message}
                  </span>
                </p>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Filters via plain GET form — no client JS needed */}
      <form className="flex flex-wrap items-end gap-3" method="get">
        <label className="flex flex-col gap-1 text-xs font-medium">
          Level
          <select
            name="level"
            defaultValue={level ?? ""}
            className="h-9 rounded-md border bg-background px-2 text-sm"
          >
            <option value="">All</option>
            {LEVELS.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Scope prefix
          <input
            name="scope"
            defaultValue={scope ?? ""}
            placeholder="e.g. api. or channel."
            className="h-9 w-48 rounded-md border bg-background px-2 text-sm"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Stage
          <input
            name="stage"
            defaultValue={stage ?? ""}
            placeholder="runtime"
            className="h-9 w-28 rounded-md border bg-background px-2 text-sm"
          />
        </label>
        <button
          type="submit"
          className="h-9 rounded-md border bg-primary px-3 text-sm font-medium text-primary-foreground"
        >
          Filter
        </button>
        {scopes.length > 0 && (
          <span className="text-xs text-muted-foreground">
            scopes in view: {scopes.slice(0, 6).join(", ")}
            {scopes.length > 6 ? "…" : ""}
          </span>
        )}
      </form>

      {logs.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            No log entries match. Trigger one: <code>curl localhost:3000/api/dev/test-error</code>
          </CardContent>
        </Card>
      ) : (
        <div className="divide-y overflow-hidden rounded-lg border bg-card">
          {logs.map((row) => (
            <details key={row.id} className="group px-4 py-3">
              <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2">
                <Badge className={cn("font-mono text-[11px]", LEVEL_STYLES[row.level])}>
                  {row.level}
                </Badge>
                <code className="text-xs font-medium">{row.scope}</code>
                <span className="min-w-0 flex-1 truncate text-sm">{row.message}</span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {new Date(row.created_at).toLocaleString("en-US", {
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  })}
                </span>
              </summary>
              <div className="mt-2 space-y-2 text-xs">
                <p className="text-muted-foreground">
                  stage: <code>{row.stage}</code>
                </p>
                {row.context != null && (
                  <pre className="overflow-x-auto rounded-md bg-muted p-3">
                    {JSON.stringify(row.context, null, 2)}
                  </pre>
                )}
                {row.stack && (
                  <pre className="overflow-x-auto rounded-md bg-muted p-3 text-red-700 dark:text-red-300">
                    {row.stack}
                  </pre>
                )}
              </div>
            </details>
          ))}
        </div>
      )}
    </div>
  );
}
