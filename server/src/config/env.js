export function getEnv() {
  return {
    mongoUri: process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/hospital-blood-bank",
    jwtSecret: process.env.JWT_SECRET || "development-only-secret-change-before-deployment",
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || "15m",
    port: Number(process.env.PORT || 5000),
    corsOrigin: process.env.CORS_ORIGIN || "http://localhost:5173"
  };
}
