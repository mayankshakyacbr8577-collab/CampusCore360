const User = require("../models/User");
const Student = require("../models/Student");
const Faculty = require("../models/Faculty");
const { generateTempPassword } = require("../utils/password");
const bcrypt = require("bcryptjs");

// Provisioning protocol for linking an academic record (Student/Faculty)
// to a login User account.
//
// IMPORTANT OWNERSHIP RULES:
//   - provisionUserForRecord() receives an ALREADY-PERSISTED academic doc.
//     It NEVER deletes that doc — academic-record cleanup is the caller's
//     responsibility (provisionNewRecord deletes only the doc it created).
//   - It only cleans up resources it owns: a User it created (Case A) or a
//     linkedRecord claim it won (Case B). Existing Users' credentials,
//     tokenVersion, mustChangePassword, isActive and all other fields are
//     never modified or deleted.
//   - doc.userId is never silently overwritten. If it already points to a
//     different User, or forms a one-sided inconsistent link, provisioning
//     rejects with 409 link_conflict for explicit reconciliation.
//
// Case A — no User exists for the record's email:
//   create a NEW User (bcrypt-hashed temp password, mustChangePassword=true,
//   tokenVersion=0, linkedRecord claim), then set doc.userId.
//   Temp password is returned to the caller exactly once.
//
// Case B — a User already exists for the email:
//   same role + unclaimed -> atomic CAS claim via linkedRecord, link doc.userId.
//   Password, tokenVersion, mustChangePassword and isActive are NEVER touched.
//   A temp password is never generated for existing accounts.
//
// Rollback: on failure, each cleanup runs in its OWN try/catch so one failure
// cannot skip the other. Cleanups are guarded by _id + linkedRecord predicates
// so a concurrent request's data is never undone.
//
// TRANSACTIONS: this service NEVER starts, commits, or aborts transactions —
// ownership stays with the caller. If opts.session is inside an active
// transaction (session.inTransaction() === true), compensating cleanup is
// skipped entirely: the transaction owner will abort and roll back all
// writes. On standalone MongoDB (or a session with no active transaction),
// compensating cleanup runs, using the supplied session for its operations
// so cleanup stays on the same causal connection.

class ProvisioningError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const isDuplicateKey = (err) => err && err.code === 11000;

// True only when the caller supplied a session that is inside an ACTIVE
// transaction. Mongoose ClientSession exposes inTransaction(); guard the
// call so plain/mock sessions can't crash the check.
const isInTransaction = (session) =>
  !!(
    session &&
    typeof session.inTransaction === "function" &&
    session.inTransaction()
  );

// Apply a session to a Mongoose query/options object when present.
const withSession = (query, session) => (session ? query.session(session) : query);

// Log a critical rollback failure with enough identifiers for
// scripts/reconcile-links.js to detect and repair the incomplete state.
const logRollbackFailure = (scope, ids, err) => {
  console.error(
    `[CRITICAL] provisioning ${scope}-cleanup failed ` +
      `user=${ids.userId || "n/a"} doc=${ids.docId || "n/a"} ` +
      `err=${err && err.message}`
  );
};

// Case A: delete ONLY the User created by this request, and only while its
// linkedRecord still points at our doc AND kind (guards against concurrent
// claims or partial writes). Never touches any other User.
// Skipped entirely inside an active transaction — the owner rolls back.
const cleanupCreatedUser = async (createdUser, kind, docId, session, inTx) => {
  if (inTx) return;
  if (!createdUser || !docId) return;
  try {
    const q = User.deleteOne({
      _id: createdUser._id,
      "linkedRecord.kind": kind,
      "linkedRecord.id": docId,
    });
    await (session ? q.session(session) : q);
  } catch (err) {
    logRollbackFailure("user", { userId: createdUser._id, docId }, err);
  }
};

// Case B: release ONLY our own claim — the predicate requires the exact
// User _id plus the kind+id we set, so a concurrent winner's claim can
// never be undone. Only linkedRecord.{kind,id} are reset to null; password,
// tokenVersion, mustChangePassword, isActive and all other fields are
// never touched. Skipped entirely inside an active transaction.
const cleanupClaimedUser = async (claimedUser, kind, docId, session, inTx) => {
  if (inTx) return;
  if (!claimedUser || !docId) return;
  try {
    const q = User.updateOne(
      {
        _id: claimedUser._id,
        "linkedRecord.kind": kind,
        "linkedRecord.id": docId,
      },
      { $set: { "linkedRecord.kind": null, "linkedRecord.id": null } }
    );
    await (session ? q.session(session) : q);
  } catch (err) {
    logRollbackFailure("user", { userId: claimedUser._id, docId }, err);
  }
};

