// $$FlowFixMe — c.env injetado pelo wrangler; tsc/oxlint isolado nao resolve com bindings
import { Hono } from "hono";
import { logger } from "hono/logger";
import { secureHeaders } from "hono/secure-headers";

export const calendarRoutes = new Hono()
  .get("/oauth/start", (c) => {
    const host = c.req.header("Host") || "localhost";
    const scheme = c.req.header("X-Forwarded-Proto") || "https";
    const redirectUri = `${scheme}://${host}/api/calendar-integrations/oauth/callback`;
    const scopes = "https://www.googleapis.com/auth/calendar.events";
    const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authUrl.searchParams.set("client_id", String(c.env.GOOGLE_CLIENT_ID));
    authUrl.searchParams.set("redirect_uri", redirectUri);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("scope", scopes);
    authUrl.searchParams.set("access_type", "offline");
    authUrl.searchParams.set("prompt", "consent");
    return c.redirect(authUrl.toString());
  })
  .get("/oauth/callback", async (c) => {
    const code = c.req.query("code");
    if (!code) {
      return c.json({ error: "Missing authorization code" }, 400);
    }

    const host = c.req.header("Host") || "localhost";
    const scheme = c.req.header("X-Forwarded-Proto") || "https";
    const redirectUri = `${scheme}://${host}/api/calendar-integrations/oauth/callback`;

    const tokenUrl = new URL("https://oauth2.googleapis.com/token");

    const formData = new URLSearchParams();
    formData.append("client_id", String(c.env.GOOGLE_CLIENT_ID));
    formData.append("client_secret", String(c.env.GOOGLE_CLIENT_SECRET));
    formData.append("code", code);
    formData.append("grant_type", "authorization_code");
    formData.append("redirect_uri", redirectUri);

    const tokenResponse = await fetch(tokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: formData,
    });

    if (!tokenResponse.ok) {
      const errorText = await tokenResponse.text();
      return c.json({ error: "Token exchange failed", details: errorText }, 500);
    }

    const tokenData = (await tokenResponse.json(): any);

    return c.json({
      success: true,
      expires_in: tokenData.expires_in,
      token_type: tokenData.token_type,
    });
  })
  .get("/integrations", (c) => {
    return c.json({ integrations: [] });
  });
