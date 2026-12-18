import { Loader2 } from "lucide-react";
import { STATUSES, label } from "../constants";

const PRIORITY_STYLE = {
  low: "bg-slate-100 text-slate-700", medium: "bg-sky-100 text-sky-800",
  high: "bg-amber-100 text-amber-800", critical: "bg-red-100 text-red-800",
};
const STATUS_STYLE = {
  open: "bg-slate-100 text-slate-700", todo: "bg-indigo-50 text-indigo-700", in_progress: "bg-sky-100 text-sky-800",
  in_review: "bg-violet-100 text-violet-800", resolved: "bg-emerald-100 text-emerald-800", closed: "bg-slate-200 text-slate-600",
};
const pill = "inline-block rounded px-2 py-0.5 text-xs font-medium";

export const PriorityBadge = ({ value }) => <span className={`${pill} ${PRIORITY_STYLE[value] ?? ""}`}>{value}</span>;
export const StatusBadge = ({ value }) => <span className={`${pill} ${STATUS_STYLE[value] ?? ""}`}>{label(STATUSES, value)}</span>;

export const Spinner = ({ text = "Loading…" }) => (
  <div className="flex items-center gap-2 p-6 text-sm text-ink-soft"><Loader2 className="h-4 w-4 animate-spin" />{text}</div>
);
export const ErrorBox = ({ message }) => message ? <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{message}</div> : null;
export const Empty = ({ title, hint, action }) => (
  <div className="p-10 text-center">
    <p className="font-medium">{title}</p>
    {hint && <p className="mt-1 text-sm text-ink-soft">{hint}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);
export const PageHeader = ({ title, children }) => (
  <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
    <h1 className="text-xl font-semibold">{title}</h1><div className="flex gap-2">{children}</div>
  </div>
);
export const Field = ({ label: text, children }) => (
  <label className="block"><span className="label">{text}</span>{children}</label>
);
export const when = (iso) => new Date(iso).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
