const mongoose = require("mongoose");
const User = require("../models/User");
const Student = require("../models/Student");
const Faculty = require("../models/Faculty");
const { provisionUserForRecord, ProvisioningError } = require("./userProvisioning");

// Identity synchronization between an academic record (Student/Faculty)
// and its linked login User. Handles all three link shapes:
//   1. doc.userId -> User
//   2. User.linkedRecord -> doc
//   3. legacy email-only match (no userId / linkedRecord)
//
// SAFETY:
//   - The linked User is ALWAYS resolved using the OLD email/relationship
//     BEFORE any write — never searched by the already-updated email.
//   - Email-change conflicts are checked against User.email and the
//     academic collection's unique email index.
//   - Standalone MongoDB: sequential writes + CAS-guarded compensation
//     that restores BOTH User and academic record to captured originals.
//   - Replica set: the whole sequence runs inside withTransaction.
//   - Legacy link backfill via provisionUserForRecord happens BEFORE any
//     email mutation (the service resolves User by doc.email).

const OTHER_MODEL = { student: Faculty, faculty: Student };

const logCritical = (payload) => {
  console.error(`[CRITICAL] email-sync ${JSON.stringify(payload)}`);
};

// Resolve the User linked to an academic doc via OLD state.
// Returns { user, via } or { user: null, conflict } — never throws on
// ambiguity; callers decide.
const resolveLinkedUser = async (Model, doc, kind, session) => {
  const q = (query) => {
    const queryObj = session ? query.session(session) : query;
    return queryObj;
  };

  // Path 1: doc.userId
  if (doc.userId) {
    const u = await q(User.findById(doc.userId));
    if (u) return { user: u, via: "userId" };
    return { user: null, conflict: "doc.userId points to missing user" };
  }

  // Path 2: User.linkedRecord reverse claim
  const byClaim = await q(
    User.findOne({ "linkedRecord.kind": kind, "linkedRecord.id": doc._id })
  );
  if (byClaim) return { user: byClaim, via: "linkedRecord" };

  // Path 3: legacy email-only match (OLD email, matching role)
  if (doc.email) {
    const role = kind; // student->student, faculty->faculty
    const byEmail = await q(User.findOne({ email: doc.email.toLowerCase(), role }));
    if (byEmail) return { user: byEmail, via: "legacy_email" };
  }

  return { user: null };
};

// Best-effort legacy link backfill — MUST run while doc.email still
// equals user.email (i.e., before email mutation). Non-fatal on failure:
// an ambiguous link is reported but must not block the email sync.
const tryBackfillLink = async (Model, doc, kind, role, session) => {
  try {
    const result = await provisionUserForRecord(Model, doc, role, kind, { session });
    return result.user || null;
  } catch (err) {
    if (err instanceof ProvisioningError) {
      console.warn(
        `[email-sync] link backfill skipped doc=${doc._id} code=${err.code}`
      );
      return null;
    }
    throw err;
  }
};

