import { Hono } from "hono";
import { z } from "zod";
import { zValidator } from "@hono/zod-validator";
import { eq, and, gte, lte } from "drizzle-orm";
import { db } from "../lib/db/drizzle";
import { patients, appointments } from "@fisioflow/db";
import { HonoEnv } from "../types";

export const checkinRouter = new Hono<HonoEnv>();

const BiometricRegisterSchema = z.object({
  patientId: z.string().uuid(),
  faceDescriptor: z.array(z.number()).length(128), // Face-api.js default is 128
});

// Registrar o vetor biométrico de um paciente
checkinRouter.post(
  "/biometrics/register",
  zValidator("json", BiometricRegisterSchema),
  async (c) => {
    const orgId = c.get("orgId");
    const { patientId, faceDescriptor } = c.req.valid("json");

    // Verificar se o paciente existe na organização (já protegido pelo RLS no db se usarmos o client config, mas validando aqui)
    const [patient] = await db
      .select()
      .from(patients)
      .where(and(eq(patients.id, patientId), eq(patients.organizationId, orgId)));

    if (!patient) {
      return c.json({ error: "Paciente não encontrado." }, 404);
    }

    // Salva o vetor
    await db
      .update(patients)
      .set({ faceDescriptor, updatedAt: new Date() })
      .where(eq(patients.id, patientId));

    return c.json({ success: true, message: "Biometria facial registrada com sucesso." });
  },
);

const FacialMatchSchema = z.object({
  faceDescriptor: z.array(z.number()).length(128),
  threshold: z.number().default(0.55), // Distância euclidiana máxima
});

// Comparar rosto da câmera com pacientes agendados para hoje
checkinRouter.post(
  "/facial-match",
  zValidator("json", FacialMatchSchema),
  async (c) => {
    const orgId = c.get("orgId");
    const { faceDescriptor, threshold } = c.req.valid("json");

    // Pega início e fim de hoje
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const endOfToday = new Date(today);
    endOfToday.setHours(23, 59, 59, 999);

    // Busca agendamentos de hoje na organização
    // Em produção real com milhões de linhas, um pgvector faria isso no DB.
    // Para clínicas pequenas/médias (30-50 atendimentos/dia), resolver a matemática no Edge é ultra rápido e não exige setup de vector index.
    const todayAppointments = await db
      .select({
        appointmentId: appointments.id,
        patientId: patients.id,
        patientName: patients.fullName,
        service: appointments.title,
        startTime: appointments.startTime,
        faceDescriptor: patients.faceDescriptor,
      })
      .from(appointments)
      .innerJoin(patients, eq(appointments.patientId, patients.id))
      .where(
        and(
          eq(appointments.organizationId, orgId),
          gte(appointments.startTime, today),
          lte(appointments.startTime, endOfToday),
          // Pode filtrar por status "scheduled"
        )
      );

    // Função de distância Euclidiana
    const euclideanDistance = (v1: number[], v2: number[]) => {
      let sum = 0;
      for (let i = 0; i < 128; i++) {
        const diff = v1[i] - v2[i];
        sum += diff * diff;
      }
      return Math.sqrt(sum);
    };

    let bestMatch = null;
    let minDistance = Infinity;

    for (const apt of todayAppointments) {
      if (!apt.faceDescriptor || !Array.isArray(apt.faceDescriptor) || apt.faceDescriptor.length !== 128) {
        continue;
      }

      const distance = euclideanDistance(faceDescriptor, apt.faceDescriptor);

      if (distance < minDistance) {
        minDistance = distance;
        bestMatch = apt;
      }
    }

    if (bestMatch && minDistance <= threshold) {
      return c.json({
        match: true,
        patient: {
          id: bestMatch.patientId,
          name: bestMatch.patientName,
          appointmentId: bestMatch.appointmentId,
          service: bestMatch.service,
          startTime: bestMatch.startTime,
        },
        distance: minDistance,
      });
    }

    return c.json({ match: false, distance: minDistance });
  },
);

const ConfirmCheckinSchema = z.object({
  appointmentId: z.string().uuid(),
});

// Atualiza o status do paciente para "Aguardando"
checkinRouter.post(
  "/confirm",
  zValidator("json", ConfirmCheckinSchema),
  async (c) => {
    const orgId = c.get("orgId");
    const { appointmentId } = c.req.valid("json");

    // Verifica agendamento
    const [apt] = await db
      .select()
      .from(appointments)
      .where(and(eq(appointments.id, appointmentId), eq(appointments.organizationId, orgId)));

    if (!apt) {
      return c.json({ error: "Agendamento não encontrado" }, 404);
    }

    // Atualiza status para 'waiting' (ou equivalente no seu schema, ex: 'arrived')
    await db
      .update(appointments)
      .set({
        status: "waiting", // Ou "arrived" se o enum for diferente
        updatedAt: new Date(),
      })
      .where(eq(appointments.id, appointmentId));

    // Aqui emitiríamos um evento SSE / WebSocket (Partykit) se integrado,
    // mas o Frontend já emite `window.dispatchEvent` para refletir UI local
    // e os hooks do React-Query farão re-fetch no background.

    return c.json({ success: true, message: "Check-in confirmado com sucesso." });
  },
);
