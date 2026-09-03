export const getWorkersApiUrl = (): string => {
  const fallbackUrl = "https://api-pro.moocafisio.com.br";

  if (typeof window !== "undefined" && window.location?.hostname) {
    const hostname = window.location.hostname;
    if (hostname.includes("rafalegollas.workers.dev")) {
      return fallbackUrl;
    }
  }

  const envUrl = import.meta.env.VITE_WORKERS_API_URL;
  if (envUrl) {
    return envUrl.replace(/\/$/, "");
  }

  if (
    typeof window !== "undefined" &&
    import.meta.env.MODE !== "test" &&
    window.location?.origin
  ) {
    const hostname = window.location.hostname;
    if (hostname === "localhost" || hostname === "127.0.0.1") {
      return window.location.origin;
    }
  }

  return fallbackUrl;
};
