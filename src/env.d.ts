/// <reference types="vite/client" />

declare const __APP_VERSION__: string
/** Where the text-recognition files are served from (tooling/ocrAssets.ts). */
declare const __OCR_BASE__: string

interface ImportMetaEnv {
  readonly VITE_API_URL?: string
  /** Sentry DSN for error reports; reporting is off when unset. */
  readonly VITE_SENTRY_DSN?: string
  readonly VITE_SENTRY_ENVIRONMENT?: string
}
