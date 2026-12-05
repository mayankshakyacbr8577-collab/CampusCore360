const crypto = require("crypto");
const mongoose = require("mongoose");
const User = require("../models/User");
const { ProvisioningError } = require("./userProvisioning");

// Admin account status operations (activate/deactivate) with:
//   - replica-set path: shared guard-document transaction serialization
//   - standalone path: adminlocks lease + adminops durable stage log +
//     statusLockToken fencing + CAS-guarded compensation
//
// tokenVersion is MONOTONIC — compensation increments it again, never
// restores a previous value (restoring could resurrect revoked JWTs).

const LOCK_ID = "account-status";
const GUARD_ID = "admin-status-guard";
const LOCK_TTL_MS = 30000;
const RENEW_MS = 10000;
const LOCK_RETRIES = 3;

const usersCol = () => mongoose.connection.db.collection("users");
const lockCol = () => mongoose.connection.db.collection("adminlocks");
const opsCol = () => mongoose.connection.db.collection("adminops");
const guardCol = () => mongoose.connection.db.collection("adminguards");

const logCritical = (payload) => {
  console.error(`[CRITICAL] admin-account-op ${JSON.stringify(payload)}`);
};

// ---------- replica-set path ----------

// ---------- standalone path ----------

const acquireLock = async (token, userId) => {
  const col = lockCol();
  const now = Date.now();
  for (let i = 0; i < LOCK_RETRIES; i++) {
    try {
      const res = await col.findOneAndUpdate(
        {
          _id: LOCK_ID,
          $or: [
            { expiresAt: { $exists: false } },
            { released: true },
          ],
        },
        {
          $set: {
            owner: token,
            userId,
            expiresAt: new Date(now + LOCK_TTL_MS),
            released: false,
          },
        },
        { upsert: true, returnDocument: "after" }
      );
      if (res && res.owner === token) return res;
    } catch (err) {
      if (err.code !== 11000) throw err;
      // upsert race — retry
    }
    await new Promise((r) => setTimeout(r, 50));
  }
  return null;
};

const releaseLock = async (token) => {
  try {
    await lockCol().deleteOne({ _id: LOCK_ID, owner: token });
  } catch (_) {}
};

const lockStillMine = async (token) => {
  const lk = await lockCol().findOne({ _id: LOCK_ID });
  return !!(lk && lk.owner === token && lk.expiresAt && lk.expiresAt.getTime() > Date.now());
};

// CAS-guarded compensation for a lost-lock protected write.
// NEVER restores tokenVersion — only increments it again.
const compensateStatusWrite = async (T, op) => {
  const raw = await usersCol().findOne({ _id: op.targetUserId });
  if (!raw || raw.statusLockToken !== T) {
    logCritical({ requestUUID: T, targetUserId: op.targetUserId?.toString(), stage: "compensate_stamp_lost" });
    return false;
  }
  const filter = {
    _id: op.targetUserId,
    statusLockToken: T,
    isActive: op.desiredIsActive,
    tokenVersion: op.prevTokenVersion + 1,
  };
  const update = op.prevIsActiveWasMissing
    ? { $unset: { isActive: "" }, $inc: { tokenVersion: 1 } }
    : { $set: { isActive: op.prevIsActive }, $inc: { tokenVersion: 1 } };
  const res = await usersCol().updateOne(filter, update);
  if (!res || res.matchedCount !== 1) {
    logCritical({ requestUUID: T, targetUserId: op.targetUserId?.toString(), stage: "compensate_no_match" });
    return false;
  }
  // verify
  const after = await usersCol().findOne({ _id: op.targetUserId });
  const isActiveOk = op.prevIsActiveWasMissing
    ? !("isActive" in after)
    : after.isActive === op.prevIsActive;
  const ok =
    isActiveOk &&
    after.tokenVersion === op.prevTokenVersion + 2 &&
    after.statusLockToken === T;
  if (!ok) {
    logCritical({ requestUUID: T, targetUserId: op.targetUserId?.toString(), stage: "compensate_verify_failed" });
    return false;
  }
  return true;
};

