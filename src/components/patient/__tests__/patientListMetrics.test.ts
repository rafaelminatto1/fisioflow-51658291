import { describe, expect, it } from 'vitest';
import type { PatientRow } from '@/types/workers';
import {
  activeProtocolLabel,
  adherenceTone,
  formatPhone,
  getAdherence,
  getAverageAdherence,
  getNextSession,
  maskCpf,
} from '../patientListMetrics';

function makePatient(overrides: Partial<PatientRow>): PatientRow {
  return { id: 'p1', full_name: 'Teste', ...overrides } as PatientRow;
}

describe('getAdherence', () => {
  it('mede sessões realizadas sobre as faltas quando não há total agendado', () => {
    expect(getAdherence(makePatient({ sessionsCompleted: 9, noShowCount: 1 }))).toBe(90);
  });

  it('usa o total agendado quando ele é maior que realizadas + faltas', () => {
    // O caso real da base: no_show_count zerado mascarava 33 de 38 como 100%.
    expect(
      getAdherence(makePatient({ sessionsCompleted: 33, totalAppointments: 38, noShowCount: 0 }))
    ).toBe(87);
  });

  it('não deixa o total defasado puxar a adesão acima de 100%', () => {
    expect(
      getAdherence(makePatient({ sessionsCompleted: 12, totalAppointments: 8, noShowCount: 0 }))
    ).toBe(100);
  });

  it('devolve null sem histórico, em vez de fingir 0%', () => {
    expect(getAdherence(makePatient({ sessionsCompleted: 0, noShowCount: 0 }))).toBeNull();
  });

  it('não carimba 0% em quem só tem sessão futura agendada', () => {
    expect(
      getAdherence(makePatient({ sessionsCompleted: 0, noShowCount: 0, totalAppointments: 1 }))
    ).toBeNull();
  });

  it('mas mede quem já faltou sem nunca ter comparecido', () => {
    expect(getAdherence(makePatient({ sessionsCompleted: 0, noShowCount: 2 }))).toBe(0);
  });

  it('aceita as chaves snake_case da API', () => {
    expect(getAdherence(makePatient({ sessions_completed: 1, no_show_count: 3 }))).toBe(25);
    expect(getAdherence(makePatient({ sessions_completed: 5, total_appointments: 20 }))).toBe(25);
  });
});

describe('getAverageAdherence', () => {
  it('ignora quem não tem histórico', () => {
    const patients = [
      makePatient({ id: 'a', sessionsCompleted: 8, noShowCount: 2 }),
      makePatient({ id: 'b', sessionsCompleted: 6, noShowCount: 4 }),
      makePatient({ id: 'c' }),
    ];
    expect(getAverageAdherence(patients)).toBe(70);
  });

  it('devolve null quando ninguém tem histórico', () => {
    expect(getAverageAdherence([makePatient({})])).toBeNull();
  });
});

describe('adherenceTone', () => {
  it('classifica em faixas de cor', () => {
    expect(adherenceTone(85)).toBe('high');
    expect(adherenceTone(65)).toBe('mid');
    expect(adherenceTone(40)).toBe('low');
    expect(adherenceTone(null)).toBe('none');
  });
});

describe('maskCpf', () => {
  it('mascara o miolo do CPF', () => {
    expect(maskCpf('01955412312')).toBe('019.554.***-12');
  });

  it('devolve null para valor incompleto', () => {
    expect(maskCpf('123')).toBeNull();
    expect(maskCpf(null)).toBeNull();
  });
});

describe('formatPhone', () => {
  it('formata celular e fixo, descartando o DDI', () => {
    expect(formatPhone('5511988124411')).toBe('(11) 98812-4411');
    expect(formatPhone('1133334444')).toBe('(11) 3333-4444');
  });
});

describe('getNextSession', () => {
  it('marca ausência de agendamento', () => {
    expect(getNextSession(makePatient({}))).toEqual({
      day: 'Sem agendamento',
      time: null,
      missing: true,
    });
  });

  it('rotula o dia de hoje', () => {
    const today = new Date();
    today.setHours(16, 0, 0, 0);
    const next = getNextSession(makePatient({ nextAppointmentDate: today.toISOString() }));
    expect(next.missing).toBe(false);
    expect(next.day).toBe('Hoje');
    expect(next.time).toBe('16:00');
  });
});

describe('activeProtocolLabel', () => {
  const base = { id: 'p1' } as PatientRow;

  it('mostra o protocolo em curso com a fase em caixa alta', () => {
    expect(
      activeProtocolLabel({
        ...base,
        activeProtocolName: 'Pós-cirúrgico de LCA',
        activeProtocolPhase: 'Fase 3 · fortalecimento',
        primaryPathology: 'Lombalgia crônica',
      })
    ).toEqual({
      title: 'Pós-cirúrgico de LCA',
      phase: 'FASE 3 · FORTALECIMENTO',
      hasProtocol: true,
    });
  });

  it('não inventa sub-linha quando o protocolo não tem fase', () => {
    expect(
      activeProtocolLabel({ ...base, activeProtocolName: 'Reabilitação vestibular' })
    ).toEqual({ title: 'Reabilitação vestibular', phase: null, hasProtocol: true });
  });

  it('trata fase em branco como ausente', () => {
    const label = activeProtocolLabel({
      ...base,
      activeProtocolName: 'Corrida · prevenção',
      activeProtocolPhase: '   ',
    });
    expect(label.phase).toBeNull();
  });

  it('cai para a patologia primária quando não há protocolo atribuído', () => {
    expect(
      activeProtocolLabel({ ...base, primaryPathology: 'Tendinopatia de punho' })
    ).toEqual({ title: 'Tendinopatia de punho', phase: null, hasProtocol: false });
  });

  it('aceita o formato snake_case vindo do Worker', () => {
    expect(
      activeProtocolLabel({
        ...base,
        active_protocol_name: 'Artrose de joelho',
        active_protocol_phase: 'fase 2 · força',
      })
    ).toEqual({ title: 'Artrose de joelho', phase: 'FASE 2 · FORÇA', hasProtocol: true });
  });

  it('nunca devolve título vazio', () => {
    expect(activeProtocolLabel(base).title).toBe('Sem condição definida');
    expect(activeProtocolLabel({ ...base, primaryPathology: '  ' }).title).toBe(
      'Sem condição definida'
    );
  });
});
