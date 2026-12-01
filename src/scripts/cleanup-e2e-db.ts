import dotenv from "dotenv";
import mongoose from "mongoose";
import { fileURLToPath } from "node:url";
import path from "node:path";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(scriptDir, "..", "..");

const cleanupE2EDatabase = async () => {
  if (process.env.E2E_MODE !== "true") {
    throw new Error("Cleanup refused: E2E_MODE must be true.");
  }

  dotenv.config({ path: path.join(backendRoot, ".env") });
  const e2eConfig = dotenv.config({
    path: path.join(backendRoot, ".env.e2e"),
    override: true,
  });
  if (e2eConfig.error) throw e2eConfig.error;

  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) throw new Error("MONGO_URI is missing.");

  const databaseName = new URL(mongoUri).pathname.replace(/^\/+/, "");
  if (databaseName !== "freee_e2e") {
    throw new Error("Cleanup refused: URI does not target freee_e2e.");
  }

  try {
    await mongoose.connect(mongoUri);
    if (mongoose.connection.name !== "freee_e2e") {
      throw new Error("Cleanup refused: connected to an unexpected database.");
    }

    await mongoose.connection.dropDatabase();
    console.log("E2E database successfully cleared.");
  } finally {
    await mongoose.disconnect();
  }
};

cleanupE2EDatabase().catch((error) => {
  console.error("E2E database cleanup failed:", error);
  process.exitCode = 1;
});
