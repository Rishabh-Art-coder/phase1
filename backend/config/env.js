// Saari env variables ek jagah validate hoti hain (Zod). Galat config = server start hi nahi hoga.
import "dotenv/config";
import { z } from "zod";

const schema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().default(5000),
  MONGODB_URI: z.string().optional(),
  JWT_SECRET: z.string().min(16).default("dev-only-secret-change-me-please"),
  JWT_EXPIRES_IN: z.string().default("7d"),
  CLIENT_URL: z.string().default("http://localhost:5173"),
  ML_SERVICE_URL: z.string().default("http://localhost:8000"),
  ML_SERVICE_TOKEN: z
    .string()
    .min(24)
    .default("dev-ml-service-token-change-this"),
  AI_PROVIDER: z.enum(["gemini", "openai"]).default("gemini"),
  GEMINI_MODEL: z.string().default("gemini-3.5-flash-lite"),
  GEMINI_API_KEY: z.string().optional(),
  OPENAI_MODEL: z.string().default("gpt-4o-mini"),
  OPENAI_API_KEY: z.string().optional(),
  OWNER_NAME: z.string().default("GlucoCare Admin"),
  OWNER_EMAIL: z.string().email().optional(),
  OWNER_PASSWORD: z.string().min(8).optional(),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error(
    "Invalid environment variables:",
    parsed.error.flatten().fieldErrors,
  );
  process.exit(1);
}
if (
  parsed.data.NODE_ENV === "production" &&
  parsed.data.JWT_SECRET.startsWith("dev-only")
) {
  console.error("JWT_SECRET must be set in production");
  process.exit(1);
}
if (
  parsed.data.NODE_ENV === "production" &&
  parsed.data.MONGODB_URI === undefined
) {
  console.error("MONGODB_URI must be set in production");
  process.exit(1);
}
if (
  parsed.data.NODE_ENV === "production" &&
  (parsed.data.ML_SERVICE_TOKEN.startsWith("dev-") ||
    parsed.data.ML_SERVICE_TOKEN.length < 32)
) {
  console.error(
    "ML_SERVICE_TOKEN must be at least 32 characters and non-development in production",
  );
  process.exit(1);
}
if (parsed.data.NODE_ENV === "production") {
  const providerKey =
    parsed.data.AI_PROVIDER === "gemini"
      ? parsed.data.GEMINI_API_KEY
      : parsed.data.OPENAI_API_KEY;
  if (!providerKey) {
    console.error(
      `${parsed.data.AI_PROVIDER.toUpperCase()} API key must be configured in production`,
    );
    process.exit(1);
  }
}
export const env = parsed.data;
