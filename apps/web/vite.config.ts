import { sentryVitePlugin } from "@sentry/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import babel from "@rolldown/plugin-babel";
import path from "path";
import { visualizer } from "rollup-plugin-visualizer";
import type { PluginOption } from "vite";
import { defineConfig, normalizePath } from "vite";
import Icons from "unplugin-icons/vite";
import Inspect from "vite-plugin-inspect";
import checker from "vite-plugin-checker";
import { ViteImageOptimizer } from "vite-plugin-image-optimizer";
import { VitePWA } from "vite-plugin-pwa";
import { viteStaticCopy } from "vite-plugin-static-copy";

const repoRoot = path.resolve(import.meta.dirname, "../..");
const mediaPipeWasmDir = path.resolve(repoRoot, "node_modules/@mediapipe/tasks-vision/wasm");
const mediaPipeWasmFiles = [
  "vision_wasm_internal.js",
  "vision_wasm_internal.wasm",
  "vision_wasm_module_internal.js",
  "vision_wasm_module_internal.wasm",
  "vision_wasm_nosimd_internal.js",
  "vision_wasm_nosimd_internal.wasm",
] as const;

function replaceToken(html: string, token: string, value: string): string {
  return html.replace(new RegExp(token, "g"), () => value);
}

function htmlPlugin(appVersion: string, buildTime: string): any {
  return {
    name: "html-transform",
    apply: "build",
    transformIndexHtml(html: string) {
      return replaceToken(
        replaceToken(replaceToken(html, "%APP_VERSION%", appVersion), "%BUILD_TIME%", buildTime),
        "%CACHE_BUSTER%",
        buildTime,
      );
    },
  };
}

function parseBooleanEnv(value: string | undefined, defaultValue: boolean): boolean {
  if (value == null || value === "") return defaultValue;
  const normalized = value.trim().toLowerCase();
  if (["1", "true", "yes", "on"].includes(normalized)) return true;
  if (["0", "false", "no", "off"].includes(normalized)) return false;
  return defaultValue;
}

function pluginEnabled(name: string, defaultValue: boolean): boolean {
  const envName = `VITE_PLUGIN_${name.toUpperCase()}`;
  return parseBooleanEnv(process.env[envName], defaultValue);
}

function wrapBuildPlugin(plugin: PluginOption, label: string, debugBuild: boolean): PluginOption {
  if (!plugin || Array.isArray(plugin) || typeof plugin === "boolean") {
    return plugin;
  }

  const candidate = plugin as Record<string, unknown>;
  const wrapped = { ...candidate } as Record<string, unknown>;
  const pluginName = String(candidate.name ?? label);

  const wrapHook = (hookName: "buildStart" | "buildEnd" | "generateBundle" | "closeBundle") => {
    const original = wrapped[hookName];
    if (typeof original !== "function") return;

    wrapped[hookName] = async function wrappedHook(this: unknown, ...args: unknown[]) {
      if (debugBuild) {
        console.error(`[vite-debug] ${pluginName}.${hookName}:start`);
      }
      try {
        const result = await original.apply(this, args);
        if (debugBuild) {
          console.error(`[vite-debug] ${pluginName}.${hookName}:ok`);
        }
        return result;
      } catch (error) {
        console.error(`[vite-debug] ${pluginName}.${hookName}:error`, error);
        throw error;
      }
    };
  };

  wrapHook("buildStart");
  wrapHook("buildEnd");
  wrapHook("generateBundle");
  wrapHook("closeBundle");

  return wrapped as PluginOption;
}

function debugBuildPlugin(enabled: boolean): PluginOption {
  return {
    name: "debug-build-lifecycle",
    apply: "build",
    configResolved(config) {
      if (!enabled) return;
      console.error("[vite-debug] mode=", config.mode);
      console.error("[vite-debug] command=", config.command);
      console.error(
        "[vite-debug] plugins=",
        config.plugins.map((plugin) => plugin.name),
      );
    },
    buildStart() {
      if (!enabled) return;
      console.error("[vite-debug] build pipeline started");
    },
    buildEnd(error) {
      if (!enabled) return;
      if (error) {
        console.error("[vite-debug] build pipeline failed", error);
      } else {
        console.error("[vite-debug] build pipeline finished");
      }
    },
  };
}

