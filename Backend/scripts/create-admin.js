#!/usr/bin/env node
/**
 * create-admin.js — one-time interactive bootstrap for the FIRST admin
 * account on a fresh CampusCore360 database (e.g. a new MongoDB Atlas
 * cluster). There is intentionally NO public admin-registration endpoint;
 * this CLI is the only way to create the initial admin.
 *
 * USAGE:
 *   cd Backend
 *   node scripts/create-admin.js
 *
 * Behaviour:
 *   - Connects via MONGO_URI from Backend/.env (same as server.js).
 *   - Prompts interactively for name, email and password. The password is
 *     entered with echo disabled and is NEVER printed, logged, or stored
 *     in plaintext — only a bcrypt hash (cost 10, same as authController)
 *     is persisted.
 *   - Refuses to run if ANY admin account already exists (checked before
 *     prompting for secrets, and re-checked immediately before the write).
 *   - Creates a standard User document with role "admin",
 *     mustChangePassword=true, so the existing first-login password-change
 *     flow (PUT /api/auth/change-password allowlist in middleware/auth.js)
 *     forces a new password on first sign-in. Admins have no linked
 *     academic record — linkedRecord.kind stays null (the enum only
 *     allows student|faculty|null).
 *   - Safe to re-run: exits cleanly if an admin already exists.
 */

require("dotenv").config();
const readline = require("readline");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../models/User");

// Same strength rules as the frontend reset form / PASSWORD_RULES in
// authController.js.
const PASSWORD_RULES = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

// Line buffer: 'line' events are collected from the moment the interface
// is created, so piped/redirected stdin (where all input may arrive before
// the first prompt) is not lost. Interactive TTY use is unaffected.
const pendingLines = [];
let lineWaiter = null;
rl.on("line", (line) => {
  if (lineWaiter) {
    const resolve = lineWaiter;
    lineWaiter = null;
    resolve(line);
  } else {
    pendingLines.push(line);
  }
});
const nextLine = () =>
  new Promise((resolve) => {
    if (pendingLines.length > 0) return resolve(pendingLines.shift());
    lineWaiter = resolve;
  });

// Muted-echo support: while `inputMuted` is true, typed characters are not
// echoed. readline writes user input through _writeToOutput.
let inputMuted = false;
rl._writeToOutput = function (stringToWrite) {
  rl.output.write(inputMuted ? "" : stringToWrite);
};

const ask = async (query) => {
  process.stdout.write(query);
  return nextLine();
};

// Secret prompt: print the query ourselves, mute echo while typing.
const askSecret = async (query) => {
  process.stdout.write(query);
  inputMuted = true;
  const answer = await nextLine();
  inputMuted = false;
  process.stdout.write("\n");
  return answer;
};

const fail = (msg) => {
  console.error(`\n[create-admin] ${msg}`);
  process.exitCode = 1;
};

const main = async () => {
  if (!process.env.MONGO_URI) {
    fail("MONGO_URI is not set. Configure Backend/.env first.");
    return;
  }

  console.log("[create-admin] Connecting to MongoDB...");
  await mongoose.connect(process.env.MONGO_URI);
  console.log("[create-admin] Connected.");

  // ---- Duplicate-admin guard (checked BEFORE collecting secrets) ----
  const existingAdmin = await User.findOne({ role: "admin" }).select("_id email");
  if (existingAdmin) {
    console.log(
      `\n[create-admin] An admin account already exists (${existingAdmin.email}).\n` +
        "Refusing to create a duplicate. Sign in as that admin or use the\n" +
        "admin user-management flow to add more admins."
    );
    await mongoose.disconnect();
    return;
  }

  // ---- Interactive collection (password echo is muted) ----
  const name = (await ask("Admin full name: ")).trim();
  const email = (await ask("Admin email: ")).trim().toLowerCase();
  const password = await askSecret("Admin password (input hidden): ");
  const confirm = await askSecret("Confirm password (input hidden): ");

  // ---- Validation ----
  if (!name) return fail("Name is required.");
  if (!EMAIL_RE.test(email)) return fail("A valid email address is required.");
  if (!PASSWORD_RULES.test(password)) {
    return fail(
      "Password must be at least 8 characters and include uppercase, " +
        "lowercase, a number and a special character."
    );
  }
  if (password !== confirm) return fail("Passwords do not match.");

  const existingUser = await User.findOne({ email }).select("_id role");
  if (existingUser) {
    return fail(
      `An account with this email already exists (role: ${existingUser.role}). ` +
        "Choose a different email."
    );
  }

  // ---- Re-check admin uniqueness immediately before write ----
  const adminNow = await User.findOne({ role: "admin" }).select("_id");
  if (adminNow) {
    return fail("An admin account was created concurrently. Aborting.");
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  await User.create({
    name,
    email,
    password: hashedPassword,
    role: "admin",
    isActive: true,
    mustChangePassword: true,
    tokenVersion: 0,
    linkedRecord: { kind: null, id: null },
  });

  console.log(
    `\n[create-admin] Admin account created for ${email}.\n` +
      "You will be required to set a new password on first login."
  );

  await mongoose.disconnect();
};

main()
  .catch((err) => {
    console.error("[create-admin] Failed:", err.message);
    process.exitCode = 1;
  })
  .finally(() => rl.close());
