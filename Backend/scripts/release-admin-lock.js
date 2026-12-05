#!/usr/bin/env node
/**
 * release-admin-lock.js — operator-gated recovery for admin account-status
 * operations that were interrupted mid-flight (standalone MongoDB).
 *
 * USAGE:
 *   node scripts/release-admin-lock.js                 # dry-run report (default)
 *   node scripts/release-admin-lock.js --apply \
 *        --confirm --confirm-instances-stopped         # perform safe mutations
 *
 * FLAGS:
 *   --apply                          required to mutate anything
 *   --confirm                        operator confirms review of the report
 *   --confirm-instances-stopped      REQUIRED for any mutation: asserts all
 *                                    app instances holding the old lock are
 *                                    stopped or admin-status traffic drained
 *
 * CLASSIFICATION (durable adminops stage is authoritative — User values are
 * NEVER used to infer completion):
 *   adminops stage "acquired"   -> write never attempted: SAFE cleanup
 *   adminops stage "stamped"    -> AMBIGUOUS: report only, zero mutations
 *   adminops stage "completed"  -> verify User state, then SAFE cleanup
 *   lock w/o adminops            -> orphan_lock_no_adminops: SAFE only after
 *                                  expiry + no stamped User + operator flags
 *   no lock, no adminops         -> clean; nothing to do
 *
 * RULES:
 *   - NEVER changes isActive or tokenVersion automatically.
 *   - NEVER clears a statusLockToken that doesn't match the operation's UUID.
 *   - EVERY mutation is CAS-guarded on the observed state.
 *   - Re-running is idempotent: already-clean states no-op.
 */

const mongoose = require("mongoose");

const LOCK_ID = "account-status";
const APPLY = process.argv.includes("--apply");
const CONFIRM = process.argv.includes("--confirm");
const INSTANCES_STOPPED = process.argv.includes("--confirm-instances-stopped");

const locks = () => mongoose.connection.db.collection("adminlocks");
const ops = () => mongoose.connection.db.collection("adminops");
const usersRaw = () => mongoose.connection.db.collection("users");

const report = { dryRun: !APPLY, safe: [], mutations: [], skipped: [], ambiguous: [], errors: [] };

const canMutate = () => APPLY && CONFIRM && INSTANCES_STOPPED;

const note = (bucket, entry) => report[bucket].push(entry);

// ---------- inspectors ----------

async function inspectOperation(opDoc) {
  const entry = {
    requestUUID: opDoc._id,
    targetUserId: opDoc.targetUserId && opDoc.targetUserId.toString(),
    targetUserIdRaw: opDoc.targetUserId, // ObjectId for CAS mutations
    stage: opDoc.stage,
    prevIsActive: opDoc.prevIsActive,
    prevIsActiveWasMissing: !!opDoc.prevIsActiveWasMissing,
    prevTokenVersion: opDoc.prevTokenVersion,
    desiredIsActive: opDoc.desiredIsActive,
  };

  const target = await usersRaw().findOne({ _id: opDoc.targetUserId });
  entry.targetExists = !!target;
  if (target) {
    entry.observed = {
      isActive: target.isActive,
      isActiveMissing: !("isActive" in target),
      tokenVersion: target.tokenVersion,
      statusLockToken: target.statusLockToken || null,
    };
    entry.stampMatchesRequest = target.statusLockToken === opDoc._id;
  }

  if (opDoc.stage === "acquired") {
    entry.classification = "safe_cleanup";
    entry.reason = "adminops acquired — protected write never attempted";
  } else if (opDoc.stage === "stamped") {
    entry.classification = "ambiguous";
    entry.reason =
      "adminops stamped — User stamp/write may or may not have landed; " +
      "manual resolution required (compare prevIsActive/desiredIsActive/" +
      "prevTokenVersion against observed User state)";
  } else if (opDoc.stage === "completed") {
    const ok =
      target &&
      target.isActive === opDoc.desiredIsActive &&
      target.tokenVersion === (opDoc.prevTokenVersion || 0) + 1;
    entry.classification = ok ? "safe_cleanup_verified" : "ambiguous";
    entry.reason = ok
      ? "completed marker present and User state verified"
      : "completed marker present but User state does NOT match — manual review";
  } else {
    entry.classification = "ambiguous";
    entry.reason = `unknown stage "${opDoc.stage}"`;
  }
  return entry;
}

async function inspectOrphanLock(lockDoc) {
  const T = lockDoc.owner;
  const entry = {
    requestUUID: T,
    classification: "orphan_lock_no_adminops",
    expiresAt: lockDoc.expiresAt,
    expired: lockDoc.expiresAt ? lockDoc.expiresAt.getTime() < Date.now() : true,
  };
  const stamped = await usersRaw().countDocuments({ statusLockToken: T });
  entry.usersStampedWithOwner = stamped;
  entry.classification =
    stamped > 0 ? "ambiguous" : "safe_release_candidate";
  entry.reason =
    stamped > 0
      ? "User document(s) carry this lock owner's stamp without adminops — unclassifiable"
      : "no adminops and no stamped User — lock can be released after operator confirmation";
  return entry;
}

// ---------- mutations (all CAS-guarded) ----------