// Plugin para mockar módulos mobile-only
function mockMobileModules() {
  const mobileModules = [
    "expo-notifications",
    "expo-device",
    "expo-constants",
    "expo-application",
    "react-native",
    "@react-native-async-storage/async-storage",
    "@react-native-community/netinfo",
    "react-native-toast-message",
  ];
  const exactModuleSet = new Set(mobileModules);

  return {
    name: "mock-mobile-modules",
    resolveId(id: string) {
      if (
        exactModuleSet.has(id) ||
        mobileModules.some((moduleName) => id.startsWith(`${moduleName}/`))
      ) {
        return { id: "/virtual-mobile-stub", external: false };
      }
    },
    load(id: string) {
      if (id === "/virtual-mobile-stub") {
        return 'export default {}; export const Platform = { OS: "web" }; export const AsyncStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };';
      }
    },
  };
}

/**
 * Aborta o build quando VITE_NEON_AUTH_URL ainda contem um valor de exemplo.
 *
 * O bundle de producao ja foi publicado uma vez com o placeholder literal
 * (`https://<endpoint>.neonauth.<regiao>...`). Nao quebrou por sorte: o codigo
 * cai no proxy same-origin `/__neon-auth`. Se essa ordem de fallback mudar, o
 * login cai em producao — entao falhamos cedo, no build.
 *
 * Omitir a variavel e valido e continua usando o proxy same-origin.
 */
const NEON_AUTH_PLACEHOLDERS = ["<", ">", "your-", "seu-", "example.com"];

function assertNoPlaceholderAuthUrl(): PluginOption {
  return {
    name: "assert-no-placeholder-auth-url",
    configResolved(config) {
      const value = (config.env?.VITE_NEON_AUTH_URL as string | undefined)?.trim();
      if (!value) return;

      const marker = NEON_AUTH_PLACEHOLDERS.find((candidate) =>
        value.toLowerCase().includes(candidate),
      );
      if (!marker) return;

      const message =
        `VITE_NEON_AUTH_URL contem um placeholder (${marker}): ${value}
` +
        "Configure a URL real do Neon Auth ou remova a variavel para usar o " +
        "proxy same-origin /__neon-auth.";

      if (config.command === "build") {
        throw new Error(`[neon-auth] ${message}`);
      }
      config.logger.warn(`[neon-auth] ${message}`);
    },
  };
}