// Guard: doc.userId must be null/unset or already equal the intended User.
// Any other value means a conflicting or one-sided link — reject for
// explicit reconciliation instead of silently overwriting.
const assertDocLinkCompatible = (doc, intendedUserId) => {
  if (!doc.userId) return; // null or missing — safe to link
  if (intendedUserId && doc.userId.equals(intendedUserId)) return; // already agrees
  throw new ProvisioningError(
    409,
    "link_conflict",
    "Academic record is already linked to a different user account"
  );
};

// Cross-collection guard: verify NO OTHER Student or Faculty record already
// references this User via userId. The per-collection partial unique indexes
// cannot detect a Student+Faculty pair sharing one User, and legacy data may
// contain one-sided links — an ambiguous relationship must be rejected for
// reconciliation, never silently repaired.
const assertNoOtherUserReference = async (user, doc, kind, session) => {
  // Exclude doc._id ONLY in its own collection — MongoDB _ids can coincide
  // across collections, so excluding it everywhere could hide a real
  // cross-collection reference to the same User.
  const [studentRef, facultyRef] = await Promise.all([
    withSession(
      Student.exists(
        kind === "student"
          ? { userId: user._id, _id: { $ne: doc._id } }
          : { userId: user._id }
      ),
      session
    ),
    withSession(
      Faculty.exists(
        kind === "faculty"
          ? { userId: user._id, _id: { $ne: doc._id } }
          : { userId: user._id }
      ),
      session
    ),
  ]);
  if (studentRef || facultyRef) {
    throw new ProvisioningError(
      409,
      "link_conflict",
      "Account is referenced by another academic record and requires reconciliation"
    );
  }
};

// Set doc.userId via a CONDITIONAL update so a concurrent writer cannot be
// overwritten between check and write. Matches only when userId is still
// null/missing or already equals the intended value.
const linkDocUserId = async (Model, doc, userId, session) => {
  const filter = {
    _id: doc._id,
    $or: [{ userId: null }, { userId }, { userId: { $exists: false } }],
  };
  const q = Model.updateOne(filter, { $set: { userId } });
  const res = await (session ? q.session(session) : q);
  if (!res || res.matchedCount === 0) {
    throw new ProvisioningError(
      409,
      "link_conflict",
      "Academic record link changed concurrently — retry provisioning"
    );
  }
  doc.userId = userId; // keep the in-memory doc consistent for callers
};

