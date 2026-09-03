/**
 * PatientPortalAgent
 *
 * Camada de domínio do Patient Portal Web (R5).
 * Sem dependência de banco no MVP: mantém estado em memória suficiente para:
 *  - resolver o payload público de um paciente a partir de um slug
 *  - emitir e validar magic-links (gera o token, persiste SÓ o hash SHA-256)
 *  - emitir URLs pré-assinadas para upload de mídia no R2
 *
 * A persistência real (INSERT em `patient_portal_sessions`, upload em R2, etc.)
 * é responsabilidade da rota. O agente existe para que (a) a lógica de hash
 * e expiração fique num lugar só e (b) testes não precisem de banco.
 *
 * Convenção de magic-link:
 *  - token = 32 bytes hex (64 chars) — gerado por `crypto.getRandomValues`
 *  - hash  = SHA-256(token) hex (64 chars)
 *  - O token NUNCA é persistido em claro. Se a tabela vazar, vaza hash.
 *  - Validade: 15 minutos a partir da emissão (constante abaixo).
 */

import { createHash, randomBytes } from 'node:crypto';

export const MAGIC_LINK_TTL_MS = 15 * 60 * 1000;
export const MEDIA_MAX_BYTES = 25 * 1024 * 1024;

export const MEDIA_CONTENT_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'video/mp4',
  'video/quicktime',
] as const;
export type MediaContentType = (typeof MEDIA_CONTENT_TYPES)[number];

export type PatientPortalAgentState = {
  orgId: string | null;
  lastPatientId: string | null;
  lastToken: string | null;
  lastTokenHash: string | null;
  lastTokenExpiresAt: Date | null;
  lastPurpose: string | null;
  // Tabela de sessões ativas em memória — chave é hash, valor é metadados.
  // Persistência real fica com a rota / Worker.
  activeSessions: Map<
    string,
    { patientId: string; purpose: string; expiresAt: Date; lastUsedAt?: Date; revokedAt?: Date }
  >;
};

export type GetPortalBySlugArgs = { slug: string; requestId: string };

export type PortalPayload = {
  requestId: string;
  patient: {
    id: string;
    name: string;
    photoUrl: string | null;
    organizationId: string;
  };
  upcomingAppointments: Array<{
    id: string;
    date: string;
    time: string;
    professional: string;
    modality: string;
    status: string;
  }>;
  recentEvolutions: Array<{
    id: string;
    date: string;
    summary: string;
    professional: string;
  }>;
  pendingForms: Array<{
    id: string;
    title: string;
    dueDate: string | null;
  }>;
  media: Array<{
    id: string;
    url: string;
    thumbnailUrl: string;
    createdAt: string;
    type: 'image' | 'video';
  }>;
};

export type RequestMagicLinkArgs = { patientId: string; purpose: string };
export type RequestMagicLinkResult = {
  token: string;
  expiresAt: Date;
};

export type ConsumeMagicLinkArgs = { tokenHash: string; purpose: string };
export type ConsumeMagicLinkResult = {
  patientId: string;
  purpose: string;
  lastUsedAt: Date;
};

export type UploadMediaPreSignedArgs = {
  patientId: string;
  contentType: string;
  sizeBytes: number;
};
export type UploadMediaPreSignedResult = {
  uploadUrl: string;
  publicUrl: string;
  key: string;
};

// ---- fixtures --------------------------------------------------------------

// Slug → payload público. Fixo no MVP; no próximo passo, leitura real do banco.
const FIXTURES: Record<string, Omit<PortalPayload, 'requestId'>> = {
  'joao-da-silva': {
    patient: {
      id: 'pat-joao',
      name: 'João da Silva',
      photoUrl: 'https://cdn.example.com/patients/pat-joao.jpg',
      organizationId: 'org-1',
    },
    upcomingAppointments: [
      {
        id: 'apt-1',
        date: '2026-09-10',
        time: '14:00',
        professional: 'Dra. Marina',
        modality: 'Fisioterapia',
        status: 'confirmed',
      },
      {
        id: 'apt-2',
        date: '2026-09-17',
        time: '14:00',
        professional: 'Dra. Marina',
        modality: 'Fisioterapia',
        status: 'scheduled',
      },
    ],
    recentEvolutions: [
      {
        id: 'evo-1',
        date: '2026-09-03',
        summary: 'Redução de dor lombar para 3/10. Mantida conduta.',
        professional: 'Dra. Marina',
      },
      {
        id: 'evo-2',
        date: '2026-08-27',
        summary: 'Iniciados exercícios de estabilização segmentar.',
        professional: 'Dra. Marina',
      },
      {
        id: 'evo-3',
        date: '2026-08-20',
        summary: 'Avaliação inicial. EVA 7/10. CIF: atividade/participação.',
        professional: 'Dra. Marina',
      },
    ],
    pendingForms: [
      { id: 'form-1', title: 'Pesquisa de satisfação — Agosto', dueDate: '2026-09-15' },
    ],
    media: [
      {
        id: 'med-1',
        url: 'https://r2.example.com/pat-joao/foto-lombar.jpg',
        thumbnailUrl: 'https://cdn.example.com/pat-joao/foto-lombar-thumb.jpg',
        createdAt: '2026-08-20T10:30:00Z',
        type: 'image',
      },
      {
        id: 'med-2',
        url: 'https://r2.example.com/pat-joao/caminhada.mp4',
        thumbnailUrl: 'https://cdn.example.com/pat-joao/caminhada-thumb.jpg',
        createdAt: '2026-08-22T09:15:00Z',
        type: 'video',
      },
    ],
  },
};

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function extensionFor(contentType: string): string {
  switch (contentType) {
    case 'image/jpeg':
      return 'jpg';
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    case 'image/heic':
      return 'heic';
    case 'video/mp4':
      return 'mp4';
    case 'video/quicktime':
      return 'mov';
    default:
      return 'bin';
  }
}

