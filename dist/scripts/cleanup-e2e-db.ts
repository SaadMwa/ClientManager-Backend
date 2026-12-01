
import dotenv from "dotenv";
import mongoose from "mongoose";
import path from "path";

async function cleanupE2EDatabase() {
  const backendRoot = path.resolve(__dirname, "..");

  // Load normal configuration first.
  dotenv.config({
    path: path.join(backendRoot, ".env"),
  });

  // Never allow cleanup without explicit E2E mode.
  if (process.env.E2E_MODE !== "true") {
    throw new Error(
      "Cleanup refused: E2E_MODE must be true."
    );
  }

  // Override the normal database URI with the E2E URI.
  const e2eConfig = dotenv.config({
    path: path.join(backendRoot, ".env.e2e"),
    override: true,
  });

  if (e2eConfig.error) {
    throw e2eConfig.error;
  }

  const mongoUri = process.env.MONGO_URI;

  if (!mongoUri) {
    throw new Error("MONGO_URI is missing.");
  }

  // First safety check: inspect the database in the URI.
  const databaseName = new URL(mongoUri).pathname.replace(/^\/+/, "");

  if (databaseName !== "freee_e2e") {
    throw new Error(
      "Cleanup refused: URI does not target freee_e2e."
    );
  }

  try {
    await mongoose.connect(mongoUri);

    // Second safety check: verify the actual connection.
    if (mongoose.connection.name !== "freee_e2e") {
      throw new Error(
        "Cleanup refused: connected to an unexpected database."
      );
    }

    await mongoose.connection.dropDatabase();

    console.log("E2E database successfully cleared.");
  } finally {
    await mongoose.disconnect();
  }
}

cleanupE2EDatabase().catch((error) => {
  console.error("E2E database cleanup failed:", error);
  process.exitCode = 1;
});
