export const testUsers = {
  admin: {
    email: process.env.E2E_LOGIN_EMAIL || "",
    password: process.env.E2E_LOGIN_PASSWORD || "",
    role: "admin",
    expectedOrganizationId: "00000000-0000-0000-0000-000000000001",
  },
  fisio: {
    email: process.env.E2E_EMAIL || "",
    password: process.env.E2E_PASSWORD || "",
    role: "fisioterapeuta",
    expectedOrganizationId: "00000000-0000-0000-0000-000000000001",
  },
  estagiario: {
    email: process.env.E2E_INTERN_EMAIL || process.env.TEST_USER_EMAIL || "estagiario.teste@moocafisio.com.br",
    password: process.env.E2E_INTERN_PASSWORD || process.env.TEST_USER_PASSWORD || "",
    role: "estagiario",
    expectedOrganizationId: "00000000-0000-0000-0000-000000000001",
  },
  // User for specialized tests
  rafael: {
    email: process.env.E2E_EMAIL || "",
    password: process.env.E2E_PASSWORD || "",
    role: "professional",
    expectedOrganizationId: "00000000-0000-0000-0000-000000000001",
  },
};

// Dados de teste para organização
export const testOrganization = {
  name: "FisioFlow",
  slug: "fisioflow",
};

export const testEvento = {
  nome: "Corrida Teste E2E",
  descricao: "Evento criado automaticamente para testes",
  categoria: "corrida",
  local: "Parque Ibirapuera",
  dataInicio: "2025-12-01",
  dataFim: "2025-12-01",
  gratuito: false,
  linkWhatsApp: "https://wa.me/5511999999999",
  valorPadraoPrestador: 150.0,
};

export const testPrestador = {
  nome: "João Silva",
  contato: "joao@example.com",
  cpfCnpj: "123.456.789-00",
  valorAcordado: 200.0,
  statusPagamento: "PENDENTE",
};

export const testChecklistItem = {
  titulo: "Tendas",
  tipo: "alugar",
  quantidade: 5,
  custoUnitario: 100.0,
};

export const testParticipante = {
  nome: "Maria Santos",
  contato: "maria@example.com",
  instagram: "@mariasantos",
  seguePerfil: true,
  observacoes: "Primeira vez no evento",
};
