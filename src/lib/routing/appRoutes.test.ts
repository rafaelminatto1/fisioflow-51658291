import { describe, expect, it } from "vitest";

import { APP_ROUTES, DEFAULT_AUTHENTICATED_ROUTE } from "./appRoutes";

describe("default authenticated route", () => {
  it("opens the agenda from the application root", () => {
    expect(DEFAULT_AUTHENTICATED_ROUTE).toBe(APP_ROUTES.AGENDA);
    expect(DEFAULT_AUTHENTICATED_ROUTE).toBe("/agenda");
  });
});
