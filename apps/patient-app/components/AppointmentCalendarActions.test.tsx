import React from "react";
import TestRenderer, { act } from "react-test-renderer";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mockPresentAppointmentEvent = jest.fn();

jest.mock("react-native", () => ({
  ActivityIndicator: "ActivityIndicator",
  StyleSheet: { create: (styles: unknown) => styles },
  Text: "Text",
  TouchableOpacity: "TouchableOpacity",
  View: "View",
}), { virtual: true });

jest.mock("@expo/vector-icons", () => ({ Ionicons: "Ionicons" }), { virtual: true });
jest.mock("@/hooks/useColorScheme", () => ({
  useColors: () => ({
    primary: "#0D9488",
    surface: "#F9FAFB",
    text: "#111827",
    textSecondary: "#6B7280",
    border: "#E5E7EB",
    error: "#EF4444",
    success: "#10B981",
  }),
}));
jest.mock("@/lib/calendar", () => ({ presentAppointmentEvent: mockPresentAppointmentEvent }));

import { AppointmentCalendarActions } from "./AppointmentCalendarActions";

const appointment = {
  id: "appointment-1",
  date: "2026-09-10",
  time: "14:30",
  professionalName: "Dra. Amanda",
  location: "Rua pública, 123",
};

function textContent(renderer: TestRenderer.ReactTestRenderer) {
  return renderer.root
    .findAllByType("Text" as never)
    .map((node) => node.children.join(""))
    .join(" ");
}

describe("AppointmentCalendarActions", () => {
  beforeEach(() => {
    mockPresentAppointmentEvent.mockReset();
  });

  it("adds one appointment through the native editor and confirms success", async () => {
    mockPresentAppointmentEvent.mockResolvedValue({ status: "saved" });
    let renderer!: TestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = TestRenderer.create(<AppointmentCalendarActions appointment={appointment} />);
    });
    const addButton = renderer.root.findByProps({ accessibilityLabel: "Adicionar ao calendário" });

    await act(async () => {
      await addButton.props.onPress();
    });

    expect(mockPresentAppointmentEvent).toHaveBeenCalledWith(appointment);
    expect(textContent(renderer)).toContain("Horário adicionado ao calendário.");
  });

  it("shows a fallback message when the native editor fails", async () => {
    mockPresentAppointmentEvent.mockResolvedValue({ status: "error" });
    let renderer!: TestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = TestRenderer.create(<AppointmentCalendarActions appointment={appointment} />);
    });

    await act(async () => {
      await renderer.root.findByProps({ accessibilityLabel: "Adicionar ao calendário" }).props.onPress();
    });

    expect(textContent(renderer)).toContain(
      "Não foi possível abrir o calendário. Tente novamente neste aparelho.",
    );
  });

  it("blocks duplicate taps while the native editor is opening", async () => {
    let finish!: (value: { status: "cancelled" }) => void;
    mockPresentAppointmentEvent.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    let renderer!: TestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = TestRenderer.create(<AppointmentCalendarActions appointment={appointment} />);
    });
    const onPress = renderer.root.findByProps({ accessibilityLabel: "Adicionar ao calendário" }).props.onPress;

    await act(async () => {
      const first = onPress();
      const second = onPress();
      finish({ status: "cancelled" });
      await Promise.all([first, second]);
    });

    expect(mockPresentAppointmentEvent).toHaveBeenCalledTimes(1);
  });

  it("explains that automatic calendar sync is not available yet", async () => {
    let renderer!: TestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = TestRenderer.create(<AppointmentCalendarActions appointment={appointment} />);
    });

    const automaticButton = renderer.root.findByProps({
      accessibilityLabel: "Adicionar sempre automaticamente",
    });
    expect(automaticButton.props.disabled).toBe(true);
    expect(textContent(renderer)).toContain("Sincronização automática estará disponível em breve.");
  });
});
