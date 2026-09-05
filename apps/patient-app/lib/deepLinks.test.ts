import { parseCalendarActionUrl } from "./deepLinks";

describe("parseCalendarActionUrl", () => {
  it("extrai o token e devolve deep + universal link para uma URL válida", () => {
    const token = "ab".repeat(32);
    const result = parseCalendarActionUrl(`https://app.moocafisio.com.br/c/${token}`);

    expect(result).toEqual({
      appLink: `fisioflow://calendar/${token}`,
      universalLink: `https://app.moocafisio.com.br/c/${token}`,
      token,
    });
  });

  it("rejeita URLs sem o formato /c/<token>", () => {
    expect(parseCalendarActionUrl("https://app.moocafisio.com.br/dashboard")).toBeNull();
    expect(parseCalendarActionUrl("https://app.moocafisio.com.br/")).toBeNull();
  });

  it("rejeita tokens fora do padrão hex de 64 caracteres", () => {
    expect(parseCalendarActionUrl("https://app.moocafisio.com.br/c/short")).toBeNull();
  });

  it("rejeita entradas vazias ou inválidas", () => {
    expect(parseCalendarActionUrl("")).toBeNull();
    expect(parseCalendarActionUrl("not a url")).toBeNull();
  });
});
