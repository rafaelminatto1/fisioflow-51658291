import { Hono } from 'hono';
import { z } from 'zod';
import { buildRegistry } from '../agents/tools';
import { getAvailableTools, requiresApproval } from '../agents/policies/toolPolicy';
import type { AuthUser, AuthVariables } from '../lib/auth';
import { requireAuth, requireRole } from '../lib/auth';
import { createPool } from '../lib/db';
import {
  ApprovalIdempotencyConflictError,
  approveApprovalRequest,
  claimApprovalExecution,
  completeApprovalExecution,
  createApprovalRequest,
  failApprovalExecution,
  listApprovalRequests,
  rejectApprovalRequest,
  verifyApprovalPayload,
} from '../lib/copilot/approvalService';
import type { Env } from '../types/env';

const app = new Hono<{ Bindings: Env; Variables: AuthVariables }>();
const approverRoles = ['admin', 'owner'];

const CreateApprovalSchema = z.object({
  toolName: z.string().min(1).max(100),
  arguments: z.record(z.string(), z.unknown()),
  idempotencyKey: z.string().min(1).max(200),
});

const RejectApprovalSchema = z.object({
  reason: z.string().trim().min(1).max(500).optional(),
});

function getBearerToken(authorization: string | undefined): string {
  return authorization?.toLowerCase().startsWith('bearer ') ? authorization.slice(7) : '';
}

app.get('/', requireAuth, requireRole(approverRoles), async (c) => {
  const user = c.get('user');
  const approvals = await listApprovalRequests(createPool(c.env), user.organizationId);
  return c.json({ approvals });
});

app.post('/', requireAuth, async (c) => {
  const user = c.get('user');
  const body = CreateApprovalSchema.parse(await c.req.json());
  const tool = buildRegistry().find((candidate) => candidate.name === body.toolName);
  const availableTools = getAvailableTools([user.role ?? '']);

  if (!tool || !requiresApproval(body.toolName)) {
    return c.json({ error: 'FERRAMENTA_NAO_APROVAVEL' }, 400);
  }
  if (!availableTools.includes(body.toolName as (typeof availableTools)[number])) {
    return c.json({ error: 'FERRAMENTA_NAO_AUTORIZADA' }, 403);
  }

  const parsedArguments = tool.parameters.safeParse(body.arguments);
  if (!parsedArguments.success) {
    return c.json({ error: 'ARGUMENTOS_INVALIDOS', details: parsedArguments.error.issues }, 400);
  }

  try {
    const approval = await createApprovalRequest(createPool(c.env), {
      actor: user,
      toolName: body.toolName,
      arguments: parsedArguments.data as Record<string, unknown>,
      idempotencyKey: body.idempotencyKey,
      expiresAt: new Date(Date.now() + 15 * 60_000),
    });
    return c.json({ approval }, 201);
  } catch (error) {
    if (error instanceof ApprovalIdempotencyConflictError) {
      return c.json({ error: 'CHAVE_IDEMPOTENCIA_EM_CONFLITO' }, 409);
    }
    throw error;
  }
});

app.post('/:id/approve', requireAuth, requireRole(approverRoles), async (c) => {
  const user = c.get('user');
  const approval = await approveApprovalRequest(
    createPool(c.env),
    c.req.param('id'),
    user.organizationId,
    user.uid
  );
  if (!approval) return c.json({ error: 'APROVACAO_INDISPONIVEL' }, 409);
  return c.json({ approval });
});

app.post('/:id/reject', requireAuth, requireRole(approverRoles), async (c) => {
  const user = c.get('user');
  const body = RejectApprovalSchema.parse(await c.req.json().catch(() => ({})));
  const approval = await rejectApprovalRequest(
    createPool(c.env),
    c.req.param('id'),
    user.organizationId,
    body.reason ?? null
  );
  if (!approval) return c.json({ error: 'APROVACAO_INDISPONIVEL' }, 409);
  return c.json({ approval });
});

app.post('/:id/execute', requireAuth, requireRole(approverRoles), async (c) => {
  const user = c.get('user');
  const store = createPool(c.env);
  const approval = await claimApprovalExecution(store, c.req.param('id'), user.organizationId);
  if (!approval) return c.json({ error: 'APROVACAO_INDISPONIVEL' }, 409);

  if (!(await verifyApprovalPayload(approval))) {
    await failApprovalExecution(
      store,
      approval.id,
      user.organizationId,
      'O payload persistido não corresponde ao hash aprovado.'
    );
    return c.json({ error: 'PAYLOAD_DE_APROVACAO_INVALIDO' }, 409);
  }

  const requesterTools = getAvailableTools([approval.requestedRole]);
  if (!requesterTools.includes(approval.toolName as (typeof requesterTools)[number])) {
    await failApprovalExecution(
      store,
      approval.id,
      user.organizationId,
      'O papel solicitante não está mais autorizado a executar a ferramenta.'
    );
    return c.json({ error: 'FERRAMENTA_NAO_AUTORIZADA' }, 403);
  }

  const tool = buildRegistry().find((candidate) => candidate.name === approval.toolName);
  if (!tool) {
    await failApprovalExecution(
      store,
      approval.id,
      user.organizationId,
      'Ferramenta não está mais disponível.'
    );
    return c.json({ error: 'FERRAMENTA_INDISPONIVEL' }, 409);
  }

  const parsedArguments = tool.parameters.safeParse(approval.arguments);
  if (!parsedArguments.success) {
    await failApprovalExecution(
      store,
      approval.id,
      user.organizationId,
      'Argumentos aprovados não são mais válidos.'
    );
    return c.json({ error: 'ARGUMENTOS_INVALIDOS' }, 409);
  }

  const actor: AuthUser = {
    ...user,
    uid: approval.requestedBy,
    role: approval.requestedRole,
    organizationId: approval.organizationId,
  };
  const token = getBearerToken(c.req.header('Authorization'));
  const baseUrl = new URL(c.req.url).origin;

  try {
    const result = await tool.execute(
      { env: c.env, user: actor, token, baseUrl },
      parsedArguments.data as Record<string, unknown>
    );
    const completed = await completeApprovalExecution(store, approval.id, user.organizationId);
    if (!completed) {
      return c.json({ error: 'ESTADO_DE_APROVACAO_INCONSISTENTE' }, 500);
    }
    return c.json({ approvalId: completed.id, toolName: completed.toolName, result });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await failApprovalExecution(store, approval.id, user.organizationId, message);
    return c.json({ error: 'EXECUCAO_FALHOU' }, 500);
  }
});

export default app;
