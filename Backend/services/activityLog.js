// FR-10 audit logging — fire-and-forget helper.
// Guarantees: (1) never throws into the business path, (2) failed writes
// produce a structured server warning, (3) callers pass an explicit
// metadata allowlist; a second-layer sanitizer strips anything sensitive
// that slips through (passwords, tokens, secrets, emails, phones, hashes).
const Activity = require("../models/Activity");

const BANNED_KEY = /pass|token|secret|apikey|api_key|jwt|hash|email|phone|temporary/i;
const MAX_META_CHARS = 2048;

const sanitizeValue = (v, depth) => {
  if (depth > 3) return undefined;
  if (v == null || typeof v === "number" || typeof v === "boolean") return v;
  if (typeof v === "string") return v.length > 200 ? v.slice(0, 200) : v;
  if (Array.isArray(v)) return v.slice(0, 20).map((x) => sanitizeValue(x, depth + 1));
  if (typeof v === "object") {
    const out = {};
    for (const [k, val] of Object.entries(v)) {
      if (BANNED_KEY.test(k)) continue;
      const s = sanitizeValue(val, depth + 1);
      if (s !== undefined) out[k] = s;
    }
    return out;
  }
  return undefined;
};

const sanitizeMetadata = (meta) => {
  try {
    const clean = sanitizeValue(meta && typeof meta === "object" ? meta : {}, 0) || {};
    const json = JSON.stringify(clean);
    return json.length <= MAX_META_CHARS ? clean : { truncated: true };
  } catch {
    return {};
  }
};

// audit({ actor, action, entityType, entityId, metadata })
// actor = req.user (Mongoose doc or plain { _id, role, name }).
// Call ONLY after the business operation has succeeded/committed.
const audit = ({ actor, action, entityType = "", entityId = "", metadata = {} }) => {
  try {
    const doc = {
      actorUserId: actor?._id,
      actorName: actor?.name || "",
      actorRole: actor?.role || "unknown",
      action: String(action || "unknown"),
      entityType: String(entityType || ""),
      entityId: String(entityId || ""),
      metadata: sanitizeMetadata(metadata),
    };
    if (!doc.actorUserId) {
      console.warn(JSON.stringify({ level: "warn", scope: "audit", msg: "audit skipped: missing actor", action: doc.action }));
      return;
    }
    Activity.create(doc).catch((err) => {
      console.warn(JSON.stringify({ level: "warn", scope: "audit", msg: "audit write failed", action: doc.action, error: err.message }));
    });
  } catch (err) {
    console.warn(JSON.stringify({ level: "warn", scope: "audit", msg: "audit call failed", error: err.message }));
  }
};

module.exports = { audit, sanitizeMetadata };
