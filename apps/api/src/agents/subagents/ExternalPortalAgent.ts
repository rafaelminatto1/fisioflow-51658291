/**
 * ExternalPortalAgent
 *
 * Stub mínimo para Fase 3 do R4b (External Portals).
 * Mantém estado em memória suficiente para:
 *  - persistir o orgId ativo (multi-tenant)
 *  - emitir uma URL de Live View para handoff humano
 *  - filtrar campos sensíveis antes de preencher um portal externo
 *
 * A integração com Browser Rendering / Workers AI virá em fase posterior.
 */

export type ExternalPortalAgentState = {
  orgId: string | null;
  lastPortalId: string | null;
  lastLiveViewUrl: string | null;
  sensitiveFieldsByPortal: Record<string, string[]>;
};

export type SetOrgIdArgs = { orgId: string };
export type NavigateToPortalArgs = { portalId: string; purpose: string };
export type NavigateToPortalResult = {
  liveViewUrl: string;
  paused: true;
  purpose: string;
  portalId: string;
};
export type FillNonSensitiveArgs = {
  portalId: string;
  fields: Record<string, string>;
};
export type FillNonSensitiveResult = {
  ok: true;
  filledFields: string[];
};

export class ExternalPortalAgent {
  private state: ExternalPortalAgentState = {
    orgId: null,
    lastPortalId: null,
    lastLiveViewUrl: null,
    sensitiveFieldsByPortal: {},
  };

  getState(): ExternalPortalAgentState {
    return { ...this.state };
  }

  async setOrgId(args: SetOrgIdArgs): Promise<{ ok: true; orgId: string }> {
    if (!args?.orgId || typeof args.orgId !== 'string') {
      throw new Error('orgId é obrigatório');
    }
    this.state = { ...this.state, orgId: args.orgId };
    return { ok: true, orgId: args.orgId };
  }

  setSensitiveFields(args: { portalId: string; sensitiveFields: string[] }): void {
    if (!args?.portalId) return;
    this.state = {
      ...this.state,
      sensitiveFieldsByPortal: {
        ...this.state.sensitiveFieldsByPortal,
        [args.portalId]: Array.isArray(args.sensitiveFields) ? args.sensitiveFields : [],
      },
    };
  }

  async navigateToPortal(args: NavigateToPortalArgs): Promise<NavigateToPortalResult> {
    if (!this.state.orgId) {
      throw new Error('setOrgId deve ser chamado antes de navigateToPortal');
    }
    if (!args?.portalId) {
      throw new Error('portalId é obrigatório');
    }
    const liveViewUrl = `/external-portals/${args.portalId}/live`;
    this.state = {
      ...this.state,
      lastPortalId: args.portalId,
      lastLiveViewUrl: liveViewUrl,
    };
    return {
      liveViewUrl,
      paused: true,
      purpose: args.purpose,
      portalId: args.portalId,
    };
  }

  async fillNonSensitive(args: FillNonSensitiveArgs): Promise<FillNonSensitiveResult> {
    if (!args?.portalId) {
      throw new Error('portalId é obrigatório');
    }
    const fields = args.fields ?? {};
    const sensitive = new Set(
      (this.state.sensitiveFieldsByPortal[args.portalId] ?? []).map((field) =>
        field.toLowerCase()
      )
    );
    const filledFields = Object.keys(fields).filter(
      (key) => !sensitive.has(key.toLowerCase())
    );
    return { ok: true, filledFields };
  }
}