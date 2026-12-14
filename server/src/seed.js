import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

async function loadSeedDependencies() {
  const [bcryptModule, database, environment, departmentModel, userModel] = await Promise.all([
    import("bcryptjs"),
    import("./config/db.js"),
    import("./config/env.js"),
    import("./models/Department.js"),
    import("./models/User.js")
  ]);

  return {
    bcrypt: bcryptModule.default,
    connectDatabase: database.connectDatabase,
    getEnv: environment.getEnv,
    Department: departmentModel.Department,
    User: userModel.User
  };
}

export async function runSeed({
  nodeEnv = process.env.NODE_ENV,
  loadDependencies = loadSeedDependencies
} = {}) {
  if (nodeEnv === "production") {
    throw new Error("Demo seeding is disabled in production.");
  }

  const { bcrypt, connectDatabase, getEnv, Department, User } = await loadDependencies();
  const env = getEnv();
  await connectDatabase(env.mongoUri);

  const emergency = await Department.findOneAndUpdate(
    { code: "EMR" },
    { name: "Emergency", code: "EMR", active: true },
    { upsert: true, returnDocument: "after" }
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
      { upsert: true }
    );
  }

  return { seededAccounts: seeded.length };
}

const isMain = process.argv[1]
  && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (isMain) {
  try {
    await runSeed();
    console.log("Synthetic demo accounts and Emergency department seeded.");
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
