import { describe, expect, it, vi } from 'vitest';
import {
  ApprovalIdempotencyConflictError,
  approveApprovalRequest,
  claimApprovalExecution,
  completeApprovalExecution,
  createApprovalRequest,
  hashApprovalPayload,
  listApprovalRequests,
  verifyApprovalPayload,
  type ApprovalStore,
} from '../approvalService';

const actor = {
  uid: 'user-1',
  organizationId: 'org-1',
  role: 'recepcionista',
};

const approvalRow = {
  id: 'approval-1',
  organization_id: 'org-1',
  requested_by: 'user-1',
  requested_role: 'recepcionista',
  tool_name: 'schedule_session',
  arguments: { patientId: 'patient-1', nested: { a: 1, b: 2 } },
  arguments_hash: 'hash',
  idempotency_key: 'chat-message-1:call-1',
  status: 'pending',
  expires_at: '2030-01-01T00:15:00.000Z',
};

describe('approvalService', () => {
  it('hashes the tool name and nested arguments canonically', async () => {
    const first = await hashApprovalPayload('schedule_session', {
      patientId: 'patient-1',
      nested: { b: 2, a: 1 },
    });
    const second = await hashApprovalPayload('schedule_session', {
      nested: { a: 1, b: 2 },
      patientId: 'patient-1',
    });

    expect(first).toBe(second);
  });

  it('rejects an approval whose persisted payload no longer matches its hash', async () => {
    const argumentsHash = await hashApprovalPayload('schedule_session', approvalRow.arguments);

    await expect(
      verifyApprovalPayload({
        toolName: approvalRow.tool_name,
        argumentsHash,
        arguments: { ...approvalRow.arguments, patientId: 'patient-tampered' },
      })
    ).resolves.toBe(false);
  });

  it('accepts an approval whose persisted payload still matches its hash', async () => {
    const argumentsHash = await hashApprovalPayload('schedule_session', approvalRow.arguments);

    await expect(
      verifyApprovalPayload({
        toolName: approvalRow.tool_name,
        argumentsHash,
        arguments: approvalRow.arguments,
      })
    ).resolves.toBe(true);
  });

  it('persists the requester, organization, hash, and expiry', async () => {
    const query = vi.fn().mockResolvedValueOnce({ rows: [approvalRow] });
    const store: ApprovalStore = { query };

    const approval = await createApprovalRequest(store, {
      actor,
      toolName: 'schedule_session',
      arguments: approvalRow.arguments,
      idempotencyKey: approvalRow.idempotency_key,
      expiresAt: new Date(approvalRow.expires_at),
    });

    expect(approval).toMatchObject({
      id: 'approval-1',
      organizationId: 'org-1',
      requestedBy: 'user-1',
      requestedRole: 'recepcionista',
      toolName: 'schedule_session',
      status: 'pending',
    });
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO approval_requests'),
      expect.arrayContaining(['org-1', 'user-1', 'recepcionista', 'schedule_session'])
    );
  });

  it('returns the existing approval when an identical request is retried', async () => {
    const argumentsHash = await hashApprovalPayload('schedule_session', approvalRow.arguments);
    const query = vi
      .fn()
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ ...approvalRow, arguments_hash: argumentsHash }] });
    const store: ApprovalStore = { query };

    const approval = await createApprovalRequest(store, {
      actor,
      toolName: 'schedule_session',
      arguments: approvalRow.arguments,
      idempotencyKey: approvalRow.idempotency_key,
      expiresAt: new Date(approvalRow.expires_at),
    });

    expect(approval).toMatchObject({ id: 'approval-1', argumentsHash });
    expect(query).toHaveBeenCalledTimes(2);
  });

  it('rejects reuse of an idempotency key for a different payload', async () => {
    const query = vi
      .fn()
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [approvalRow] });
    const store: ApprovalStore = { query };

    await expect(
      createApprovalRequest(store, {
        actor,
        toolName: 'schedule_session',
        arguments: { ...approvalRow.arguments, patientId: 'different-patient' },
        idempotencyKey: approvalRow.idempotency_key,
        expiresAt: new Date(approvalRow.expires_at),
      })
    ).rejects.toBeInstanceOf(ApprovalIdempotencyConflictError);
  });

  it('requires a different actor to approve a pending request', async () => {
    const query = vi.fn().mockResolvedValueOnce({ rows: [] });
    const store: ApprovalStore = { query };

    const approved = await approveApprovalRequest(store, 'approval-1', 'org-1', 'user-1');

    expect(approved).toBeNull();
    expect(query).toHaveBeenCalledWith(expect.stringContaining('requested_by <> $3'), [
      'approval-1',
      'org-1',
      'user-1',
    ]);
  });

  it('claims an approved request with one conditional database update', async () => {
    const query = vi
      .fn()
      .mockResolvedValueOnce({ rows: [{ ...approvalRow, status: 'executing' }] });
    const store: ApprovalStore = { query };

    const claimed = await claimApprovalExecution(store, 'approval-1', 'org-1');

    expect(claimed).toMatchObject({ id: 'approval-1', status: 'executing' });
    expect(query).toHaveBeenCalledWith(expect.stringContaining("status = 'approved'"), [
      'approval-1',
      'org-1',
    ]);
  });

  it('does not claim the same approved request twice', async () => {
    const query = vi
      .fn()
      .mockResolvedValueOnce({ rows: [{ ...approvalRow, status: 'executing' }] })
      .mockResolvedValueOnce({ rows: [] });
    const store: ApprovalStore = { query };

    const first = await claimApprovalExecution(store, 'approval-1', 'org-1');
    const second = await claimApprovalExecution(store, 'approval-1', 'org-1');

    expect(first).toMatchObject({ status: 'executing' });
    expect(second).toBeNull();
    expect(query).toHaveBeenCalledTimes(2);
  });

  it('records and returns the executed state after a successful tool call', async () => {
    const query = vi.fn().mockResolvedValueOnce({ rows: [{ ...approvalRow, status: 'executed' }] });
    const store: ApprovalStore = { query };

    const completed = await completeApprovalExecution(store, 'approval-1', 'org-1');

    expect(completed).toMatchObject({ id: 'approval-1', status: 'executed' });
    expect(query).toHaveBeenCalledWith(expect.stringContaining('RETURNING *'), [
      'approval-1',
      'org-1',
    ]);
  });

  it('lists actionable pending or approved approvals from the approver organization', async () => {
    const query = vi.fn().mockResolvedValueOnce({ rows: [approvalRow] });
    const store: ApprovalStore = { query };

    const approvals = await listApprovalRequests(store, 'org-1');

    expect(approvals).toMatchObject([{ id: 'approval-1', status: 'pending' }]);
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining("status IN ('pending', 'approved')"),
      ['org-1']
    );
  });
});
