import { createApp } from "./app.js";
import { connectDatabase } from "./config/db.js";
import { getEnv } from "./config/env.js";

const env = getEnv();
await connectDatabase(env.mongoUri);
createApp().listen(env.port, () => console.log(`Blood bank API listening on port ${env.port}`));
