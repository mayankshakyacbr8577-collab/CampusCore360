// Explicit, audited index migration for Student/Faculty userId one-to-one
// enforcement. Replaces the legacy non-unique `userId_1` index with the
// partial unique `userId_unique_link` index declared in the Mongoose schemas.
//
// USAGE:
//   node scripts/migrate-userid-indexes.js          # audit only (read-only)
//   node scripts/migrate-userid-indexes.js --apply  # perform index changes
//
// SAFETY:
//   - Audit phase always runs first and is read-only.
//   - Duplicates are re-checked immediately before any index change; the
//     script aborts if any collection has >1 doc sharing a userId value.
//   - Only the `userId_1` index is dropped; every other index is preserved.
//   - If `userId_unique_link` already exists, its FULL specification is
//     verified (unique:true + exact partialFilterExpression). A name match
//     with wrong options is a hard error, not a silent skip.
//   - Per-collection status is reported independently; partial failure
//     prints collection-specific recovery instructions.
//   - No documents are read for modification or written — indexes only.
//   - syncIndexes() is NEVER used.
//
// RECOVERY (per collection, if the new index must be reverted):
//   db.<collection>.dropIndex("userId_unique_link")
//   db.<collection>.createIndex({ userId: 1 }, { name: "userId_1" })
//   (non-unique, matching the original deployment state)
//   If only ONE collection was migrated before failure, recover ONLY that
//   collection — leave the other on its current (working) indexes.

require("dotenv").config();
const mongoose = require("mongoose");

const APPLY = process.argv.includes("--apply");

const TARGETS = [
  { collection: "students" },
  { collection: "faculties" },
];

const LEGACY_INDEX_NAME = "userId_1";
const NEW_INDEX_NAME = "userId_unique_link";
const EXPECTED_PARTIAL = { userId: { $type: "objectId" } };

const auditCollection = async (db, collection) => {
  const col = db.collection(collection);

  // Duplicate check: group ObjectId userId values, report any with count > 1
  const dupes = await col
    .aggregate([
      { $match: { userId: { $type: "objectId" } } },
      { $group: { _id: "$userId", count: { $sum: 1 }, ids: { $push: "$_id" } } },
      { $match: { count: { $gt: 1 } } },
    ])
    .toArray();

  const [linked, unlinked] = await Promise.all([
    col.countDocuments({ userId: { $type: "objectId" } }),
    col.countDocuments({
      $or: [{ userId: null }, { userId: { $exists: false } }],
    }),
  ]);

  return { dupes, linked, unlinked };
};

const getIndexInfo = async (db, collection) => {
  const indexes = await db.collection(collection).indexes();
  return indexes;
};

const findIndex = (indexes, name) => indexes.find((i) => i.name === name);

const verifyNewIndexSpec = (idx) => {
  if (!idx) return { ok: false, reason: "not found" };
  if (idx.unique !== true) return { ok: false, reason: `unique is ${idx.unique}, expected true` };
  const pfe = idx.partialFilterExpression;
  if (!pfe || pfe.userId?.$type !== "objectId") {
    return { ok: false, reason: `partialFilterExpression mismatch: ${JSON.stringify(pfe)}` };
  }
  // Verify key pattern is exactly { userId: 1 }
  const keys = Object.keys(idx.key || {});
  if (keys.length !== 1 || keys[0] !== "userId" || idx.key.userId !== 1) {
    return { ok: false, reason: `key pattern mismatch: ${JSON.stringify(idx.key)}` };
  }
  return { ok: true };
};

const recoveryInstructions = (collection) => {
  console.log(`  Recovery for ${collection}:`);
  console.log(`    db.${collection}.dropIndex("${NEW_INDEX_NAME}")`);
  console.log(`    db.${collection}.createIndex({ userId: 1 }, { name: "${LEGACY_INDEX_NAME}" })`);
  console.log(`    (non-unique, matching original deployment state)`);
};

