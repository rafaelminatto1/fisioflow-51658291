// Deep/universal link helper para a action URL do paciente (Wave C — T033).
// Decodifica a URL pública e devolve um link nativo do app (custom scheme +
// universal link) sem nunca expor UUIDs no caminho nativo.
export type NativeDeepLink = {
  appLink: string; // fisioflow://calendar/<token>  (custom scheme)
  universalLink: string; // https://app.moocafisio.com.br/c/<token>
  token: string;
};

const TOKEN_PATTERN = /^[a-f0-9]{64}$/;

export function parseCalendarActionUrl(input: string, appHost = "app.moocafisio.com.br"): NativeDeepLink | null {
  if (typeof input !== "string" || input.length === 0) return null;
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return null;
  }
  const match = /^\/c\/([a-f0-9]{64})\/?$/.exec(url.pathname);
  if (!match) return null;
  const token = match[1];
  if (!TOKEN_PATTERN.test(token)) return null;
  return {
    appLink: `fisioflow://calendar/${token}`,
    universalLink: `${url.protocol}//${appHost}/c/${token}`,
    token,
  };
}
