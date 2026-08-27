import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { PatientRow } from '@/types/workers';
import { PatientsTable } from '../PatientsTable';

vi.mock('@/components/patient/PatientActions', () => ({
  PatientActions: () => <div data-testid="patient-actions" />,
}));
vi.mock('@/hooks/performance', () => ({
  usePrefetchPatientOnHover: () => ({ prefetch: vi.fn() }),
}));
vi.mock('@/hooks/useIntelligentPreload', () => ({
  useNavPreload: () => ({ preloadRoute: vi.fn() }),
}));

const TODAY_AT_16 = (() => {
  const date = new Date();
  date.setHours(16, 0, 0, 0);
  return date.toISOString();
})();

const PATIENTS = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    full_name: 'Diego Costa',
    cpf: '01955412312',
    phone: '11988124411',
    birth_date: '1992-04-10',
    status: 'Em Tratamento',
    classification: 'active',
    primaryPathology: 'Lombalgia crônica',
    activeProtocolName: 'Pós-cirúrgico de LCA',
    activeProtocolPhase: 'Fase 3 · fortalecimento',
    payerModel: 'convenio',
    professionalName: 'Rafael M.',
    sessionsCompleted: 15,
    totalAppointments: 20,
    noShowCount: 1,
    nextAppointmentDate: TODAY_AT_16,
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    full_name: 'Marcos Silveira',
    status: 'Em Tratamento',
    classification: 'at_risk',
    primaryPathology: 'Cervicalgia postural',
    sessionsCompleted: 5,
    totalAppointments: 12,
    noShowCount: 5,
    nextAppointmentDate: null,
  },
  {
    id: '33333333-3333-4333-8333-333333333333',
    full_name: 'Lucas Nogueira',
    status: 'Inicial',
    classification: 'new_patient',
    sessionsCompleted: 0,
    noShowCount: 0,
  },
] as unknown as PatientRow[];

function renderTable(overrides: Partial<React.ComponentProps<typeof PatientsTable>> = {}) {
  const props = {
    patients: PATIENTS,
    selectedId: null,
    onSelect: vi.fn(),
    onOpenProfile: vi.fn(),
    ...overrides,
  };
  render(
    <MemoryRouter>
      <PatientsTable {...props} />
    </MemoryRouter>
  );
  return props;
}

function rowFor(id: string) {
  return screen.getByTestId(`patient-card-${id}`);
}

describe('PatientsTable', () => {
  it('renderiza uma linha por paciente com as colunas do layout', () => {
    renderTable();

    for (const column of [
      'Paciente',
      'Contato',
      'Protocolo ativo',
      'Adesão',
      'Sessões',
      'Próxima sessão',
      'Fisio responsável',
      'Status',
    ]) {
      expect(screen.getByRole('columnheader', { name: column })).toBeInTheDocument();
    }

    expect(screen.getAllByRole('row')).toHaveLength(PATIENTS.length + 1);
  });

  it('mostra identificação, contato e responsável do paciente', () => {
    renderTable();
    const row = within(rowFor(PATIENTS[0].id));

    expect(row.getByText('Diego Costa')).toBeInTheDocument();
    expect(row.getByText(/019\.554\.\*\*\*-12/)).toBeInTheDocument();
    expect(row.getByText('(11) 98812-4411')).toBeInTheDocument();
    expect(row.getByText('Convênio')).toBeInTheDocument();
    expect(row.getByText('Pós-cirúrgico de LCA')).toBeInTheDocument();
    expect(row.getByText('Rafael M.')).toBeInTheDocument();
    expect(row.getByText('ATIVO')).toBeInTheDocument();
  });

  it('mostra o protocolo em curso, com a patologia como fallback', () => {
    renderTable();

    // Com protocolo atribuído, é ele que a coluna mostra — não a patologia.
    const comProtocolo = within(rowFor(PATIENTS[0].id));
    expect(comProtocolo.getByTestId('patient-protocol')).toHaveTextContent(
      'Pós-cirúrgico de LCA'
    );
    expect(comProtocolo.getByText('FASE 3 · FORTALECIMENTO')).toBeInTheDocument();
    expect(comProtocolo.queryByText('Lombalgia crônica')).not.toBeInTheDocument();

    // Sem protocolo, cai para a patologia primária e não inventa fase.
    expect(within(rowFor(PATIENTS[1].id)).getByTestId('patient-protocol')).toHaveTextContent(
      'Cervicalgia postural'
    );

    // Sem protocolo e sem patologia.
    expect(within(rowFor(PATIENTS[2].id)).getByTestId('patient-protocol')).toHaveTextContent(
      'Sem condição definida'
    );
  });

  it('calcula adesão sobre o que já passou e mostra "—" sem histórico', () => {
    renderTable();

    const adherenceOf = (id: string) =>
      within(rowFor(id)).getByTestId('patient-adherence').textContent;

    // 15 de 20 agendadas — bate com o "15/20" da coluna ao lado
    expect(adherenceOf(PATIENTS[0].id)).toBe('75%');
    // 5 de 12 agendadas
    expect(adherenceOf(PATIENTS[1].id)).toBe('42%');
    expect(adherenceOf(PATIENTS[2].id)).toBe('—');
  });

  it('destaca ausência de agendamento e rotula o dia de hoje', () => {
    renderTable();

    expect(within(rowFor(PATIENTS[0].id)).getByText('Hoje')).toBeInTheDocument();
    expect(within(rowFor(PATIENTS[0].id)).getByText('16:00')).toBeInTheDocument();
    expect(within(rowFor(PATIENTS[1].id)).getByText('Sem agendamento')).toBeInTheDocument();
  });

  it('mostra sessões realizadas sobre o total agendado', () => {
    renderTable();
    expect(within(rowFor(PATIENTS[0].id)).getByText('/20')).toBeInTheDocument();
    // sem agenda registrada o denominador fica em branco, não em zero
    expect(within(rowFor(PATIENTS[2].id)).getByText('/—')).toBeInTheDocument();
  });

  it('seleciona ao clicar na linha e abre o prontuário pela ação dedicada', async () => {
    const user = userEvent.setup();
    const { onSelect, onOpenProfile } = renderTable();

    await user.click(rowFor(PATIENTS[0].id));
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: PATIENTS[0].id }));

    await user.click(
      within(rowFor(PATIENTS[1].id)).getByRole('button', { name: 'Abrir prontuário' })
    );
    expect(onOpenProfile).toHaveBeenCalledWith(expect.objectContaining({ id: PATIENTS[1].id }));
    // a ação de prontuário não deve arrastar a seleção junto
    expect(onSelect).toHaveBeenCalledTimes(1);
  });
});