export default defineConfig(({ mode }) => {
  const isProduction = mode === "production";
  const isAnalyze = process.env.ANALYZE === "true";
  const debugBuild = parseBooleanEnv(process.env.VITE_DEBUG_BUILD, false);
  const pwaEnabled = pluginEnabled("pwa", true);
  const staticCopyEnabled = pluginEnabled("static_copy", true);
  // O otimizador de imagens deste projeto pode travar em closeBundle depois que o
  // build já gerou todos os artefatos. Mantemos o plugin disponível, mas fora do
  // caminho crítico de deploy; quando necessário, ele roda de forma explícita.
  const imageOptimizerEnabled = pluginEnabled("image_optimizer", false);
  const sentryEnabled = Boolean(isProduction && process.env.SENTRY_AUTH_TOKEN);
  const buildTime = Date.now().toString();
  const VERSION_SUFFIX = "-v2.6.0-vite8.2.2";
  const appVersion =
    (process.env.GIT_COMMIT_SHA || process.env.VITE_APP_VERSION || buildTime) + VERSION_SUFFIX;

  const plugins: PluginOption[] = [
    assertNoPlaceholderAuthUrl(),
    debugBuildPlugin(debugBuild),
    tailwindcss(),
    react(),
    babel({
      presets: [reactCompilerPreset({ target: "19" })],
    }),
    mockMobileModules(),
    htmlPlugin(appVersion, buildTime),
  ];

  if (pwaEnabled) {
    plugins.push(
      wrapBuildPlugin(
        VitePWA({
          strategies: "injectManifest",
          srcDir: "src",
          filename: "service-worker.ts",
          registerType: "autoUpdate",
          injectRegister: null,
          manifest: {
            name: "FisioFlow - Plataforma de Fisioterapia Digital",
            short_name: "FisioFlow",
            description: "Sistema completo de gestão para fisioterapeutas",
            theme_color: "#0ea5e9",
            background_color: "#ffffff",
            display: "standalone",
            orientation: "portrait-primary",
            scope: "/",
            start_url: "/",
            icons: [
              {
                src: "/icons/badge-72x72.svg",
                sizes: "72x72",
                type: "image/svg+xml",
                purpose: "any",
              },
              {
                src: "/icons/icon-192x192.svg",
                sizes: "192x192",
                type: "image/svg+xml",
                purpose: "any",
              },
              {
                src: "/icons/icon-512x512.svg",
                sizes: "512x512",
                type: "image/svg+xml",
                purpose: "any",
              },
            ],
          },
          injectManifest: {
            rollupFormat: "iife",
            globPatterns: ["**/*.{html,ico,woff2}", "assets/index-*.{js,css}"],
            globIgnores: [
              "**/*.map",
              "**/sw.js",
              "**/service-worker.js",
              "**/vendor-image-editor-*.js",
              "**/vendor-pdf-*.js",
              "**/vendor-tiptap-*.js",
              "**/vendor-recharts-*.js",
            ],
            maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          },
          devOptions: {
            enabled: false,
            type: "module",
          },
        }),
        "vite-plugin-pwa",
        debugBuild,
      ),
    );
  }

  if (staticCopyEnabled) {
    plugins.push(
      wrapBuildPlugin(
        viteStaticCopy({
          targets: mediaPipeWasmFiles.map((fileName) => ({
            src: normalizePath(path.resolve(mediaPipeWasmDir, fileName)),
            dest: "mediapipe/wasm",
            rename: { stripBase: true },
          })),
        }),
        "vite-static-copy",
        debugBuild,
      ),
    );
  }

  plugins.push(
    Icons({
      compiler: "jsx",
      autoInstall: true,
    }),
  );

  if (imageOptimizerEnabled) {
    plugins.push(
      wrapBuildPlugin(
        ViteImageOptimizer({
          includePublic: true,
          logStats: true,
          png: { quality: 80 },
          jpeg: { quality: 75 },
          jpg: { quality: 75 },
          webp: { lossless: false, quality: 80 },
          avif: { lossless: false, quality: 70 },
          svg: {
            multipass: true,
            plugins: [{ name: "preset-default" }, "sortAttrs"],
          },
        }),
        "vite-image-optimizer",
        debugBuild,
      ),
    );
  }

  if (!isProduction) {
    plugins.push(Inspect());
    plugins.push(
      checker({
        typescript: {
          tsconfigPath: "./tsconfig.json",
        },
        overlay: false,
      }),
    );
  }

  if (isAnalyze) {
    plugins.push(
      visualizer({
        filename: "stats.html",
        template: "treemap",
        gzipSize: true,
        brotliSize: true,
        emitFile: true,
      }),
    );
  }

  if (sentryEnabled) {
    plugins.push(
      wrapBuildPlugin(
        sentryVitePlugin({
          org: "fisioflow",
          project: "fisioflow-web",
          authToken: process.env.SENTRY_AUTH_TOKEN,
        }),
        "sentry-vite-plugin",
        debugBuild,
      ),
    );
  }

  return {
    define: {
      __APP_VERSION__: JSON.stringify(appVersion),
      __BUILD_TIME__: JSON.stringify(buildTime),
      __CACHE_BUSTER__: JSON.stringify(buildTime),
    },
    devtools: !isProduction,
    plugins: plugins.filter(Boolean),
    worker: {
      format: "es",
    },
    resolve: {
      tsconfigPaths: true,
      dedupe: [
        "react",
        "react-dom",
        "framer-motion",
        "scheduler",
        "temporal-polyfill",
        "date-fns",
        "@tanstack/react-query",
      ],
      alias: {
        "@": path.resolve(repoRoot, "src"),
        "@fisioflow/ui": path.resolve(repoRoot, "packages/ui/src"),
        "@fisioflow/core": path.resolve(repoRoot, "packages/core/src"),
        "@fisioflow/skills": path.resolve(repoRoot, "src/lib/skills"),
        "@fisioflow/evolution-editor-schema": path.resolve(
          repoRoot,
          "packages/evolution-editor-schema/src",
        ),
        "@capacitor/camera": path.resolve(repoRoot, "src/lib/stubs/capacitor.ts"),
        "@capacitor/core": path.resolve(repoRoot, "src/lib/stubs/capacitor.ts"),
        "@capacitor/device": path.resolve(repoRoot, "src/lib/stubs/capacitor.ts"),
        "@capacitor/geolocation": path.resolve(repoRoot, "src/lib/stubs/capacitor.ts"),
        "@capacitor/haptics": path.resolve(repoRoot, "src/lib/stubs/capacitor.ts"),
        "@capacitor/keyboard": path.resolve(repoRoot, "src/lib/stubs/capacitor.ts"),
        "@capacitor/local-notifications": path.resolve(repoRoot, "src/lib/stubs/capacitor.ts"),
        "@capacitor/push-notifications": path.resolve(repoRoot, "src/lib/stubs/capacitor.ts"),
        "@capacitor/share": path.resolve(repoRoot, "src/lib/stubs/capacitor.ts"),
        "@capacitor/splash-screen": path.resolve(repoRoot, "src/lib/stubs/capacitor.ts"),
        "@capacitor/status-bar": path.resolve(repoRoot, "src/lib/stubs/capacitor.ts"),
        lodash: "lodash-es",
        exceljs: path.resolve(repoRoot, "node_modules/exceljs/lib/exceljs.browser.js"),
        "react-grid-layout/dist/legacy": path.resolve(
          repoRoot,
          "node_modules/react-grid-layout/dist/legacy.mjs",
        ),
        globalthis: "globalthis",
        fs: path.resolve(import.meta.dirname, "src/lib/node-stub.ts"),
        path: path.resolve(import.meta.dirname, "src/lib/node-stub.ts"),
        crypto: path.resolve(import.meta.dirname, "src/lib/node-stub.ts"),
        stream: path.resolve(import.meta.dirname, "src/lib/node-stub.ts"),
        util: path.resolve(import.meta.dirname, "src/lib/node-stub.ts"),
        "@mediapipe/pose": path.resolve(import.meta.dirname, "src/lib/mediapipe-pose-stub.ts"),
        "@mediapipe/drawing_utils": path.resolve(
          import.meta.dirname,
          "src/lib/mediapipe-drawing-utils-stub.ts",
        ),
      },
    },
    build: {
      outDir: path.resolve(import.meta.dirname, "dist"),
      emptyOutDir: true,
      target: "es2022",
      cssTarget: "es2022",
      sourcemap: !isProduction,
      chunkImportMap: false,
      modulePreload: {
        polyfill: false,
      },
      // vendor-image-editor é lazy (~978 KB gzip 277 KB) — só carrega ao abrir editor de imagem.
      // Aumentado para 1000 KB para suprimir warning de chunks lazy legítimos.
      chunkSizeWarningLimit: 1000,
      rolldownOptions: {
        external: [],
        // Marca console.log/console.debug como funções puras: como o valor de
        // retorno de uma chamada de console nunca é usado, o tree-shaking do
        // Rolldown/Oxc remove a chamada inteira no build de produção.
        // console.error/console.warn ficam de fora — úteis para triagem em prod.
        // (compress.dropConsole do Oxc é tudo-ou-nada; não permite manter apenas error/warn.)
        ...(isProduction && {
          treeshake: {
            manualPureFunctions: ["console.log", "console.debug"],
          },
        }),
        // @scaleflex/ui (bundled into vendor-image-editor) references `React`
        // as a bare global (React.createElement, React.useRef…). When Rolldown
        // splits it into a separate chunk, the identifier resolves to undefined
        // at runtime. `transform.inject` replaces bare `React` identifiers with
        // an actual import from the "react" module — equivalent to
        // @rollup/plugin-inject but native in Rolldown.
        transform: {
          inject: {
            React: ["react", "default"],
          },
        },
        output: {
          // Code splitting via Rolldown groups substitui o antigo manualChunks.
          // Mantemos esta abordagem porque o bundle desta app depende de cortes
          // finos por feature e por vendor para preservar lazy loading real.
          // Priority: maior = avaliado primeiro (chunk mais específico vence).
          codeSplitting: {
            groups: [
              // ── Utilitários compartilhados de baixo nível ──
              // DEVEM ficar num chunk próprio e pequeno. Sem isto, o Rolldown
              // os "estaciona" dentro de um vendor pesado (jspdf/tiptap/
              // react-pdf) e QUALQUER código eager que use o util (ex.: radix
              // usa tslib/use-sync-external-store; o entry usa @babel/runtime)
              // acaba importando estaticamente o vendor pesado inteiro,
              // arrastando ~1.2MB de jspdf+tiptap+react-pdf para o load inicial
              // da /agenda (cross-link de chunks). Prioridade máxima (>100) para
              // extrair estes módulos antes dos grupos de vendor pesado abaixo.
              // Confirmado via stats.html (ANALYZE=true).
              {
                name: "vendor-runtime-helpers",
                test: /[\\/]node_modules[\\/](@babel[\\/]runtime|@swc[\\/]helpers|tslib|use-sync-external-store|fast-equals|fast-deep-equal|base64-js|clsx|prop-types)[\\/]/,
                priority: 101,
              },
              // O helper de modulepreload do Vite (__vitePreload) é usado por
              // TODO chunk com import() dinâmico. Se o Rolldown o estaciona
              // dentro de um vendor pesado (estava em vendor-jspdf), todos esses
              // chunks — incluindo o entry — importam o vendor pesado só p/ ele,
              // arrastando jspdf+react-pdf (~750KB) para o load inicial. Isolar
              // num chunk minúsculo próprio. (Confirmado via stats.html.)
              {
                name: "vite-preload-helper",
                test: /preload-helper/,
                priority: 102,
              },
              // react-pdf renderer — geração de PDFs por exportação
              {
                name: "vendor-react-pdf-font",
                test: /node_modules\/(fontkit|linebreak|is-url|emoji-regex-xs)/,
                priority: 29,
              },
              {
                name: "vendor-react-pdf-textkit",
                test: /node_modules\/(@react-pdf\/textkit|yoga-layout|queue)/,
                priority: 28.6,
              },
              {
                name: "vendor-react-pdf-images",
                test: /node_modules\/(@react-pdf\/image|@react-pdf\/png-js|jay-peg|crypto-js|browserify-zlib|vite-compatible-readable-stream)/,
                priority: 28.4,
              },
              {
                name: "vendor-react-pdf-pdfkit",
                test: /node_modules\/@react-pdf\/pdfkit/,
                priority: 28,
              },
              {
                name: "vendor-react-pdf-layout",
                test: /node_modules\/@react-pdf\/(layout|render|font|fns|primitives|types)/,
                priority: 27.5,
              },
              {
                name: "vendor-react-pdf-renderer",
                test: /node_modules\/@react-pdf/,
                priority: 27,
              },
              // pdfjs-dist + react-pdf viewer — visualização PDF
              {
                name: "vendor-pdfjs-viewer",
                test: /node_modules\/(react-pdf|pdfjs-dist)/,
                priority: 26,
              },
              // fallback legado para dependências restantes ligadas a PDF
              {
                name: "vendor-react-pdf",
                test: /node_modules\/(@react-pdf|react-pdf|pdfjs-dist)/,
                priority: 25,
              },
              // @tiptap + prosemirror + tippy.js — editor rico
              {
                name: "vendor-prosemirror",
                test: /node_modules\/prosemirror/,
                priority: 22.4,
              },
              {
                name: "vendor-tippy",
                test: /node_modules\/tippy/,
                priority: 22.3,
              },
              {
                name: "vendor-tiptap",
                test: /node_modules\/@tiptap/,
                priority: 22,
              },
              // @tensorflow + pose-detection — IA/biomecânica, ~693 KB
              {
                name: "vendor-tfjs-core",
                test: /node_modules\/@tensorflow\/tfjs-core/,
                priority: 23,
              },
              {
                name: "vendor-tfjs-webgl",
                test: /node_modules\/@tensorflow\/tfjs-backend-webgl/,
                priority: 22.8,
              },
              {
                name: "vendor-tfjs-backend-cpu",
                test: /node_modules\/@tensorflow\/tfjs-backend-cpu/,
                priority: 22.75,
              },
              {
                name: "vendor-tfjs-layers",
                test: /node_modules\/@tensorflow\/tfjs-layers/,
                priority: 22.7,
              },
              {
                name: "vendor-tfjs-data",
                test: /node_modules\/@tensorflow\/tfjs-data/,
                priority: 22.65,
              },
              {
                name: "vendor-tfjs-converter-core",
                test: /node_modules\/@tensorflow\/tfjs-converter/,
                priority: 22.62,
              },
              {
                name: "vendor-tfjs-converter",
                test: /node_modules\/@tensorflow\/(tfjs-converter|tfjs-layers|tfjs-data|tfjs-backend-cpu|tfjs)/,
                priority: 22.6,
              },
              {
                name: "vendor-pose-detection",
                test: /node_modules\/(@tensorflow-models\/pose-detection|pose-detection)/,
                priority: 22.4,
              },
              {
                name: "vendor-tensorflow",
                test: /node_modules\/(@tensorflow|pose-detection)/,
                priority: 20,
              },
              // exceljs — exportação planilhas, ~930 KB
              {
                name: "vendor-exceljs-zip",
                test: /node_modules\/(jszip|archiver|unzipper)/,
                priority: 19,
              },
              {
                name: "vendor-exceljs-streams",
                test: /node_modules\/(readable-stream|fast-csv|saxes|tmp|uuid|dayjs)/,
                priority: 18.5,
              },
              {
                name: "vendor-exceljs",
                test: /node_modules\/exceljs/,
                priority: 18,
              },
              // jspdf — geração PDF, ~400 KB
              {
                name: "vendor-jspdf-autotable",
                test: /node_modules\/jspdf-autotable/,
                priority: 17.2,
              },
              {
                name: "vendor-jspdf",
                test: /node_modules\/jspdf/,
                priority: 17,
              },
              {
                name: "vendor-qrcode",
                test: /node_modules\/qrcode/,
                priority: 16.8,
              },
              // @sentry/react — error tracking, ~441 KB
              {
                name: "vendor-sentry-replay",
                test: /node_modules\/@sentry\/(replay-internal|replay-canvas|browser)/,
                priority: 16.4,
              },
              {
                name: "vendor-sentry-core",
                test: /node_modules\/@sentry\/(core|utils|react)/,
                priority: 16.2,
              },
              {
                name: "vendor-sentry",
                test: /node_modules\/@sentry/,
                priority: 16,
              },
              // @neondatabase/neon-js — SDK de auth (inclui jose + @noble). Isolado para
              // não inflar o vendor-react chunk nem bloquear LCP com código de auth.
              {
                name: "vendor-neon-auth",
                test: /node_modules\/(@neondatabase|@noble\/hashes|@noble\/curves|@panva\/hkdf|uuid|@auth)/,
                priority: 15.7,
              },
              // react-filerobot-image-editor — lazy loaded, só entra quando usuário edita imagem
              {
                name: "vendor-image-editor",
                test: /node_modules\/(react-filerobot-image-editor|@scaleflex)/,
                priority: 15.5,
              },
              // zod — schemas de validação (~133 KB); isolado do entry para
              // carregamento paralelo + cache estável entre deploys do app.
              {
                name: "vendor-zod",
                test: /node_modules\/zod/,
                priority: 16,
              },
              // @radix-ui — primitives usadas em boa parte do app, mas separadas do core React
              {
                name: "vendor-radix",
                test: /node_modules\/@radix-ui/,
                priority: 15,
              },
              // framer-motion — animações carregadas sob demanda em várias telas
              {
                name: "vendor-motion",
                test: /node_modules\/(framer-motion|motion-utils|@motionone)/,
                priority: 14,
              },
              // recharts — gráficos dashboard
              {
                name: "vendor-charts",
                test: /node_modules\/recharts/,
                priority: 13,
              },
              // react-router — navegação e data routers
              {
                name: "vendor-router",
                test: /node_modules\/(react-router|react-router-dom|@remix-run\/router)/,
                priority: 12.6,
              },
              // react-query + persistência
              {
                name: "vendor-query",
                test: /node_modules\/@tanstack\/(react-query|query-core|react-query-persist-client|query-async-storage-persister)/,
                priority: 12.5,
              },
              // react-hook-form + resolvers
              {
                name: "vendor-forms",
                test: /node_modules\/(react-hook-form|@hookform\/resolvers)/,
                priority: 12.4,
              },
              // estado local leve
              {
                name: "vendor-state",
                test: /node_modules\/zustand/,
                priority: 12.2,
              },
              // command palette, calendários e toasts
              {
                name: "vendor-ui-helpers",
                test: /node_modules\/(cmdk|sonner|react-day-picker)/,
                priority: 12.1,
              },
              // react + react-dom — runtime base do app (prioridade máxima absoluta)
              {
                name: "vendor-react",
                test: /[\\/]node_modules[\\/](react|react-dom|react-reconciler|scheduler|temporal-polyfill|date-fns)[\\/]/,
                priority: 100,
              },
            ],
          },
        },
      },
    },
    optimizeDeps: {
      include: [
        "react",
        "react-dom",
        "framer-motion",
        "react-router-dom",
        "@tanstack/react-query",
        "date-fns",
        "temporal-polyfill",
      ],
      // Módulos IIFE/UMD: não pré-bundlar (side-effect imports no código-fonte)
      exclude: ["@mediapipe/drawing_utils", "@mediapipe/pose"],
    },
    envDir: "../../",
    server: {
      port: 5173,
      strictPort: false,
      cors: true,
      proxy: {
        "/api": {
          target: process.env.VITE_WORKERS_API_URL || "https://api-pro.moocafisio.com.br",
          changeOrigin: true,
          secure: true,
        },
      },
      forwardConsole: process.env.VITE_FORWARD_CONSOLE === "true",
      warmup: {
        clientFiles: [
          "./src/main.tsx",
          "./src/App.tsx",
          "./src/App.lazy.tsx",
          "./src/routes/index.tsx",
        ],
      },
      fs: {
        allow: [repoRoot],
      },
      watch: {
        usePolling: false,
        ignored: ["**/node_modules/**", "**/dist/**", "**/.git/**", "**/*.log"],
      },
    },
    preview: {
      port: 4173,
      strictPort: false,
      cors: true,
      proxy: {
        "/api": {
          target: process.env.VITE_WORKERS_API_URL || "https://api-pro.moocafisio.com.br",
          changeOrigin: true,
          secure: true,
        },
      },
    },
  };
});
