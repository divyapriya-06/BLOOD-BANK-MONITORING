import bcrypt from "bcryptjs";
import { connectDatabase } from "./config/db.js";
import { getEnv } from "./config/env.js";
import { Department } from "./models/Department.js";
import { User } from "./models/User.js";

const env = getEnv();
await connectDatabase(env.mongoUri);

const emergency = await Department.findOneAndUpdate(
  { code: "EMR" },
  { name: "Emergency", code: "EMR", active: true },
  { upsert: true, new: true }
);

const seeded = [
  { name: "Synthetic Administrator", identifier: "admin-demo", role: "ADMIN", password: "DemoAdmin123!" },
  { name: "Synthetic Blood Bank Staff", identifier: "bloodbank-demo", role: "BLOOD_BANK_STAFF", password: "DemoBlood123!" },
  { name: "Synthetic Department Staff", identifier: "department-demo", role: "DEPARTMENT_STAFF", department: emergency.id, password: "DemoDept123!" }
];

for (const account of seeded) {
  const passwordHash = await bcrypt.hash(account.password, 12);
  await User.findOneAndUpdate(
    { identifier: account.identifier },
    { name: account.name, identifier: account.identifier, role: account.role, department: account.department || null, passwordHash, active: true },
    { upsert: true, new: true }
  );
}

console.log("Synthetic demo accounts and Emergency department seeded.");
process.exit(0);
