import dotenv from "dotenv";
import mongoose from "mongoose";
import path from "node:path";
import readline from "node:readline/promises";
import { fileURLToPath } from "node:url";
import User from "../models/user.js";
import Client from "../models/clientModel.js";
import Project from "../models/projectModel.js";
import Note from "../models/noteModel.js";
import TimeLog from "../models/timeLog.js";

// Deletes ALL users, clients, projects, notes and time logs in the database that
// MONGO_URI points to. Nothing else is touched (the database itself stays).
// Run: npm run db:wipe-demo
const CONFIRMATION_WORD = "DELETE";

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

const collections = [
  { label: "users", count: () => User.countDocuments(), wipe: () => User.deleteMany({}) },
  { label: "clients", count: () => Client.countDocuments(), wipe: () => Client.deleteMany({}) },
  { label: "projects", count: () => Project.countDocuments(), wipe: () => Project.deleteMany({}) },
  { label: "notes", count: () => Note.countDocuments(), wipe: () => Note.deleteMany({}) },
  { label: "time logs", count: () => TimeLog.countDocuments(), wipe: () => TimeLog.deleteMany({}) },
];

const run = async () => {
  dotenv.config({ path: path.join(backendRoot, ".env") });
  const uri = process.env.MONGO_URI;
  if (!uri) throw new Error("MONGO_URI is missing in .env.");

  await mongoose.connect(uri);
  try {
    // Show exactly which database this is, so the wrong one is easy to spot.
    console.log(`\nDatabase: ${mongoose.connection.name}  (host: ${mongoose.connection.host})\n`);

    let total = 0;
    for (const { label, count: countDocuments } of collections) {
      const count = await countDocuments();
      total += count;
      console.log(`  ${label}: ${count}`);
    }

    if (total === 0) {
      console.log("\nNothing to delete. The database is already empty.");
      return;
    }

    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const answer = await rl.question(
      `\nThis permanently deletes all of the above. It cannot be undone.\nType ${CONFIRMATION_WORD} to continue: `
    );
    rl.close();

    if (answer.trim() !== CONFIRMATION_WORD) {
      console.log("Cancelled. Nothing was deleted.");
      return;
    }

    for (const { label, wipe } of collections) {
      const result = await wipe();
      console.log(`Deleted ${result.deletedCount} ${label}.`);
    }
    console.log("\nDone. Sign up again to create your own account.");
  } finally {
    await mongoose.disconnect();
  }
};

run().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
