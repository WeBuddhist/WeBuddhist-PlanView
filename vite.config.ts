import path from "path"
import tailwindcss from "@tailwindcss/vite"
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

const APP_ENVS = ["dev", "test", "prod"] as const
type AppEnv = (typeof APP_ENVS)[number]

/**
 * Which deployment's library settings to use: APP_ENV=dev|test|prod. Unset,
 * it follows the Vite mode - `vite` (development) is dev, anything else is
 * prod. Same rule, and the same variable names, as webuddhist.com.
 */
function resolveAppEnv(raw: string | undefined, mode: string): AppEnv {
  const value = raw?.trim().toLowerCase()
  if (!value) return mode === "development" ? "dev" : "prod"
  if ((APP_ENVS as readonly string[]).includes(value)) return value as AppEnv
  throw new Error(
    `[vite] APP_ENV must be one of ${APP_ENVS.join(", ")}; got "${raw}".`,
  )
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Prefix "" loads every variable, including APP_ENV and the library API
  // keys. Nothing here reaches the bundle: only the proxy below reads them.
  const env = loadEnv(mode, process.cwd(), "")
  const ENV = resolveAppEnv(env.APP_ENV, mode).toUpperCase()

  // The per-environment value (VITE_DEV_*, VITE_TEST_*, VITE_PROD_*) wins;
  // the older single VITE_LIBRARY_BASE_URL / LIBRARY_API_KEY are the fallback.
  const pick = (...names: string[]): string | undefined =>
    names.map((name) => env[name]?.trim()).find(Boolean)

  const libraryApiKey = pick(`VITE_${ENV}_API_KEY`, "LIBRARY_API_KEY")

  /**
   * Proxy target, with a fallback for an unset or empty variable.
   *
   * Vite quietly substitutes `base.invalid` for an empty target, so every
   * proxied request fails with an opaque DNS error rather than anything that
   * points at the missing configuration. Fall back to the documented default
   * and say so instead.
   */
  const target = (name: string | string[], fallback: string): string => {
    const names = Array.isArray(name) ? name : [name]
    const value = pick(...names)
    if (value) return value
    console.warn(
      `[vite] ${names[0]} is not set; proxying to ${fallback}. ` +
        `Set it in .env to use a different service.`,
    )
    return fallback
  }

  // One proxy definition, shared by `vite dev` and `vite preview`, so a built
  // bundle behaves the same as the dev server. In production the host serving
  // this page must do the same (see README).
  const proxy = {
    "/api": {
      target: target("VITE_BACKEND_BASE_URL", "http://127.0.0.1:8000"),
      changeOrigin: true,
      secure: true,
    },
    // Keeps the library API behind our own origin, so its host never appears
    // in a browser request and the X-Application and X-API-Key headers are
    // added server-side rather than shipped in the bundle.
    "/library": {
      target: target(
        [`VITE_${ENV}_LIBRARY_BASE_URL`, "VITE_LIBRARY_BASE_URL"],
        "https://library.webuddhist.com",
      ),
      changeOrigin: true,
      secure: true,
      rewrite: (path: string) => path.replace(/^\/library/, ""),
      headers: {
        "X-Application": env.VITE_LIBRARY_APP_NAME?.trim() || "webuddhist",
        ...(libraryApiKey ? { "X-API-Key": libraryApiKey } : {}),
      },
    },
  }

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    server: {
      open: true,
      allowedHosts: true,
      proxy,
    },
    preview: {
      host: "0.0.0.0",
      port: 4173,
      proxy,
    },
  }
})