// Main entry: change isActive for a user. `desired` must be boolean.
// Returns { status, body? } — caller maps to res.
const setUserActive = async ({ targetUserId, desired, actorUserId }) => {
  if (typeof desired !== "boolean") {
    return { status: 400, body: { success: false, code: "invalid_isActive", message: "isActive must be a boolean" } };
  }
  if (String(targetUserId) === String(actorUserId)) {
    return { status: 400, body: { success: false, code: "self_target", message: "Cannot change your own account status" } };
  }
  // Raw collection queries below do NOT cast strings to ObjectId —
  // normalize once so every downstream filter matches.
  if (!mongoose.Types.ObjectId.isValid(targetUserId)) {
    return { status: 400, body: { success: false, message: "Invalid user id" } };
  }
  targetUserId = new mongoose.Types.ObjectId(String(targetUserId));

  // Preflight: target must exist before any lock/ops work
  const pre = await User.findById(targetUserId).select("role isActive tokenVersion");
  if (!pre) return { status: 404, body: { success: false, message: "User not found" } };

  // Replica-set path: transaction + guard doc, no lock needed
  if (mongoose.transactionsSupported) {
    const session = await mongoose.startSession();
    try {
      let out;
      await session.withTransaction(async () => {
        out = await setActiveTxBody(targetUserId, desired, session);
      });
      return out;
    } catch (err) {
      if (err instanceof ProvisioningError) {
        return { status: err.status, body: { success: false, code: err.code, message: err.message } };
      }
      throw err;
    } finally {
      await session.endSession();
    }
  }

  return setActiveStandalone(targetUserId, desired, actorUserId);
};

// Transaction body (extracted so withTransaction can retry it — pure DB ops only)
const setActiveTxBody = async (targetUserId, desired, session) => {
  await guardCol().findOneAndUpdate(
    { _id: GUARD_ID },
    { $inc: { seq: 1 } },
    { session, upsert: true, returnDocument: "after" }
  );

  const target = await User.findById(targetUserId).session(session);
  if (!target) return { status: 404, body: { success: false, message: "User not found" } };

  const effective = target.isActive !== false;
  if (effective === desired) {
    return { status: 200, body: { success: true, noop: true, message: "Already in desired state" } };
  }

  if (desired === false && target.role === "admin") {
    // Missing isActive ≡ active — must count those legacy docs too.
    const others = await User.countDocuments(
      {
        role: "admin",
        _id: { $ne: target._id },
        $or: [{ isActive: true }, { isActive: { $exists: false } }],
      },
      { session }
    );
    if (others === 0) {
      throw new ProvisioningError(409, "last_admin", "Cannot deactivate the last active admin");
    }
  }

  const filter = { _id: targetUserId, ...desiredFilterForUpdate(desired) };
  const res = await User.updateOne(
    filter,
    { $set: { isActive: desired }, $inc: { tokenVersion: 1 } },
    { session }
  );
  if (res.matchedCount !== 1) {
    // Concurrent change won — re-read to classify
    const cur = await User.findById(targetUserId).session(session);
    if (cur && (cur.isActive !== false) === desired) {
      return { status: 200, body: { success: true, noop: true, message: "Already in desired state" } };
    }
    return { status: 409, body: { success: false, code: "concurrent_change", message: "Status changed concurrently — retry" } };
  }
  return { status: 200, body: { success: true, message: `Account ${desired ? "activated" : "deactivated"}` } };
};

// Transition-only filter: desired=false matches explicit true AND missing
// (missing ≡ true); desired=true matches explicit false only.
const desiredFilterForUpdate = (desired) =>
  desired === false
    ? { $or: [{ isActive: true }, { isActive: { $exists: false } }] }
    : { isActive: false };

