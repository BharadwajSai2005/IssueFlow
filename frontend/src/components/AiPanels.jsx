import { Link } from "react-router-dom";
import { Sparkles } from "lucide-react";
import { StatusBadge } from "./ui";

export const AiTag = ({ source }) => (
  <span className="inline-flex items-center gap-1 rounded bg-brand-tint px-2 py-0.5 text-xs text-brand-dark">
    <Sparkles className="h-3 w-3" />AI suggestion · {source === "llm" ? "LLM" : "local rules (no LLM configured)"} · unverified
  </span>
);

export function ClassificationResult({ result, onApply }) {
  const rows = [["Category", result.category], ["Severity", result.severity], ["Priority", result.priority], ["Technical area", result.technical_area], ["Summary", result.summary]];
  return (
    <div className="space-y-2 rounded-md border border-brand/30 bg-brand-tint/40 p-3 text-sm">
      <AiTag source={result.source} />
      <dl className="grid grid-cols-[8rem_1fr] gap-y-1">{rows.map(([k, v]) => <div key={k} className="contents"><dt className="text-ink-soft">{k}</dt><dd>{v}</dd></div>)}</dl>
      {onApply && <button type="button" className="btn-ghost" onClick={onApply}>Apply to form (you can still edit)</button>}
    </div>
  );
}

export function DuplicateList({ result }) {
  if (!result) return null;
  if (result.matches.length === 0) return <p className="text-sm text-ink-soft">No similar issues found in this project.</p>;
  return (
    <div className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm">
      <p className="font-medium">Possible duplicates <span className="text-xs font-normal text-ink-soft">(method: {result.method})</span></p>
      {result.matches.map((m) => (
        <Link key={m.issue_id} to={`/issues/${m.issue_id}`} target="_blank" className="flex items-center justify-between gap-2 rounded bg-white px-3 py-2 hover:bg-paper">
          <span>#{m.issue_id} {m.title}</span><span className="flex items-center gap-2"><StatusBadge value={m.status} /><span className="text-xs text-ink-soft">{Math.round(m.similarity * 100)}% similar</span></span>
        </Link>))}
      <p className="text-xs text-ink-soft">Similarity is a hint, not a verdict. Nothing is rejected automatically.</p>
    </div>
  );
}

export function Recommendations({ data, onPick }) {
  if (!data) return null;
  if (!data.recommendations.length) return <p className="text-sm text-ink-soft">No developers in this project yet.</p>;
  return (
    <div className="space-y-2 rounded-md border border-brand/30 bg-brand-tint/40 p-3 text-sm">
      <p className="font-medium">Top recommendations <span className="text-xs font-normal text-ink-soft">(score out of 100: skills {data.scoring.skills}, experience {data.scoring.experience}, availability {data.scoring.availability}, familiarity {data.scoring.familiarity})</span></p>
      {data.recommendations.map((r) => (
        <div key={r.user_id} className="flex items-start justify-between gap-3 rounded bg-white p-3">
          <div><p className="font-medium">{r.name} · {r.score}</p><p className="text-ink-soft">{r.reason}</p></div>
          {onPick && <button type="button" className="btn-ghost shrink-0" onClick={() => onPick(r.user_id)}>Choose</button>}
        </div>))}
    </div>
  );
}
