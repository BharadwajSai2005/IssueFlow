import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";
import Login from "../pages/Login";

const login = vi.fn();
vi.mock("../context/AuthContext", () => ({ useAuth: () => ({ user: null, login }) }));

const renderLogin = () => render(<MemoryRouter><Login /></MemoryRouter>);

test("shows validation message when fields are empty", async () => {
  renderLogin();
  await userEvent.click(screen.getByRole("button", { name: /log in/i }));
  expect(screen.getByRole("alert")).toHaveTextContent(/enter your email and password/i);
  expect(login).not.toHaveBeenCalled();
});

test("submits credentials", async () => {
  login.mockResolvedValue();
  renderLogin();
  await userEvent.type(screen.getByLabelText(/email/i), "a@b.com");
  await userEvent.type(screen.getByLabelText(/password/i), "password123");
  await userEvent.click(screen.getByRole("button", { name: /log in/i }));
  await waitFor(() => expect(login).toHaveBeenCalledWith("a@b.com", "password123"));
});

test("shows backend error on failed login", async () => {
  login.mockRejectedValue({ response: { data: { detail: "Incorrect email or password" } } });
  renderLogin();
  await userEvent.type(screen.getByLabelText(/email/i), "a@b.com");
  await userEvent.type(screen.getByLabelText(/password/i), "wrong");
  await userEvent.click(screen.getByRole("button", { name: /log in/i }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Incorrect email or password");
});
