import { describe, it, expect } from "vitest";
import { Hono } from "hono";
import {
  requireRole,
  requireFinancialAccess,
  requireClinicalAccess,
} from "../rbac";
import type { AuthUser } from "../../lib/auth";

describe("RBAC Middleware & Multi-Profile Matrix", () => {
  describe("Autenticação Básica (401)", () => {
    it("deve retornar 401 Unauthorized se usuário não estiver no contexto", async () => {
      const app = new Hono<{ Variables: { user?: AuthUser; requestId: string } }>();
      app.use("*", async (c, next) => {
        c.set("requestId", "req-test-123");
        await next();
      });
      app.get("/test", requireRole(["admin"]), (c) => c.json({ ok: true }));

      const res = await app.request("/test");
      expect(res.status).toBe(401);
      const body = (await res.json()) as any;
      expect(body.title).toBe("Não autenticado");
    });
  });

  describe("Perfil Admin", () => {
    const adminUser: AuthUser = {
      uid: "user-admin-1",
      email: "admin@moocafisio.com.br",
      role: "admin",
      roles: ["admin"],
      organizationId: "org-1",
    };

    it("deve permitir acesso a rotas restritas de admin", async () => {
      const app = new Hono<{ Variables: { user?: AuthUser; requestId: string } }>();
      app.use("*", async (c, next) => {
        c.set("user", adminUser);
        c.set("requestId", "req-1");
        await next();
      });
      app.get("/admin/users", requireRole(["admin"]), (c) => c.json({ success: true }));

      const res = await app.request("/admin/users");
      expect(res.status).toBe(200);
      const body = (await res.json()) as any;
      expect(body.success).toBe(true);
    });

    it("deve ter acesso a recursos financeiros", async () => {
      const app = new Hono<{ Variables: { user?: AuthUser; requestId: string } }>();
      app.use("*", async (c, next) => {
        c.set("user", adminUser);
        await next();
      });
      app.get("/financial", requireFinancialAccess, (c) => c.json({ access: "granted" }));

      const res = await app.request("/financial");
      expect(res.status).toBe(200);
    });

    it("deve ter acesso a recursos clínicos", async () => {
      const app = new Hono<{ Variables: { user?: AuthUser; requestId: string } }>();
      app.use("*", async (c, next) => {
        c.set("user", adminUser);
        await next();
      });
      app.get("/clinical", requireClinicalAccess, (c) => c.json({ access: "granted" }));

      const res = await app.request("/clinical");
      expect(res.status).toBe(200);
    });
  });

  describe("Perfil Fisioterapeuta", () => {
    const fisioUser: AuthUser = {
      uid: "user-fisio-1",
      email: "fisio@moocafisio.com.br",
      role: "fisioterapeuta",
      roles: ["fisioterapeuta"],
      organizationId: "org-1",
    };

    it("deve permitir acesso a recursos clínicos", async () => {
      const app = new Hono<{ Variables: { user?: AuthUser; requestId: string } }>();
      app.use("*", async (c, next) => {
        c.set("user", fisioUser);
        await next();
      });
      app.get("/sessions", requireClinicalAccess, (c) => c.json({ access: "granted" }));

      const res = await app.request("/sessions");
      expect(res.status).toBe(200);
    });

    it("deve BLOQUEAR acesso a configurações administrativas (403)", async () => {
      const app = new Hono<{ Variables: { user?: AuthUser; requestId: string } }>();
      app.use("*", async (c, next) => {
        c.set("user", fisioUser);
        await next();
      });
      app.get("/admin/users", requireRole(["admin"]), (c) => c.json({ access: "granted" }));

      const res = await app.request("/admin/users");
      expect(res.status).toBe(403);
      const body = (await res.json()) as any;
      expect(body.title).toBe("Acesso Proibido");
    });

    it("deve BLOQUEAR acesso a relatórios financeiros globais (403)", async () => {
      const app = new Hono<{ Variables: { user?: AuthUser; requestId: string } }>();
      app.use("*", async (c, next) => {
        c.set("user", fisioUser);
        await next();
      });
      app.get("/financial/dre", requireFinancialAccess, (c) => c.json({ access: "granted" }));

      const res = await app.request("/financial/dre");
      expect(res.status).toBe(403);
    });
  });

  describe("Perfil Estagiário", () => {
    const internUser: AuthUser = {
      uid: "user-intern-1",
      email: "estagiario.teste@moocafisio.com.br",
      role: "estagiario",
      roles: ["estagiario"],
      organizationId: "org-1",
    };

    it("deve permitir acesso a recursos clínicos autorizados (evoluções/exercícios)", async () => {
      const app = new Hono<{ Variables: { user?: AuthUser; requestId: string } }>();
      app.use("*", async (c, next) => {
        c.set("user", internUser);
        await next();
      });
      app.get("/clinical", requireClinicalAccess, (c) => c.json({ access: "granted" }));

      const res = await app.request("/clinical");
      expect(res.status).toBe(200);
    });

    it("deve BLOQUEAR acesso a rotas administrativas (403)", async () => {
      const app = new Hono<{ Variables: { user?: AuthUser; requestId: string } }>();
      app.use("*", async (c, next) => {
        c.set("user", internUser);
        await next();
      });
      app.get("/admin/users", requireRole(["admin"]), (c) => c.json({ access: "granted" }));

      const res = await app.request("/admin/users");
      expect(res.status).toBe(403);
    });

    it("deve BLOQUEAR acesso a financeiro (403)", async () => {
      const app = new Hono<{ Variables: { user?: AuthUser; requestId: string } }>();
      app.use("*", async (c, next) => {
        c.set("user", internUser);
        await next();
      });
      app.get("/financial", requireFinancialAccess, (c) => c.json({ access: "granted" }));

      const res = await app.request("/financial");
      expect(res.status).toBe(403);
    });
  });

  describe("Perfil Secretária / Recepção", () => {
    const secretariaUser: AuthUser = {
      uid: "user-sec-1",
      email: "secretaria@moocafisio.com.br",
      role: "secretaria",
      roles: ["secretaria"],
      organizationId: "org-1",
    };

    it("deve permitir acesso à agenda e recepção", async () => {
      const app = new Hono<{ Variables: { user?: AuthUser; requestId: string } }>();
      app.use("*", async (c, next) => {
        c.set("user", secretariaUser);
        await next();
      });
      app.get("/appointments", requireRole(["admin", "fisioterapeuta", "secretaria", "estagiario"]), (c) =>
        c.json({ access: "granted" })
      );

      const res = await app.request("/appointments");
      expect(res.status).toBe(200);
    });

    it("deve BLOQUEAR acesso a prontuários confidenciais clínicos (403)", async () => {
      const app = new Hono<{ Variables: { user?: AuthUser; requestId: string } }>();
      app.use("*", async (c, next) => {
        c.set("user", secretariaUser);
        await next();
      });
      app.get("/clinical/sensitive-records", requireClinicalAccess, (c) => c.json({ access: "granted" }));

      const res = await app.request("/clinical/sensitive-records");
      expect(res.status).toBe(403);
    });

    it("deve BLOQUEAR acesso a relatórios financeiros estratégicos (403)", async () => {
      const app = new Hono<{ Variables: { user?: AuthUser; requestId: string } }>();
      app.use("*", async (c, next) => {
        c.set("user", secretariaUser);
        await next();
      });
      app.get("/financial/reports", requireFinancialAccess, (c) => c.json({ access: "granted" }));

      const res = await app.request("/financial/reports");
      expect(res.status).toBe(403);
    });
  });

  describe("Perfil Financeiro / Contador", () => {
    const financialUser: AuthUser = {
      uid: "user-fin-1",
      email: "financeiro@moocafisio.com.br",
      role: "financial_manager",
      roles: ["financial_manager"],
      organizationId: "org-1",
    };

    it("deve permitir acesso ao painel financeiro", async () => {
      const app = new Hono<{ Variables: { user?: AuthUser; requestId: string } }>();
      app.use("*", async (c, next) => {
        c.set("user", financialUser);
        await next();
      });
      app.get("/financial", requireFinancialAccess, (c) => c.json({ access: "granted" }));

      const res = await app.request("/financial");
      expect(res.status).toBe(200);
    });

    it("deve BLOQUEAR acesso a prontuários e evoluções clínicas por LGPD (403)", async () => {
      const app = new Hono<{ Variables: { user?: AuthUser; requestId: string } }>();
      app.use("*", async (c, next) => {
        c.set("user", financialUser);
        await next();
      });
      app.get("/sessions/records", requireClinicalAccess, (c) => c.json({ access: "granted" }));

      const res = await app.request("/sessions/records");
      expect(res.status).toBe(403);
    });
  });

  describe("Suporte a Múltiplos Papéis (Array roles)", () => {
    const multiRoleUser: AuthUser = {
      uid: "user-multi-1",
      email: "amanda_notoya@hotmail.com",
      role: "fisioterapeuta",
      roles: ["fisioterapeuta", "admin"],
      organizationId: "org-1",
    };

    it("deve reconhecer papel de admin contido no array roles", async () => {
      const app = new Hono<{ Variables: { user?: AuthUser; requestId: string } }>();
      app.use("*", async (c, next) => {
        c.set("user", multiRoleUser);
        await next();
      });
      app.get("/admin/security", requireRole(["admin"]), (c) => c.json({ access: "granted" }));

      const res = await app.request("/admin/security");
      expect(res.status).toBe(200);
    });
  });
});