// ---- agente ---------------------------------------------------------------

export class PatientPortalAgent {
  private state: PatientPortalAgentState = {
    orgId: null,
    lastPatientId: null,
    lastToken: null,
    lastTokenHash: null,
    lastTokenExpiresAt: null,
    lastPurpose: null,
    activeSessions: new Map(),
  };

  getState(): PatientPortalAgentState {
    return {
      ...this.state,
      activeSessions: new Map(this.state.activeSessions),
    };
  }

  setOrgId(args: { orgId: string }): void {
    if (!args?.orgId || typeof args.orgId !== 'string') {
      throw new Error('orgId é obrigatório');
    }
    this.state = { ...this.state, orgId: args.orgId };
  }

  async getPortalBySlug(args: GetPortalBySlugArgs): Promise<PortalPayload | null> {
    if (!args?.slug || !args?.requestId) {
      throw new Error('slug e requestId são obrigatórios');
    }
    const fixture = FIXTURES[args.slug];
    if (!fixture) return null;

    return {
      requestId: args.requestId,
      patient: fixture.patient,
      upcomingAppointments: fixture.upcomingAppointments,
      recentEvolutions: fixture.recentEvolutions,
      pendingForms: fixture.pendingForms,
      media: fixture.media,
    };
  }

  async requestMagicLink(args: RequestMagicLinkArgs): Promise<RequestMagicLinkResult> {
    if (!args?.patientId) throw new Error('patientId é obrigatório');
    if (!args?.purpose) throw new Error('purpose é obrigatório');

    const token = randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + MAGIC_LINK_TTL_MS);
    const tokenHash = hashToken(token);

    this.state.activeSessions.set(tokenHash, {
      patientId: args.patientId,
      purpose: args.purpose,
      expiresAt,
    });

    this.state = {
      ...this.state,
      lastPatientId: args.patientId,
      lastToken: token,
      lastTokenHash: tokenHash,
      lastTokenExpiresAt: expiresAt,
      lastPurpose: args.purpose,
    };

    return { token, expiresAt };
  }

  async consumeMagicLink(args: ConsumeMagicLinkArgs): Promise<ConsumeMagicLinkResult | null> {
    if (!args?.tokenHash || !args?.purpose) return null;
    const session = this.state.activeSessions.get(args.tokenHash);
    if (!session) return null;
    if (session.purpose !== args.purpose) return null;
    if (session.expiresAt.getTime() < Date.now()) return null;
    if (session.revokedAt) return null;

    const lastUsedAt = new Date();
    const updated = { ...session, lastUsedAt };
    this.state.activeSessions.set(args.tokenHash, updated);

    return {
      patientId: session.patientId,
      purpose: session.purpose,
      lastUsedAt,
    };
  }

  async uploadMediaPreSigned(args: UploadMediaPreSignedArgs): Promise<UploadMediaPreSignedResult | null> {
    if (!args?.patientId) throw new Error('patientId é obrigatório');
    if (!args?.contentType) throw new Error('contentType é obrigatório');
    if (typeof args?.sizeBytes !== 'number') throw new Error('sizeBytes é obrigatório');

    if (!MEDIA_CONTENT_TYPES.includes(args.contentType as MediaContentType)) {
      return null;
    }
    if (args.sizeBytes <= 0 || args.sizeBytes > MEDIA_MAX_BYTES) {
      return null;
    }

    const ext = extensionFor(args.contentType);
    const id = randomBytes(8).toString('hex');
    const key = `patient-portal/${args.patientId}/${id}.${ext}`;

    return {
      uploadUrl: `https://r2.example.com/${key}?X-Amz-Signature=test`,
      publicUrl: `https://cdn.example.com/${key}`,
      key,
    };
  }
}