(async () => {
  const conn = await mongoose.connect(
    process.env.MONGO_URI || "mongodb://127.0.0.1:27017/campuscore360"
  );
  const db = conn.connection.db;
  console.log(`Connected: ${conn.connection.host}/${db.databaseName}`);
  console.log(`Mode: ${APPLY ? "APPLY (index changes enabled)" : "AUDIT ONLY (read-only)"}\n`);

  // ---------- Phase A: audit ----------
  let safe = true;
  const auditResults = {};

  for (const { collection } of TARGETS) {
    const { dupes, linked, unlinked } = await auditCollection(db, collection);
    const indexes = await getIndexInfo(db, collection);
    const indexNames = indexes.map((i) => i.name);
    const newIdx = findIndex(indexes, NEW_INDEX_NAME);
    const legacyIdx = findIndex(indexes, LEGACY_INDEX_NAME);

    auditResults[collection] = { dupes, linked, unlinked, indexNames, newIdx, legacyIdx };

    console.log(`== ${collection} ==`);
    console.log(`  indexes: ${indexNames.join(", ")}`);
    console.log(`  userId linked (ObjectId): ${linked}`);
    console.log(`  userId null/missing:      ${unlinked}`);

    if (dupes.length > 0) {
      safe = false;
      console.log(`  !! DUPLICATE userId values found — migration ABORTED:`);
      for (const d of dupes) {
        console.log(`     userId=${d._id} count=${d.count} docs=${d.ids.join(",")}`);
      }
    } else {
      console.log(`  duplicate userId check: clean`);
    }

    if (newIdx) {
      const specCheck = verifyNewIndexSpec(newIdx);
      if (specCheck.ok) {
        console.log(`  ${NEW_INDEX_NAME}: present with correct spec`);
      } else {
        safe = false;
        console.log(`  !! ${NEW_INDEX_NAME} exists but spec is WRONG: ${specCheck.reason}`);
        console.log(`     Expected: unique:true, key:{userId:1}, partialFilterExpression:{userId:{$type:"objectId"}}`);
      }
    } else {
      console.log(`  ${NEW_INDEX_NAME}: not present`);
    }

    if (legacyIdx) {
      console.log(`  ${LEGACY_INDEX_NAME}: present (will be dropped on --apply)`);
    } else {
      console.log(`  ${LEGACY_INDEX_NAME}: not present`);
    }
    console.log("");
  }

  if (!safe) {
    console.log("Aborting: resolve issues above manually, then re-run.");
    await mongoose.disconnect();
    process.exit(1);
  }

  if (!APPLY) {
    console.log("Audit complete. Re-run with --apply to perform the index migration.");
    await mongoose.disconnect();
    process.exit(0);
  }

  // ---------- Phase B: re-audit immediately before changes ----------
  console.log("Re-checking duplicates and index specs immediately before migration...");
  for (const { collection } of TARGETS) {
    const { dupes } = await auditCollection(db, collection);
    if (dupes.length > 0) {
      console.log(`ABORT: ${collection} gained duplicate userId values since audit.`);
      await mongoose.disconnect();
      process.exit(1);
    }

    const indexes = await getIndexInfo(db, collection);
    const newIdx = findIndex(indexes, NEW_INDEX_NAME);
    if (newIdx) {
      const specCheck = verifyNewIndexSpec(newIdx);
      if (!specCheck.ok) {
        console.log(`ABORT: ${collection} ${NEW_INDEX_NAME} spec mismatch: ${specCheck.reason}`);
        await mongoose.disconnect();
        process.exit(1);
      }
    }
  }

  // ---------- Phase C: migrate (per-collection, independent) ----------
  const results = {};

  for (const { collection } of TARGETS) {
    const col = db.collection(collection);
    const indexes = await getIndexInfo(db, collection);
    const indexNames = indexes.map((i) => i.name);
    const hasNew = indexNames.includes(NEW_INDEX_NAME);
    const hasLegacy = indexNames.includes(LEGACY_INDEX_NAME);

    results[collection] = { status: "pending", hasNew, hasLegacy };

    if (hasNew) {
      // Already migrated — verify spec one more time
      const newIdx = findIndex(indexes, NEW_INDEX_NAME);
      const specCheck = verifyNewIndexSpec(newIdx);
      if (!specCheck.ok) {
        results[collection].status = "error";
        results[collection].error = `existing ${NEW_INDEX_NAME} spec mismatch: ${specCheck.reason}`;
        console.log(`${collection}: ERROR — ${NEW_INDEX_NAME} exists but spec is wrong: ${specCheck.reason}`);
        recoveryInstructions(collection);
        continue;
      }
      // If legacy also exists (shouldn't happen, but handle gracefully)
      if (hasLegacy) {
        console.log(`${collection}: ${NEW_INDEX_NAME} exists but ${LEGACY_INDEX_NAME} also present — dropping legacy`);
        await col.dropIndex(LEGACY_INDEX_NAME);
      }
      results[collection].status = "already_migrated";
      console.log(`${collection}: ${NEW_INDEX_NAME} already exists with correct spec — skipping`);
      continue;
    }

    // Need to migrate: drop legacy, create new
    try {
      if (hasLegacy) {
        console.log(`${collection}: dropping legacy index '${LEGACY_INDEX_NAME}'`);
        await col.dropIndex(LEGACY_INDEX_NAME);
      } else {
        console.log(`${collection}: legacy index '${LEGACY_INDEX_NAME}' not present — continuing`);
      }

      console.log(`${collection}: creating '${NEW_INDEX_NAME}' (unique, partial on userId ObjectId)`);
      await col.createIndex({ userId: 1 }, {
        name: NEW_INDEX_NAME,
        unique: true,
        partialFilterExpression: EXPECTED_PARTIAL,
      });

      results[collection].status = "migrated";
      console.log(`${collection}: migration succeeded`);
    } catch (err) {
      results[collection].status = "error";
      results[collection].error = err.message;
      console.log(`${collection}: ERROR during migration: ${err.message}`);
      recoveryInstructions(collection);
    }
  }

  // ---------- Phase D: per-collection post-check ----------
  console.log("\nPost-migration status (per collection):");
  let allOk = true;

  for (const { collection } of TARGETS) {
    const { dupes, linked, unlinked } = await auditCollection(db, collection);
    const indexes = await getIndexInfo(db, collection);
    const indexNames = indexes.map((i) => i.name);
    const hasNew = indexNames.includes(NEW_INDEX_NAME);
    const hasLegacy = indexNames.includes(LEGACY_INDEX_NAME);
    const newIdx = findIndex(indexes, NEW_INDEX_NAME);
    const specOk = newIdx ? verifyNewIndexSpec(newIdx).ok : false;

    const r = results[collection];
    const collectionOk = hasNew && specOk && !hasLegacy && dupes.length === 0;

    console.log(`  ${collection}:`);
    console.log(`    status: ${r.status}${r.error ? ` (${r.error})` : ""}`);
    console.log(`    ${NEW_INDEX_NAME}: ${hasNew ? "present" : "MISSING"}${specOk ? " (spec OK)" : hasNew ? " (SPEC WRONG)" : ""}`);
    console.log(`    ${LEGACY_INDEX_NAME}: ${hasLegacy ? "still present" : "dropped/absent"}`);
    console.log(`    linked=${linked} unlinked=${unlinked} dupes=${dupes.length}`);

    if (!collectionOk) {
      allOk = false;
      console.log(`    !! ${collection} post-check FAILED`);
      recoveryInstructions(collection);
    }
  }

  if (!allOk) {
    console.log("\nMigration incomplete. See per-collection recovery instructions above.");
    await mongoose.disconnect();
    process.exit(1);
  }

  console.log("\nMigration complete. All other indexes preserved; no documents modified.");
  await mongoose.disconnect();
  process.exit(0);
})().catch(async (err) => {
  console.error("Migration failed:", err.message);
  try { await mongoose.disconnect(); } catch (_) {}
  process.exit(1);
});