const setActiveStandalone = async (targetUserId, desired, actorUserId) => {
  const T = crypto.randomUUID();
  const lock = await acquireLock(T, actorUserId);
  if (!lock) {
    return { status: 503, body: { success: false, code: "admin_lock_busy", message: "Account management busy — retry shortly" } };
  }

  let heartbeat = null;
  let lockLost = false;
  const op = {
    requestUUID: T,
    targetUserId,
    prevIsActive: null,
    prevIsActiveWasMissing: false,
    prevTokenVersion: null,
    desiredIsActive: desired,
    stage: "acquired",
  };

  try {
    // Heartbeat — requires live lease (owner + unexpired)
    heartbeat = setInterval(async () => {
      try {
        const r = await lockCol().updateOne(
          { _id: LOCK_ID, owner: T, expiresAt: { $gt: new Date() } },
          { $set: { expiresAt: new Date(Date.now() + LOCK_TTL_MS) } }
        );
        if (r.matchedCount === 0) lockLost = true;
      } catch (_) { lockLost = true; }
    }, RENEW_MS);
    if (heartbeat.unref) heartbeat.unref();

    // adminops stage: acquired
    const rawTarget = await usersCol().findOne({ _id: targetUserId });
    if (!rawTarget) {
      await opsCol().deleteOne({ _id: T });
      return { status: 404, body: { success: false, message: "User not found" } };
    }
    op.prevIsActiveWasMissing = !("isActive" in rawTarget);
    op.prevIsActive = op.prevIsActiveWasMissing ? true : rawTarget.isActive;
    op.prevTokenVersion = rawTarget.tokenVersion || 0;

    await opsCol().insertOne({
      _id: T,
      targetUserId,
      prevIsActive: op.prevIsActive,
      prevIsActiveWasMissing: op.prevIsActiveWasMissing,
      prevTokenVersion: op.prevTokenVersion,
      desiredIsActive: desired,
      stage: "acquired",
      createdAt: new Date(),
    });

    // CAS acquired -> stamped (commit to operating BEFORE stamping User)
    const cas = await opsCol().findOneAndUpdate(
      { _id: T, stage: "acquired" },
      { $set: { stage: "stamped", updatedAt: new Date() } },
      { returnDocument: "after" }
    );
    if (!cas) throw new Error("adminops stage CAS failed");

    // Revalidate target inside lock (may have been deleted since preflight)
    const targetNow = await User.findById(targetUserId);
    if (!targetNow) {
      await opsCol().deleteOne({ _id: T, stage: "stamped" });
      return { status: 404, body: { success: false, message: "User not found" } };
    }

    // Last-admin guard (serialized by lock)
    if (desired === false && targetNow.role === "admin") {
      // Missing isActive ≡ active — must count those legacy docs too.
      const others = await User.countDocuments({
        role: "admin",
        _id: { $ne: targetUserId },
        $or: [{ isActive: true }, { isActive: { $exists: false } }],
      });
      if (others === 0) {
        await opsCol().deleteOne({ _id: T, stage: "stamped" });
        return { status: 409, body: { success: false, code: "last_admin", message: "Cannot deactivate the last active admin" } };
      }
    }

    // No-op fast path — before stamping/writing
    const effectiveNow = targetNow.isActive !== false;
    if (effectiveNow === desired) {
      await opsCol().deleteOne({ _id: T, stage: "stamped" });
      return { status: 200, body: { success: true, noop: true, message: "Already in desired state" } };
    }

    // Stamp target User with fencing token
    await usersCol().updateOne({ _id: targetUserId }, { $set: { statusLockToken: T } });

    // PRE-WRITE ownership check
    if (lockLost || !(await lockStillMine(T))) {
      logCritical({ requestUUID: T, targetUserId: targetUserId.toString(), stage: "pre_write_lock_lost" });
      await compensateStatusWrite(T, op);
      throw new ProvisioningError(409, "lock_lost", "Account operation aborted — lock lost");
    }

    // Protected conditional transition
    const transitionFilter = {
      _id: targetUserId,
      statusLockToken: T,
      ...(desired === false
        ? { $or: [{ isActive: true }, { isActive: { $exists: false } }] }
        : { isActive: false }),
    };
    const wres = await usersCol().updateOne(transitionFilter, {
      $set: { isActive: desired },
      $inc: { tokenVersion: 1 },
    });

    if (!wres || wres.matchedCount !== 1) {
      // Disambiguate: already-desired vs stamp-lost vs concurrent
      const cur = await usersCol().findOne({ _id: targetUserId });
      const curEffective = cur ? cur.isActive !== false : null;
      if (cur && cur.statusLockToken !== T) {
        logCritical({ requestUUID: T, targetUserId: targetUserId.toString(), stage: "write_stamp_lost" });
        throw new ProvisioningError(409, "lock_lost", "Account operation aborted — lock lost");
      }
      if (cur && curEffective === desired) {
        // Someone else completed it — treat as noop, cleanup below
        await opsCol().findOneAndUpdate({ _id: T, stage: "stamped" }, { $set: { stage: "completed" } });
        await usersCol().updateOne({ _id: targetUserId, statusLockToken: T }, { $set: { statusLockToken: null } });
        await opsCol().deleteOne({ _id: T });
        return { status: 200, body: { success: true, noop: true, message: "Already in desired state" } };
      }
      throw new ProvisioningError(409, "concurrent_change", "Status changed concurrently — retry");
    }

    // POST-WRITE ownership check (before marking completed)
    if (lockLost || !(await lockStillMine(T))) {
      logCritical({ requestUUID: T, targetUserId: targetUserId.toString(), stage: "post_write_lock_lost" });
      const ok = await compensateStatusWrite(T, op);
      if (!ok) {
        logCritical({ requestUUID: T, targetUserId: targetUserId.toString(), stage: "compensation_failed_manual_recovery" });
      }
      // adminops stays "stamped" for recovery audit; attempt cleanup anyway
      await usersCol().updateOne({ _id: targetUserId, statusLockToken: T }, { $set: { statusLockToken: null } });
      throw new ProvisioningError(409, "lock_lost", "Account operation aborted — lock lost");
    }

    // Mark completed, clear stamp, cleanup
    await opsCol().findOneAndUpdate({ _id: T, stage: "stamped" }, { $set: { stage: "completed", updatedAt: new Date() } });
    await usersCol().updateOne({ _id: targetUserId, statusLockToken: T }, { $set: { statusLockToken: null } });
    await opsCol().deleteOne({ _id: T });

    return { status: 200, body: { success: true, message: `Account ${desired ? "activated" : "deactivated"}` } };
  } catch (err) {
    if (err instanceof ProvisioningError) {
      // leave adminops at stamped for recovery if mid-operation; try best-effort cleanup
      try {
        await usersCol().updateOne(
          { _id: targetUserId, statusLockToken: T },
          { $set: { statusLockToken: null } }
        );
        await opsCol().deleteOne({ _id: T, stage: "acquired" });
      } catch (_) {}
      return { status: err.status, body: { success: false, code: err.code, message: err.message } };
    }
    logCritical({ requestUUID: T, targetUserId: targetUserId.toString(), stage: "unexpected_error", error: err.message });
    return { status: 500, body: { success: false, message: "Account operation failed" } };
  } finally {
    if (heartbeat) clearInterval(heartbeat);
    await releaseLock(T);
  }
};

