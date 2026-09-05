import { render, screen } from "@testing-library/react";
import { MemoryRouter, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/pages/public/PatientCalendarActionPage", () => ({
  default: () => <h1>Hub público do calendário</h1>,
}));

import { publicCalendarRoutes } from "../publicCalendar";

describe("publicCalendarRoutes", () => {
  it("expõe /c/:token sem exigir autenticação", async () => {
    render(
      <MemoryRouter initialEntries={["/c/token-opaco"]}>
        <Routes>{publicCalendarRoutes}</Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByRole("heading", { name: "Hub público do calendário" })).toBeVisible();
  });
});