// Provision (or link) a login account for an already-persisted academic doc.
//
// @param {mongoose.Model} Model  Student or Faculty model
// @param {object}         doc    persisted academic document (has _id)
// @param {string}         role   "student" | "faculty" (User.role value)
// @param {string}         kind   "student" | "faculty" (linkedRecord.kind)
// @param {object}         [opts] { session } optional mongoose session
// @returns {Promise<{doc, user, accountCreated, temporaryPassword|null, linkedExisting}>}
const provisionUserForRecord = async (Model, doc, role, kind, opts = {}) => {
  const { session } = opts;
  const inTx = isInTransaction(session);
  const email = doc.email && doc.email.toLowerCase();
  if (!email) {
    throw new ProvisioningError(400, "missing_email", "Record has no email; cannot provision login");
  }
  if (!doc._id) {
    throw new ProvisioningError(400, "unsaved_doc", "Academic record must be persisted before provisioning");
  }
  // role and kind must be identical and one of the two supported values —
  // checked before ANY database write or User creation.
  if (role !== kind || (kind !== "student" && kind !== "faculty")) {
    throw new ProvisioningError(
      400,
      "invalid_role_kind",
      "role and kind must match and be 'student' or 'faculty'"
    );
  }

  let user;
  try {
    user = await withSession(User.findOne({ email }), session);
  } catch (err) {
    throw new ProvisioningError(500, "lookup_failed", "Failed to look up user account");
  }

  if (user) {
    // ---------- Case B: existing User ----------
    if (user.role !== role) {
      throw new ProvisioningError(
        409,
        "role_conflict",
        `A ${user.role} account already exists for this email`
      );
    }

    // doc.userId must be unset or already point to THIS user — anything
    // else is a conflicting/one-sided link and must not be overwritten.
    assertDocLinkCompatible(doc, user._id);

    // Fully consistent two-sided link -> idempotent, no writes needed
    if (
      user.linkedRecord &&
      user.linkedRecord.kind === kind &&
      user.linkedRecord.id &&
      user.linkedRecord.id.equals(doc._id) &&
      doc.userId &&
      doc.userId.equals(user._id)
    ) {
      // Even a fully consistent link must not coexist with ANOTHER record
      // referencing the same User — reject ambiguous relationships.
      await assertNoOtherUserReference(user, doc, kind, session);
      return { doc, user, accountCreated: false, temporaryPassword: null, linkedExisting: true };
    }

    // User already claimed by a DIFFERENT record -> conflict.
    // (doc.userId pointing here while linkedRecord points elsewhere is an
    // inconsistent one-sided state — reject rather than repair.)
    if (user.linkedRecord && user.linkedRecord.kind != null) {
      throw new ProvisioningError(
        409,
        "already_linked",
        "This account is already linked to another record"
      );
    }

    // Before claiming an unclaimed User, verify no OTHER academic record
    // (either collection) already references it — otherwise the claim would
    // silently pick a winner among ambiguous legacy links.
    await assertNoOtherUserReference(user, doc, kind, session);

    // Unclaimed user (kind null, or legacy doc with linkedRecord absent).
    // If doc.userId already equals user._id this completes a legacy
    // one-sided link safely; otherwise it establishes the link.
    const claimFilter = { _id: user._id, "linkedRecord.kind": null };
    const claimUpdate = { $set: { linkedRecord: { kind, id: doc._id } } };
    let claimed;
    try {
      claimed = session
        ? await User.findOneAndUpdate(claimFilter, claimUpdate, { returnDocument: "after", session })
        : await User.findOneAndUpdate(claimFilter, claimUpdate, { returnDocument: "after" });
    } catch (err) {
      if (isDuplicateKey(err)) {
        throw new ProvisioningError(409, "claim_conflict", "Account claim conflicted with a concurrent request");
      }
      throw err;
    }
    if (!claimed) {
      throw new ProvisioningError(409, "claim_conflict", "Account was claimed by a concurrent request");
    }

    // Link the academic doc via conditional update; on failure release
    // ONLY our claim. The doc itself is NEVER deleted here.
    try {
      await linkDocUserId(Model, doc, claimed._id, session);
      return { doc, user: claimed, accountCreated: false, temporaryPassword: null, linkedExisting: true };
    } catch (err) {
      await cleanupClaimedUser(claimed, kind, doc._id, session, inTx);
      throw err;
    }
  }

  // ---------- Case A: brand-new User ----------
  // Any existing doc.userId is a one-sided/inconsistent link — reject.
  assertDocLinkCompatible(doc, null);

  const temporaryPassword = generateTempPassword();
  const hashedPassword = await bcrypt.hash(temporaryPassword, 10);

  let createdUser;
  try {
    const userData = {
      name: doc.name,
      email,
      password: hashedPassword,
      role,
      tokenVersion: 0,
      mustChangePassword: true,
      isActive: true,
      linkedRecord: { kind, id: doc._id },
    };
    createdUser = session
      ? await User.create([userData], { session }).then((r) => r[0])
      : await User.create(userData);
  } catch (err) {
    if (isDuplicateKey(err)) {
      // Another request created the User between our lookup and create.
      // The academic doc is untouched — the caller decides its fate.
      throw new ProvisioningError(
        409,
        "email_conflict",
        "A user account with this email was created concurrently"
      );
    }
    throw err;
  }

  // Link the academic doc via conditional update; on failure remove ONLY
  // the User we created. The doc itself is NEVER deleted here.
  try {
    await linkDocUserId(Model, doc, createdUser._id, session);
    return {
      doc,
      user: createdUser,
      accountCreated: true,
      temporaryPassword,
      linkedExisting: false,
    };
  } catch (err) {
    await cleanupCreatedUser(createdUser, kind, doc._id, session, inTx);
    throw err;
  }
};

// Orchestrates provisioning for a NEW academic record:
//   1. create the academic document,
//   2. provision/link the User account via provisionUserForRecord,
//   3. on success return the result,
//   4. on failure delete ONLY the academic document created by THIS call —
//      unless an active transaction exists, in which case the owner aborts
//      and rolls back; compensating cleanup is skipped to avoid writes
//      outside the transaction.
// provisionUserForRecord independently cleans up any User/claim it owns.
const provisionNewRecord = async (Model, data, role, kind, opts = {}) => {
  const { session } = opts;
  const inTx = isInTransaction(session);
  let doc = null;

  try {
    doc = session
      ? await Model.create([data], { session }).then((r) => r[0])
      : await Model.create(data);

    return await provisionUserForRecord(Model, doc, role, kind, opts);
  } catch (err) {
    // Delete ONLY the academic doc created by this invocation — and only
    // when no active transaction will roll it back. provisionUserForRecord
    // has already cleaned up its own User/claim (or skipped cleanup inside
    // a transaction, where the abort handles everything).
    if (doc && !inTx) {
      try {
        const q = Model.deleteOne({ _id: doc._id });
        await (session ? q.session(session) : q);
      } catch (cleanupErr) {
        logRollbackFailure("doc", { docId: doc._id }, cleanupErr);
      }
    }
    if (err instanceof ProvisioningError) throw err;
    if (isDuplicateKey(err)) {
      throw new ProvisioningError(409, "conflict", "Duplicate key conflict during provisioning");
    }
    throw err;
  }
};

module.exports = {
  provisionUserForRecord,
  provisionNewRecord,
  ProvisioningError,
};
