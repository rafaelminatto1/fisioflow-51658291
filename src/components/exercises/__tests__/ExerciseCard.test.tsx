import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import React from "react";
import { ExerciseCard } from "../ExerciseCard";
import type { Exercise } from "@/hooks/useExercises";

const mockExerciseWithVideo: Exercise = {
  id: "ex-1",
  name: "Mobilização de Tornozelo com Cinto",
  description: "Mobilização anterior e posterior para ganho de dorsiflexão.",
  category: "Mobilidade",
  difficulty: "intermediate",
  video_url: "https://example.com/video.mp4",
  thumbnail_url: "https://example.com/thumb.jpg",
  sets: 3,
  repetitions: 15,
  duration: 45,
  tags: ["tornozelo", "dorsiflexão"],
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

const mockExerciseWithoutVideo: Exercise = {
  id: "ex-2",
  name: "Flexão Plantar Isométrica",
  description: "Contração isométrica sustentada em posição neutra.",
  category: "Fortalecimento",
  difficulty: "beginner",
  video_url: null,
  thumbnail_url: null,
  sets: 4,
  repetitions: 10,
  tags: ["tornozelo", "panturrilha"],
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

describe("ExerciseCard Component", () => {
  it("renderiza variante padrão com badge 'Vídeo' quando há URL de vídeo", () => {
    const handleView = vi.fn();
    render(
      <ExerciseCard
        exercise={mockExerciseWithVideo}
        variant="default"
        onView={handleView}
      />,
    );

    expect(screen.getByText("Mobilização de Tornozelo com Cinto")).toBeDefined();
    expect(screen.getByText("Vídeo")).toBeDefined();
    expect(screen.getByText("3x")).toBeDefined();
    expect(screen.getByText("15 reps")).toBeDefined();
  });

  it("renderiza variante padrão com badge 'Sem vídeo' honesto quando não há URL de vídeo", () => {
    const handleView = vi.fn();
    render(
      <ExerciseCard
        exercise={mockExerciseWithoutVideo}
        variant="default"
        onView={handleView}
      />,
    );

    expect(screen.getByText("Flexão Plantar Isométrica")).toBeDefined();
    expect(screen.getByText("Sem vídeo")).toBeDefined();
  });

  it("renderiza variante compacta para sidebar e dispara onView ao ser clicado", () => {
    const handleView = vi.fn();
    render(
      <ExerciseCard
        exercise={mockExerciseWithVideo}
        variant="compact"
        onView={handleView}
      />,
    );

    expect(screen.getByText("Mobilização de Tornozelo com Cinto")).toBeDefined();
    expect(screen.getByText("Vídeo")).toBeDefined();

    // Clica no card compacto
    const card = screen.getByRole("button", { name: "Mobilização de Tornozelo com Cinto" });
    fireEvent.click(card);
    expect(handleView).toHaveBeenCalledTimes(1);
  });
});
