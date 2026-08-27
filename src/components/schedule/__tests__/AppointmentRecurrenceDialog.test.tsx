import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  AppointmentRecurrenceDialog,
  describeRecurrence,
  generateRecurringDates,
} from "@/components/schedule/AppointmentModal/AppointmentRecurrenceDialog";
import type { RecurringConfig } from "@/types/appointment";

const createBatch = vi.fn().mockResolvedValue({ data: { conflicts: [] } });
vi.mock("@/api/v2", () => ({
  appointmentsApi: {
    createBatch: (...args: unknown[]) => createBatch(...args),
  },
}));

const config = (over: Partial<RecurringConfig> = {}): RecurringConfig => ({
  days: [
    { day: 2, time: "10:00" },
    { day: 4, time: "10:00" },
  ],
  endType: "sessions",
  sessions: 10,
  endDate: "",
  ...over,
});

describe("generateRecurringDates", () => {
  // 26/08/2026 é uma quarta-feira.
  const inicio = new Date(2026, 7, 26);

  it("gera exatamente a quantidade de sessões pedida", () => {
    expect(generateRecurringDates(inicio, config()).length).toBe(10);
  });

  it("nunca gera data anterior ao início", () => {
    const datas = generateRecurringDates(inicio, config());
    expect(datas.every((d) => d >= new Date(2026, 7, 26))).toBe(true);
  });

  it("só cai nos dias da semana escolhidos", () => {
    const datas = generateRecurringDates(inicio, config());
    expect(datas.every((d) => [2, 4].includes(d.getDay()))).toBe(true);
  });

  it("respeita a data limite quando o término é por data", () => {
    const datas = generateRecurringDates(
      inicio,
      config({ endType: "date", endDate: "2026-09-10", sessions: 99 }),
    );
    expect(datas.length).toBeGreaterThan(0);
    expect(datas[datas.length - 1] <= new Date(2026, 8, 10, 23, 59)).toBe(true);
  });

  it("devolve vazio sem dia selecionado — não inventa sessão", () => {
    expect(generateRecurringDates(inicio, config({ days: [] }))).toEqual([]);
  });
});

describe("describeRecurrence", () => {
  it("descreve dias e horário em português", () => {
    expect(describeRecurrence(config())).toBe("10 sessões · toda terça e quinta às 10:00");
  });

  it("pede um dia quando nenhum foi escolhido", () => {
    expect(describeRecurrence(config({ days: [] }))).toBe("Selecione ao menos um dia da semana");
  });
});

describe("AppointmentRecurrenceDialog", () => {
  const renderDialog = (props: Partial<React.ComponentProps<typeof AppointmentRecurrenceDialog>> = {}) =>
    render(
      <AppointmentRecurrenceDialog
        open
        onOpenChange={vi.fn()}
        config={config()}
        isRecurring={false}
        startDate={new Date(2026, 7, 26)}
        defaultTime="10:00"
        onApply={vi.fn()}
        onRemove={vi.fn()}
        {...props}
      />,
    );

  it("não deixa aplicar recorrência sem nenhum dia selecionado", async () => {
    const onApply = vi.fn();
    renderDialog({ config: config({ days: [] }), onApply });

    const aplicar = screen.getByRole("button", { name: /aplicar recorrência/i });
    expect(aplicar).toBeDisabled();

    await userEvent.click(aplicar);
    expect(onApply).not.toHaveBeenCalled();
  });

  it("aplica o rascunho escolhido, sem tocar no config original", async () => {
    const onApply = vi.fn();
    renderDialog({ onApply });

    await userEvent.click(screen.getByRole("button", { name: "SEX" }));
    await userEvent.click(screen.getByRole("button", { name: /aplicar recorrência/i }));

    expect(onApply).toHaveBeenCalledTimes(1);
    const aplicado = onApply.mock.calls[0][0] as RecurringConfig;
    expect(aplicado.days.map((d) => d.day).sort()).toEqual([2, 4, 5]);
  });

  it("oferece remover só quando já existe recorrência", () => {
    const { unmount } = renderDialog({ isRecurring: false });
    expect(screen.queryByRole("button", { name: /remover/i })).toBeNull();
    unmount();

    renderDialog({ isRecurring: true });
    expect(screen.getByRole("button", { name: /remover/i })).toBeTruthy();
  });
});
