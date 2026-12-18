import { render, screen } from "@testing-library/react";
import { PriorityBadge, StatusBadge } from "../components/ui";
import { errorMessage } from "../services/api";

test("badges render readable labels", () => {
  render(<><PriorityBadge value="critical" /><StatusBadge value="in_progress" /></>);
  expect(screen.getByText("critical")).toBeInTheDocument();
  expect(screen.getByText("In Progress")).toBeInTheDocument();
});

test("errorMessage flattens FastAPI validation errors", () => {
  const err = { response: { data: { detail: [{ loc: ["body", "title"], msg: "too short" }] } } };
  expect(errorMessage(err)).toBe("title: too short");
});
