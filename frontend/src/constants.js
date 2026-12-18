export const STATUSES = [
  { value: "open", label: "Open" }, { value: "todo", label: "To Do" },
  { value: "in_progress", label: "In Progress" }, { value: "in_review", label: "In Review" },
  { value: "resolved", label: "Resolved" }, { value: "closed", label: "Closed" },
];
export const PRIORITIES = ["low", "medium", "high", "critical"];
export const TYPES = [
  { value: "bug", label: "Bug" }, { value: "feature", label: "Feature request" },
  { value: "improvement", label: "Improvement" }, { value: "task", label: "Task" },
];
export const label = (list, v) => list.find((x) => x.value === v)?.label ?? v;
export const isManager = (u) => u && (u.role === "admin" || u.role === "project_manager");
