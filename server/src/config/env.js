import { z } from "zod";

const environmentSchema = z.object({
  MONGODB_URI: z.string().trim().min(1).refine(
    (value) => /^mongodb(?:\+srv)?:\/\//.test(value),
    "must be a MongoDB connection string"
  ),
  JWT_SECRET: z.string().min(32).refine(
    (value) => !/(replace|change[-_ ]?me|development[-_ ]?only|example|placeholder)/i.test(value),
    "must not be a placeholder secret"
  ),
  JWT_EXPIRES_IN: z.string().trim().min(1).default("15m"),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  CORS_ORIGIN: z.string().url().default("http://localhost:5173")
});

export function getEnv(source = process.env) {
  const parsed = environmentSchema.safeParse(source);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map(({ path, message }) => `${path.join(".")}: ${message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  const env = parsed.data;
  return {
    mongoUri: env.MONGODB_URI,
    jwtSecret: env.JWT_SECRET,
    jwtExpiresIn: env.JWT_EXPIRES_IN,
    port: env.PORT,
    corsOrigin: env.CORS_ORIGIN
  };
}
