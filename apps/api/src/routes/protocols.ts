/**
 * Rotas: Protocolos Clínicos
 * GET    /api/protocols          — lista com filtros
 * GET    /api/protocols/:id      — detalhe com exercícios
 * POST   /api/protocols          — criar protocolo (auth)
 * PUT    /api/protocols/:id      — atualizar protocolo (auth)
 * DELETE /api/protocols/:id      — excluir protocolo (auth)
 */

import {
  exerciseProtocols,
  patientProtocols,
  patients,
  protocolExercises,
  sessions,
} from '@fisioflow/db';
import { and, eq, isNull, or, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { type AuthVariables, requireAuth } from '../lib/auth';
import { createDb } from '../lib/db';
import { searchFilter } from '../lib/db-utils';
import { removeProtocolFromIndex, syncProtocolToIndex } from '../lib/contentIndexing';
import type { Env } from '../types/env';

const app = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

const KV_TTL = 3600;
const KV_LIST_PREFIX = 'protocols:v1:list:';

async function kvGet(env: Env, key: string): Promise<unknown | null> {
  if (!env.FISIOFLOW_CONFIG) return null;
  try {
    return await env.FISIOFLOW_CONFIG.get(key, 'json');
  } catch {
    return null;
  }
}

async function kvSet(env: Env, key: string, value: unknown): Promise<void> {
  if (!env.FISIOFLOW_CONFIG) return;
  try {
    await env.FISIOFLOW_CONFIG.put(key, JSON.stringify(value), { expirationTtl: KV_TTL });
  } catch {
    /* non-critical */
  }
}

async function kvDelete(env: Env, ...keys: string[]): Promise<void> {
  if (!env.FISIOFLOW_CONFIG) return;
  const kv = env.FISIOFLOW_CONFIG;
  await Promise.allSettled(keys.map((k) => kv.delete(k)));
}

// ===== LISTA DE PROTOCOLOS =====
app.get('/', async (c) => {
  const { q, type, evidenceLevel, icd10, page = '1', limit = '20', professionalId } = c.req.query();

  // Cache only unfiltered public protocol lists
  const isDefaultQuery = !q && !type && !evidenceLevel && !icd10 && !professionalId;
  const cacheKey = isDefaultQuery ? `${KV_LIST_PREFIX}p${page}:l${limit}` : null;

  if (cacheKey) {
    const cached = await kvGet(c.env, cacheKey);
    if (cached) return c.json(cached);
  }

  const db = await createDb(c.env);
  const pageNum = Math.max(1, parseInt(page));
  const limitNum = Math.min(500, Math.max(1, parseInt(limit)));
  const offset = (pageNum - 1) * limitNum;

  // Sempre filtra isActive. Mostra protocolos públicos OU criados por este profissional.
  const visibilityCondition = professionalId
    ? or(eq(exerciseProtocols.isPublic, true), eq(exerciseProtocols.createdBy, professionalId))
    : eq(exerciseProtocols.isPublic, true);

  const conditions = [eq(exerciseProtocols.isActive, true), visibilityCondition];

  if (q) conditions.push(searchFilter(exerciseProtocols.name, q));
  if (type) {
    conditions.push(
      eq(
        exerciseProtocols.protocolType,
        type as
          | 'pos_operatorio'
          | 'patologia'
          | 'preventivo'
          | 'esportivo'
          | 'funcional'
          | 'neurologico'
          | 'respiratorio'
      )
    );
  }
  if (evidenceLevel) {
    conditions.push(eq(exerciseProtocols.evidenceLevel, evidenceLevel as 'A' | 'B' | 'C' | 'D'));
  }

  const where = and(...conditions);

  const [rows, countResult] = await Promise.all([
    db
      .select({
        id: exerciseProtocols.id,
        slug: exerciseProtocols.slug,
        name: exerciseProtocols.name,
        conditionName: exerciseProtocols.conditionName,
        protocolType: exerciseProtocols.protocolType,
        evidenceLevel: exerciseProtocols.evidenceLevel,
        description: exerciseProtocols.description,
        weeksTotal: exerciseProtocols.weeksTotal,
        tags: sql<string[]>`COALESCE(${exerciseProtocols.tags}, '{}'::text[])`,
        icd10Codes: sql<string[]>`COALESCE(${exerciseProtocols.icd10Codes}, '{}'::text[])`,
        milestones: exerciseProtocols.milestones,
        restrictions: exerciseProtocols.restrictions,
        phases: exerciseProtocols.phases,
        createdAt: sql<string>`${exerciseProtocols.createdAt}::text`,
        createdBy: exerciseProtocols.createdBy,
      })
      .from(exerciseProtocols)
      .where(where)
      .orderBy(exerciseProtocols.name)
      .limit(limitNum)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)` })
      .from(exerciseProtocols)
      .where(where),
  ]);

  const response = {
    data: rows,
    meta: {
      page: pageNum,
      limit: limitNum,
      total: Number(countResult[0]?.count ?? 0),
      pages: Math.ceil(Number(countResult[0]?.count ?? 0) / limitNum),
    },
  };

  if (cacheKey) {
    c.executionCtx.waitUntil(kvSet(c.env, cacheKey, response));
  }

  return c.json(response);
});

// ===== DETALHE DO PROTOCOLO =====
app.get('/:id/operations', requireAuth, async (c) => {
  const user = c.get('user');
  const id = (c.req.param('id') || '').trim();
  if (!id || id === 'undefined' || id === 'null') {
    return c.json({ error: 'ID inválido' }, 400);
  }

  const db = await createDb(c.env, 'read');
  const [protocol] = await db
    .select({ id: exerciseProtocols.id })
    .from(exerciseProtocols)
    .where(
      and(
        or(eq(exerciseProtocols.id, id), eq(exerciseProtocols.slug, id)),
        eq(exerciseProtocols.isActive, true),
        or(
          eq(exerciseProtocols.isPublic, true),
          eq(exerciseProtocols.organizationId, user.organizationId)
        )
      )
    )
    .limit(1);

  if (!protocol) return c.json({ error: 'Protocolo não encontrado' }, 404);

  const activePatients = await db
    .select({
      assignmentId: patientProtocols.id,
      patientId: patients.id,
      patientName: patients.fullName,
      patientPhotoUrl: patients.photoUrl,
      startDate: patientProtocols.startDate,
      progress: patientProtocols.progress,
      currentPhase: patientProtocols.currentPhase,
      updatedAt: patientProtocols.updatedAt,
    })
    .from(patientProtocols)
    .innerJoin(patients, eq(patientProtocols.patientId, patients.id))
    .where(
      and(
        eq(patientProtocols.organizationId, user.organizationId),
        eq(patientProtocols.protocolId, protocol.id),
        eq(patientProtocols.status, 'active'),
        isNull(patientProtocols.deletedAt)
      )
    )
    .orderBy(patientProtocols.updatedAt);

  const [clinical] = await db
    .select({
      sessions: sql<number>`count(${sessions.id})::int`,
      averagePain: sql<number | null>`round(avg(${sessions.painScale})::numeric, 1)`,
      lastSessionAt: sql<string | null>`max(${sessions.date})::text`,
    })
    .from(sessions)
    .innerJoin(patientProtocols, eq(sessions.patientId, patientProtocols.patientId))
    .where(
      and(
        eq(patientProtocols.organizationId, user.organizationId),
        eq(patientProtocols.protocolId, protocol.id),
        eq(patientProtocols.status, 'active'),
        isNull(patientProtocols.deletedAt),
        sql`${sessions.date}::date >= ${patientProtocols.startDate}`
      )
    );

  const averageProgress = activePatients.length
    ? Math.round(
        activePatients.reduce((sum, assignment) => sum + assignment.progress, 0) /
          activePatients.length
      )
    : 0;

  return c.json({
    data: {
      activePatients,
      summary: { activeCount: activePatients.length, averageProgress },
      clinical: clinical ?? { sessions: 0, averagePain: null, lastSessionAt: null },
    },
  });
});

app.get('/:id', async (c) => {
  const db = await createDb(c.env);
  const rawId = c.req.param('id') || '';
  const id = rawId.trim();

  if (!id || id === 'undefined' || id === 'null') {
    return c.json({ error: 'ID inválido' }, 400);
  }

  const professionalId = c.req.header('x-professional-id') || c.req.query('professionalId');
  const condition = or(eq(exerciseProtocols.id, id), eq(exerciseProtocols.slug, id));

  const visibilityCondition = professionalId
    ? or(eq(exerciseProtocols.isPublic, true), eq(exerciseProtocols.createdBy, professionalId))
    : eq(exerciseProtocols.isPublic, true);

  try {
    const protocol = await db
      .select()
      .from(exerciseProtocols)
      .where(and(condition, eq(exerciseProtocols.isActive, true), visibilityCondition))
      .limit(1);

    if (!protocol.length) return c.json({ error: 'Protocolo não encontrado' }, 404);

    const protocolExs = await db
      .select()
      .from(protocolExercises)
      .where(eq(protocolExercises.protocolId, protocol[0].id))
      .orderBy(protocolExercises.phaseWeekStart, protocolExercises.orderIndex);

    return c.json({
      data: {
        ...protocol[0],
        protocolExercises: protocolExs,
      },
    });
  } catch (error: any) {
    console.error('[API/Protocols] Error fetching protocol:', error);
    return c.json({ error: 'Erro interno', details: error.message }, 500);
  }
});

// ===== CRIAR PROTOCOLO (AUTH) =====
app.post('/', requireAuth, async (c) => {
  const user = c.get('user');
  const db = await createDb(c.env);
  const body = await c.req.json();

  // Gerar slug a partir do nome
  const slug = body.name
    ?.toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

  const [created] = await db
    .insert(exerciseProtocols)
    .values({
      name: body.name,
      slug: slug || undefined,
      conditionName: body.conditionName,
      protocolType: body.protocolType,
      evidenceLevel: body.evidenceLevel,
      description: body.description,
      objectives: body.objectives,
      contraindications: body.contraindications,
      weeksTotal: body.weeksTotal,
      phases: body.phases ?? [],
      milestones: body.milestones ?? [],
      restrictions: body.restrictions ?? [],
      progressionCriteria: body.progressionCriteria ?? [],
      references: body.references ?? [],
      icd10Codes: body.icd10Codes ?? [],
      tags: body.tags ?? [],
      clinicalTests: body.clinicalTests ?? [],
      isPublic: body.isPublic ?? true,
      organizationId: user.organizationId ?? null,
      createdBy: user.uid,
    })
    .returning();

  c.executionCtx.waitUntil(kvDelete(c.env, KV_LIST_PREFIX + 'p1:l20', KV_LIST_PREFIX + 'p1:l500'));
  c.executionCtx.waitUntil(syncProtocolToIndex(c.env, created.id));
  return c.json({ data: created }, 201);
});

/**
 * POST /api/protocols/:id/duplicate
 *
 * Copia um protocolo para a organização de quem chamou. A cópia é sempre
 * privada (`isPublic: false`) e da própria org — duplicar um protocolo público
 * do catálogo é justamente para poder adaptá-lo sem alterar o original.
 *
 * A tela de protocolos do app já oferecia "duplicar" e recebia 404.
 */
app.post('/:id/duplicate', requireAuth, async (c) => {
  const user = c.get('user');
  const db = await createDb(c.env);
  const { id } = c.req.param();

  const [source] = await db
    .select()
    .from(exerciseProtocols)
    .where(
      and(
        eq(exerciseProtocols.id, id),
        // Só dá para copiar o que se pode ver: público do catálogo ou da própria org.
        or(
          eq(exerciseProtocols.isPublic, true),
          eq(exerciseProtocols.organizationId, user.organizationId)
        )
      )
    )
    .limit(1);

  if (!source) return c.json({ error: 'Protocolo não encontrado' }, 404);

  const name = `${source.name} (cópia)`;
  const slug = `${
    name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'protocolo'
  }-${Date.now()}`;

  const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...rest } = source as any;

  const [created] = await db
    .insert(exerciseProtocols)
    .values({
      ...rest,
      name,
      slug,
      isPublic: false,
      organizationId: user.organizationId ?? null,
      createdBy: user.uid,
    })
    .returning();

  c.executionCtx.waitUntil(kvDelete(c.env, KV_LIST_PREFIX + 'p1:l20', KV_LIST_PREFIX + 'p1:l500'));
  return c.json({ data: created }, 201);
});

// ===== ATUALIZAR PROTOCOLO (AUTH) =====
app.put('/:id', requireAuth, async (c) => {
  const db = await createDb(c.env);
  const { id } = c.req.param();
  const body = await c.req.json();

  // Conflict detection
  if (body.updatedAt) {
    const existing = await db
      .select({ updatedAt: exerciseProtocols.updatedAt })
      .from(exerciseProtocols)
      .where(eq(exerciseProtocols.id, id))
      .limit(1);

    if (!existing.length) return c.json({ error: 'Protocolo não encontrado' }, 404);

    const clientDate = new Date(body.updatedAt);
    const serverDate = existing[0].updatedAt;

    if (clientDate.getTime() < serverDate.getTime()) {
      const currentData = await db
        .select()
        .from(exerciseProtocols)
        .where(eq(exerciseProtocols.id, id))
        .limit(1);
      return c.json(
        {
          error: 'Conflito de versão. Os dados foram atualizados por outro usuário.',
          serverData: currentData[0],
        },
        409
      );
    }
  }

  // Campos permitidos para atualização
  const updateData: Record<string, unknown> = {};
  const allowedFields = [
    'name',
    'conditionName',
    'protocolType',
    'evidenceLevel',
    'description',
    'objectives',
    'contraindications',
    'weeksTotal',
    'phases',
    'milestones',
    'restrictions',
    'progressionCriteria',
    'references',
    'icd10Codes',
    'tags',
    'clinicalTests',
    'isPublic',
  ];

  for (const field of allowedFields) {
    if (body[field] !== undefined) {
      updateData[field] = body[field];
    }
  }

  // Regenerar slug se nome mudou
  if (body.name) {
    updateData.slug = body.name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
  }

  updateData.updatedAt = new Date();

  const [updated] = await db
    .update(exerciseProtocols)
    .set(updateData)
    .where(eq(exerciseProtocols.id, id))
    .returning();

  if (!updated) return c.json({ error: 'Protocolo não encontrado' }, 404);

  c.executionCtx.waitUntil(kvDelete(c.env, KV_LIST_PREFIX + 'p1:l20', KV_LIST_PREFIX + 'p1:l500'));
  c.executionCtx.waitUntil(syncProtocolToIndex(c.env, id));
  return c.json({ data: updated });
});

// ===== EXCLUIR PROTOCOLO (AUTH, soft-delete) =====
app.delete('/:id', requireAuth, async (c) => {
  const db = await createDb(c.env);
  const { id } = c.req.param();

  const [deleted] = await db
    .update(exerciseProtocols)
    .set({ isActive: false, updatedAt: new Date() })
    .where(eq(exerciseProtocols.id, id))
    .returning({ id: exerciseProtocols.id });

  if (!deleted) return c.json({ error: 'Protocolo não encontrado' }, 404);

  c.executionCtx.waitUntil(kvDelete(c.env, KV_LIST_PREFIX + 'p1:l20', KV_LIST_PREFIX + 'p1:l500'));
  c.executionCtx.waitUntil(removeProtocolFromIndex(c.env, id));
  return c.json({ success: true });
});

// ===== ADICIONAR EXERCÍCIO AO PROTOCOLO =====
app.post('/:id/exercises', requireAuth, async (c) => {
  const user = c.get('user');
  const db = await createDb(c.env);
  const { id } = c.req.param();
  const body = await c.req.json();

  const existingProtocol = await db
    .select({ id: exerciseProtocols.id })
    .from(exerciseProtocols)
    .where(eq(exerciseProtocols.id, id))
    .limit(1);

  if (!existingProtocol.length) return c.json({ error: 'Protocolo não encontrado' }, 404);

  const [created] = await db
    .insert(protocolExercises)
    .values({
      protocolId: id,
      exerciseId: body.exerciseId,
      phaseWeekStart: body.phaseWeekStart,
      phaseWeekEnd: body.phaseWeekEnd,
      setsRecommended: body.setsRecommended,
      repsRecommended: body.repsRecommended,
      durationSeconds: body.durationSeconds,
      frequencyPerWeek: body.frequencyPerWeek,
      progressionNotes: body.progressionNotes,
      orderIndex: body.orderIndex ?? 0,
      organizationId: user.organizationId ?? null,
    })
    .returning();

  await db
    .update(exerciseProtocols)
    .set({ updatedAt: new Date() })
    .where(eq(exerciseProtocols.id, id));

  return c.json({ data: created }, 201);
});

// ===== ATUALIZAR EXERCÍCIO DO PROTOCOLO =====
app.put('/:id/exercises/:exerciseId', requireAuth, async (c) => {
  const db = await createDb(c.env);
  const { id, exerciseId } = c.req.param();
  const body = await c.req.json();

  if (body.updatedAt) {
    const existing = await db
      .select({ updatedAt: protocolExercises.updatedAt })
      .from(protocolExercises)
      .where(and(eq(protocolExercises.id, exerciseId), eq(protocolExercises.protocolId, id)))
      .limit(1);

    if (!existing.length) return c.json({ error: 'Exercício do protocolo não encontrado' }, 404);

    const clientDate = new Date(body.updatedAt);
    const serverDate = existing[0].updatedAt;

    if (clientDate.getTime() < serverDate.getTime()) {
      const currentData = await db
        .select()
        .from(protocolExercises)
        .where(eq(protocolExercises.id, exerciseId))
        .limit(1);
      return c.json(
        {
          error: 'Conflito de versão. Os dados foram atualizados por outro usuário.',
          serverData: currentData[0],
        },
        409
      );
    }
  }

  const updateData: Record<string, unknown> = {};
  const allowedFields = [
    'phaseWeekStart',
    'phaseWeekEnd',
    'setsRecommended',
    'repsRecommended',
    'durationSeconds',
    'frequencyPerWeek',
    'progressionNotes',
    'orderIndex',
  ];

  for (const field of allowedFields) {
    if (body[field] !== undefined) {
      updateData[field] = body[field];
    }
  }

  updateData.updatedAt = new Date();

  const [updated] = await db
    .update(protocolExercises)
    .set(updateData)
    .where(and(eq(protocolExercises.id, exerciseId), eq(protocolExercises.protocolId, id)))
    .returning();

  if (!updated) return c.json({ error: 'Exercício do protocolo não encontrado' }, 404);

  await db
    .update(exerciseProtocols)
    .set({ updatedAt: new Date() })
    .where(eq(exerciseProtocols.id, id));

  return c.json({ data: updated });
});

// ===== REMOVER EXERCÍCIO DO PROTOCOLO =====
app.delete('/:id/exercises/:exerciseId', requireAuth, async (c) => {
  const db = await createDb(c.env);
  const { id, exerciseId } = c.req.param();

  const [deleted] = await db
    .delete(protocolExercises)
    .where(and(eq(protocolExercises.id, exerciseId), eq(protocolExercises.protocolId, id)))
    .returning({ id: protocolExercises.id });

  if (!deleted) return c.json({ error: 'Exercício do protocolo não encontrado' }, 404);

  await db
    .update(exerciseProtocols)
    .set({ updatedAt: new Date() })
    .where(eq(exerciseProtocols.id, id));

  return c.json({ success: true });
});

export { app as protocolsRoutes };