// Admin password reset — generates a one-time temp password, sets
// mustChangePassword + bumps tokenVersion. Lock-free (no last-admin
// guard needed; not an isActive transition).
const resetUserPassword = async ({ targetUserId, actorUserId }) => {
  if (String(targetUserId) === String(actorUserId)) {
    return { status: 400, body: { success: false, code: "self_target", message: "Use Settings to change your own password" } };
  }
  if (!mongoose.Types.ObjectId.isValid(targetUserId)) {
    return { status: 400, body: { success: false, message: "Invalid user id" } };
  }
  const target = await User.findById(targetUserId);
  if (!target) return { status: 404, body: { success: false, message: "User not found" } };

  const { generateTempPassword } = require("../utils/password");
  const bcrypt = require("bcryptjs");
  const tempPassword = generateTempPassword();
  const hashed = await bcrypt.hash(tempPassword, 10);

  const res = await User.updateOne(
    { _id: targetUserId },
    {
      $set: { password: hashed, mustChangePassword: true },
      $inc: { tokenVersion: 1 },
    }
  );
  if (!res || res.matchedCount !== 1) {
    return { status: 409, body: { success: false, message: "User changed concurrently — retry" } };
  }
  return {
    status: 200,
    body: {
      success: true,
      message: "Password reset — share the temporary password once",
      temporaryPassword: tempPassword,
    },
  };
};

module.exports = { setUserActive, resetUserPassword };