// Update an academic record and synchronize the linked User's
// email/name. `payload` is the admin-submitted update body.
//
// Returns { doc } on success. Throws ProvisioningError or original error.
const syncAcademicIdentity = async (Model, docId, kind, role, payload, opts = {}) => {
  const { session: outerSession } = opts;
  // Strip server-managed fields — userId is owned exclusively by the
  // provisioning service; _id must never be mass-assignable.
  payload = { ...payload };
  delete payload.userId;
  delete payload._id;
  delete payload.__v;
  const inTx = !!(outerSession && typeof outerSession.inTransaction === "function" && outerSession.inTransaction());

  if (inTx || mongoose.transactionsSupported) {
    // ---------- Replica-set / transaction path ----------
    if (inTx) {
      return runTx(outerSession);
    }
    const session = await mongoose.startSession();
    try {
      let out;
      await session.withTransaction(async () => {
        out = await runTx(session);
      });
      return out;
    } finally {
      await session.endSession();
    }
  }

  // ---------- Standalone: sequential + compensation ----------
  return runStandalone();

  async function runTx(sess) {
    const doc = await Model.findById(docId).session(sess);
    if (!doc) throw new ProvisioningError(404, "not_found", "Record not found");

    const { user, conflict } = await resolveLinkedUser(Model, doc, kind, sess);
    if (conflict) {
      throw new ProvisioningError(409, "link_conflict", conflict);
    }

    const emailChanging =
      payload.email !== undefined &&
      payload.email.toLowerCase() !== (doc.email || "").toLowerCase();

    // Conflict check on new email BEFORE any write — explicit checks, not
    // reliant on unique indexes existing.
    if (emailChanging) {
      if (user) {
        const clash = await User.findOne({
          email: payload.email.toLowerCase(),
          _id: { $ne: user._id },
        }).session(sess);
        if (clash) {
          throw new ProvisioningError(409, "email_conflict", "Email already in use by another account");
        }
      }
      const docClash = await Model.findOne({
        email: payload.email.toLowerCase(),
        _id: { $ne: docId },
      }).session(sess);
      if (docClash) {
        throw new ProvisioningError(409, "email_conflict", "Email already used by another academic record");
      }
    }

    // Legacy backfill while emails still match
    let linkedUser = user;
    if (!linkedUser || linkedUser.linkedRecord?.id?.toString() !== doc._id.toString() || !doc.userId) {
      const backfilled = await tryBackfillLink(Model, doc, kind, role, sess);
      if (backfilled) linkedUser = backfilled;
    }

    // Capture originals
    const oldUserEmail = linkedUser ? linkedUser.email : null;
    const oldUserName = linkedUser ? linkedUser.name : null;
    const oldDocEmail = doc.email;
    const oldDocName = doc.name;

    // Write User FIRST (email + name sync), then academic record.
    if (linkedUser && (emailChanging || payload.name !== undefined)) {
      if (emailChanging) linkedUser.email = payload.email.toLowerCase();
      if (payload.name !== undefined) linkedUser.name = payload.name;
      await linkedUser.save({ session: sess });
    }

    const updated = await Model.findByIdAndUpdate(docId, payload, {
      new: true,
      runValidators: true,
      session: sess,
    });
    if (!updated) throw new ProvisioningError(404, "not_found", "Record not found");

    return { doc: updated, user: linkedUser };
  }

  async function runStandalone() {
    const doc = await Model.findById(docId);
    if (!doc) throw new ProvisioningError(404, "not_found", "Record not found");

    const { user, conflict } = await resolveLinkedUser(Model, doc, kind);
    if (conflict) {
      throw new ProvisioningError(409, "link_conflict", conflict);
    }

    const emailChanging =
      payload.email !== undefined &&
      payload.email.toLowerCase() !== (doc.email || "").toLowerCase();

    if (emailChanging) {
      if (user) {
        const clash = await User.findOne({
          email: payload.email.toLowerCase(),
          _id: { $ne: user._id },
        });
        if (clash) {
          throw new ProvisioningError(409, "email_conflict", "Email already in use by another account");
        }
      }
      const docClash = await Model.findOne({
        email: payload.email.toLowerCase(),
        _id: { $ne: docId },
      });
      if (docClash) {
        throw new ProvisioningError(409, "email_conflict", "Email already used by another academic record");
      }
    }

    // Legacy backfill while emails still match (best-effort)
    let linkedUser = user;
    const needsBackfill =
      !linkedUser ||
      (linkedUser.linkedRecord && linkedUser.linkedRecord.id &&
        linkedUser.linkedRecord.id.toString() !== doc._id.toString()) ||
      !doc.userId;
    if (needsBackfill) {
      const backfilled = await tryBackfillLink(Model, doc, kind, role);
      if (backfilled) linkedUser = backfilled;
    }

    const oldUserEmail = linkedUser ? linkedUser.email : null;
    const oldUserName = linkedUser ? linkedUser.name : null;
    const oldDocValues = {};
    for (const k of Object.keys(payload)) oldDocValues[k] = doc[k];

    // Write User first
    let userWritten = false;
    try {
      if (linkedUser && (emailChanging || payload.name !== undefined)) {
        if (emailChanging) linkedUser.email = payload.email.toLowerCase();
        if (payload.name !== undefined) linkedUser.name = payload.name;
        await linkedUser.save();
        userWritten = true;
      }

      const updated = await Model.findByIdAndUpdate(docId, payload, {
        new: true,
        runValidators: true,
      });
      if (!updated) throw new ProvisioningError(404, "not_found", "Record not found");

      return { doc: updated, user: linkedUser };
    } catch (err) {
      // ---- Compensation: restore BOTH sides to captured originals ----
      const stage = userWritten ? "after_user_write" : "before_user_write";
      try {
        // Reload both to see actual persisted state
        const [uNow, dNow] = await Promise.all([
          linkedUser ? User.findById(linkedUser._id) : null,
          Model.findById(docId),
        ]);

        // Restore doc fields that diverge from originals
        if (dNow) {
          const diverged = {};
          for (const k of Object.keys(payload)) {
            const cur = dNow[k];
            const orig = oldDocValues[k];
            const differs =
              (orig === undefined || orig === null)
                ? cur !== undefined && cur !== null
                : String(cur) !== String(orig);
            if (differs) diverged[k] = payload[k];
          }
          if (Object.keys(diverged).length) {
            const u = {}; const un = {};
            const guard = { _id: docId };
            // CAS guard: only revert fields that STILL hold the values
            // this operation wrote — a concurrent legit update is never
            // overwritten.
            for (const [k, newV] of Object.entries(diverged)) {
              guard[k] = payload[k];
              if (oldDocValues[k] === undefined) un[k] = "";
              else { u.$set = u.$set || {}; u.$set[k] = oldDocValues[k]; }
            }
            if (Object.keys(un).length) u.$unset = un;
            await Model.updateOne(guard, u);
          }
        }

        // Restore user email/name if they diverge
        if (uNow && linkedUser) {
          const userDiverged =
            (emailChanging && uNow.email !== oldUserEmail) ||
            (payload.name !== undefined && uNow.name !== oldUserName);
          if (userDiverged) {
            const set = {};
            if (emailChanging) {
              if (oldUserEmail === undefined) set.$unset = { ...(set.$unset||{}), email: "" };
              else set.$set = { ...(set.$set||{}), email: oldUserEmail };
            }
            if (payload.name !== undefined) {
              set.$set = { ...(set.$set||{}), name: oldUserName };
            }
            // CAS: only revert if user still holds values we wrote
            const guard = { _id: linkedUser._id };
            if (emailChanging) guard.email = payload.email.toLowerCase();
            if (payload.name !== undefined) guard.name = payload.name;
            await User.updateOne(guard, set);
          }
        }

        // Verify restored state
        const [uVerify, dVerify] = await Promise.all([
          linkedUser ? User.findById(linkedUser._id) : null,
          Model.findById(docId),
        ]);
        const stillBad =
          (uVerify && emailChanging && uVerify.email !== oldUserEmail) ||
          (dVerify && Object.keys(payload).some((k) => {
            const cur = dVerify[k]; const orig = oldDocValues[k];
            return (orig == null ? cur != null : String(cur) !== String(orig));
          }));
        if (stillBad) {
          logCritical({
            stage,
            docId: docId.toString(),
            kind,
            userId: linkedUser ? linkedUser._id.toString() : null,
            original: { docEmail: oldDocValues.email, docName: oldDocValues.name, userEmail: oldUserEmail, userName: oldUserName },
          });
        }
      } catch (compErr) {
        logCritical({
          stage: `${stage}_compensation_failed`,
          docId: docId.toString(),
          kind,
          userId: linkedUser ? linkedUser._id.toString() : null,
          error: compErr.message,
        });
      }
      throw err;
    }
  }
};

module.exports = { syncAcademicIdentity, resolveLinkedUser };
