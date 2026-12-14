import { z } from "zod";

function hasSufficientSecretEntropy(value) {
  const counts = new Map();
  const digits = [...value.toLowerCase()].map((character) => Number.parseInt(character, 16));
  for (const character of value.toLowerCase()) {
    counts.set(character, (counts.get(character) || 0) + 1);
  }

  let runLength = 1;
  let direction = 0;
  for (let index = 1; index < digits.length; index += 1) {
    const difference = digits[index] - digits[index - 1];
    const nextDirection = Math.abs(difference) === 1 ? Math.sign(difference) : 0;
    if (nextDirection !== 0 && nextDirection === direction) {
      runLength += 1;
    } else {
      runLength = nextDirection === 0 ? 1 : 2;
      direction = nextDirection;
    }
    if (runLength >= 8) return false;
  }

  const fourCharacterWindows = new Set();
  for (let index = 0; index <= value.length - 4; index += 1) {
    fourCharacterWindows.add(value.slice(index, index + 4).toLowerCase());
  }

  const entropy = [...counts.values()].reduce((total, count) => {
    const probability = count / value.length;
    return total - probability * Math.log2(probability);
  }, 0);

  return counts.size >= 12
    && entropy >= 3.5
    && Math.max(...counts.values()) <= 10
    && fourCharacterWindows.size >= 48;
}

const jwtSecretSchema = z.string()
  .regex(/^[a-f\d]{64}$/i, "must be a 32-byte cryptographic key encoded as 64 hexadecimal characters")
  .refine(
    (value) => !/^(.{1,32})\1+$/i.test(value),
    "must not use a predictable repeated pattern"
  )
  .refine(
    hasSufficientSecretEntropy,
    "must contain sufficiently varied hexadecimal characters"
  );

const environmentSchema = z.object({
  MONGODB_URI: z.string().trim().min(1).refine(
    (value) => /^mongodb(?:\+srv)?:\/\//.test(value),
    "must be a MongoDB connection string"
  ),
  JWT_SECRET: jwtSecretSchema,
  JWT_EXPIRES_IN: z.string().trim().min(1).default("15m"),
  INVENTORY_LOW_STOCK_THRESHOLD: z.coerce.number().int().min(1).max(10000).default(5),
  INVENTORY_EXPIRY_WARNING_DAYS: z.coerce.number().int().min(1).max(365).default(30),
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
    inventoryLowStockThreshold: env.INVENTORY_LOW_STOCK_THRESHOLD,
    inventoryExpiryWarningDays: env.INVENTORY_EXPIRY_WARNING_DAYS,
    port: env.PORT,
    corsOrigin: env.CORS_ORIGIN
  };
}
