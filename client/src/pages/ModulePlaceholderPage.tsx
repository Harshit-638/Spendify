import { Link } from "react-router-dom";
import { ArrowLeft, Database } from "lucide-react";

interface ModulePlaceholderPageProps {
  title: string;
  description: string;
  tablesReady: string[];
}

export function ModulePlaceholderPage({
  title,
  description,
  tablesReady,
}: ModulePlaceholderPageProps) {
  return (
    <div className="mx-auto max-w-2xl">
      <div className="lunar-card rounded-3xl p-6 sm:p-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-violet-400/30 bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-200">
          <Database className="h-3.5 w-3.5" />
          <span>Phase 1 Schema Provisioned</span>
        </div>

        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-white">
          {title}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-300">
          {description}
        </p>

        <div className="mt-5 rounded-2xl border border-slate-800 bg-slate-950/50 p-4">
          <p className="text-xs font-medium text-slate-400">
            Neon PostgreSQL tables ready for this module:
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {tablesReady.map((table) => (
              <code
                key={table}
                className="rounded-lg border border-slate-700/70 bg-slate-900 px-2.5 py-1 text-xs text-emerald-300"
              >
                {table}
              </code>
            ))}
          </div>
        </div>

        <Link
          to="/dashboard"
          className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl bg-violet-600 px-4 text-sm font-medium text-white transition-colors hover:bg-violet-500"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Moonlight Overview</span>
        </Link>
      </div>
    </div>
  );
}
