import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ActionDiffModal } from '../ActionDiffModal';

const approval = {
  id: 'approval-1',
  toolName: 'schedule_session',
  arguments: {
    patientId: '11111111-1111-4111-8111-111111111111',
    date: '2026-09-03',
    startTime: '14:30',
    durationMinutes: 50,
    notes: 'Retorno funcional',
  },
  status: 'pending' as const,
  expiresAt: '2030-01-01T15:00:00.000Z',
  requestedBy: 'user-1',
};

describe('ActionDiffModal', () => {
  it('shows a human-readable, immutable preview before approval', () => {
    render(
      <ActionDiffModal
        open
        approval={approval}
        onOpenChange={vi.fn()}
        onApprove={vi.fn()}
        onReject={vi.fn()}
        onExecute={vi.fn()}
      />
    );

    expect(
      screen.getByRole('dialog', { name: 'Revisar agendamento proposto' })
    ).toBeInTheDocument();
    expect(screen.getByText('03/09/2026 às 14:30')).toBeInTheDocument();
    expect(screen.getByText('50 minutos')).toBeInTheDocument();
    expect(screen.getByText('Retorno funcional')).toBeInTheDocument();
    expect(screen.getByText(/não foi executada/i)).toBeInTheDocument();
  });

  it('exposes independent approve and reject actions for pending requests', async () => {
    const user = userEvent.setup();
    const onApprove = vi.fn();
    const onReject = vi.fn();

    render(
      <ActionDiffModal
        open
        approval={approval}
        onOpenChange={vi.fn()}
        onApprove={onApprove}
        onReject={onReject}
        onExecute={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Aprovar proposta' }));
    await user.click(screen.getByRole('button', { name: 'Rejeitar proposta' }));

    expect(onApprove).toHaveBeenCalledWith(approval);
    expect(onReject).toHaveBeenCalledWith(approval);
  });

  it('only offers execution after the request is approved', () => {
    render(
      <ActionDiffModal
        open
        approval={{ ...approval, status: 'approved' }}
        onOpenChange={vi.fn()}
        onApprove={vi.fn()}
        onReject={vi.fn()}
        onExecute={vi.fn()}
      />
    );

    expect(screen.getByRole('button', { name: 'Executar ação aprovada' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Aprovar proposta' })).not.toBeInTheDocument();
  });
});