async function cleanupAcquiredOp(entry) {
  // Delete adminops only while still stage:"acquired"
  const r1 = await ops().deleteOne({ _id: entry.requestUUID, stage: "acquired" });
  if (r1.deletedCount !== 1) {
    note("skipped", { requestUUID: entry.requestUUID, reason: "adminops stage changed — re-run to reclassify" });
    return;
  }
  // Release lock only if still owned by this UUID
  const r2 = await locks().deleteOne({ _id: LOCK_ID, owner: entry.requestUUID });
  note("mutations", {
    requestUUID: entry.requestUUID,
    action: "deleted_adminops_acquired",
    lockReleased: r2.deletedCount === 1,
  });
}

async function cleanupCompletedOp(entry) {
  const T = entry.requestUUID;

  // Clear stamp — CAS on exact token
  const stampRes = await usersRaw().updateOne(
    { _id: entry.targetUserIdRaw, statusLockToken: T },
    { $set: { statusLockToken: null } }
  );

  // Delete adminops — CAS on stage:"completed"
  const opRes = await ops().deleteOne({ _id: T, stage: "completed" });

  // Release lock if owned by this UUID
  const lockRes = await locks().deleteOne({ _id: LOCK_ID, owner: T });

  note("mutations", {
    requestUUID: T,
    action: "completed_cleanup",
    stampCleared: stampRes.matchedCount === 1,
    adminopsDeleted: opRes.deletedCount === 1,
    lockReleased: lockRes.deletedCount === 1,
  });
}

async function releaseOrphanLock(entry) {
  const T = entry.requestUUID;
  const r = await locks().deleteOne({ _id: LOCK_ID, owner: T });
  note("mutations", {
    requestUUID: T,
    action: "orphan_lock_released",
    deleted: r.deletedCount === 1,
  });
}

// ---------- main ----------

async function main() {
  await mongoose.connect(process.env.MONGO_URI || "mongodb://127.0.0.1:27017/campuscore360");

  const lockDoc = await locks().findOne({ _id: LOCK_ID });
  const opDocs = await ops().find({}).toArray();

  console.log(`=== admin-lock recovery ${APPLY ? "APPLY" : "DRY-RUN"} ===`);
  console.log(`flags: --confirm=${CONFIRM} --confirm-instances-stopped=${INSTANCES_STOPPED}`);
  console.log(`lock: ${lockDoc ? `present owner=${lockDoc.owner} expiresAt=${lockDoc.expiresAt}` : "absent"}`);
  console.log(`adminops docs: ${opDocs.length}`);

  // 1. Classify every adminops doc
  for (const opDoc of opDocs) {
    const entry = await inspectOperation(opDoc);
    if (entry.classification === "safe_cleanup") {
      note("safe", entry);
      if (canMutate()) await cleanupAcquiredOp(entry);
      else note("skipped", { requestUUID: entry.requestUUID, reason: "dry-run or missing flags" });
    } else if (entry.classification === "safe_cleanup_verified") {
      note("safe", entry);
      if (canMutate()) await cleanupCompletedOp(entry);
      else note("skipped", { requestUUID: entry.requestUUID, reason: "dry-run or missing flags" });
    } else {
      note("ambiguous", entry);
    }
  }

  // 2. Orphan lock: lock exists but no adminops references its owner
  if (lockDoc && !opDocs.some((o) => o._id === lockDoc.owner)) {
    const entry = await inspectOrphanLock(lockDoc);
    if (entry.classification === "safe_release_candidate") {
      note("safe", entry);
      if (canMutate()) {
        if (!entry.expired) {
          note("skipped", { requestUUID: entry.requestUUID, reason: "lock not yet expired — refusing release" });
        } else {
          await releaseOrphanLock(entry);
        }
      } else {
        note("skipped", { requestUUID: entry.requestUUID, reason: "dry-run or missing flags" });
      }
    } else {
      note("ambiguous", entry);
    }
  }

  // 3. Unexplained stamps: Users carrying a statusLockToken that matches
  //    NO adminops doc and is NOT the current lock owner. These cannot be
  //    classified — report only, never auto-clear.
  const knownTokens = new Set(opDocs.map((o) => o._id));
  if (lockDoc && lockDoc.owner) knownTokens.add(lockDoc.owner);
  const stampedUsers = await usersRaw()
    .find({ statusLockToken: { $ne: null } })
    .project({ email: 1, statusLockToken: 1, isActive: 1, tokenVersion: 1 })
    .toArray();
  for (const u of stampedUsers) {
    if (!knownTokens.has(u.statusLockToken)) {
      note("ambiguous", {
        classification: "unexplained_stamp",
        requestUUID: u.statusLockToken,
        targetUserId: u._id.toString(),
        email: u.email,
        observed: { isActive: u.isActive, tokenVersion: u.tokenVersion },
        reason: "User carries a statusLockToken with no matching adminops or lock — manual investigation required",
      });
    }
  }

  // 4. Structured report
  console.log("\n--- REPORT ---");
  console.log(JSON.stringify(report, null, 2));

  const amb = report.ambiguous.length;
  console.log(`\nsummary: safe=${report.safe.length} ambiguous=${amb} mutations=${report.mutations.length} skipped=${report.skipped.length}`);
  if (amb > 0) {
    console.log("AMBIGUOUS operations require MANUAL resolution — no automatic action taken.");
    process.exitCode = 2;
  }

  await mongoose.disconnect();
}

main().catch((e) => {
  console.error("recovery failed:", e);
  process.exit(1);
});
