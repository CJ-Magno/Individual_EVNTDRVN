import dotenv from "dotenv";

dotenv.config();

const required = (name, fallback) => process.env[name] || fallback;

export const config = {
  port: Number(required("PORT", "3002")),
  database: {
    name: required("DB_NAME", "DALICheck"),
    user: required("DB_USER", "root"),
    password: process.env.DB_PASSWORD || "",
    host: required("DB_HOST", "127.0.0.1"),
    port: Number(required("DB_PORT", "3306")),
  },
  session: {
    secret: required("SESSION_SECRET", "change-this-local-session-secret"),
    cookieName: required("SESSION_COOKIE_NAME", "dalicheck.sid"),
  },
  integrationApiKey: process.env.INTEGRATION_API_KEY || "",
  integration: {
    resolveToCheckToken: process.env.DALICHECK_API_TOKEN || "",
    checkToResolveToken: process.env.DALI_RESOLVE_API_TOKEN || "",
    resolveUrl: required("DALIRESOLVE_BASE_URL", "http://127.0.0.1:3000"),
    timeoutMs: Number(required("DALIRESOLVE_TIMEOUT_MS", "5000")),
  },
  modules: {
    stockUrl: required("DALISTOCK_URL", "http://127.0.0.1:3000"),
    resolveUrl: required("DALIRESOLVE_URL", "http://127.0.0.1:3001"),
    auditUrl: required("DALIAUDIT_URL", "http://127.0.0.1:3003"),
    insightUrl: required("DALIINSIGHT_URL", "http://127.0.0.1:3004"),
  },
};

if (!Number.isInteger(config.port) || config.port < 1 || config.port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535.");
}

if (!Number.isInteger(config.database.port) || config.database.port < 1 || config.database.port > 65535) {
  throw new Error("DB_PORT must be an integer between 1 and 65535.");
}
