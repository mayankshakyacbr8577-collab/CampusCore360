// Short-TTL in-memory cache for serialized ERP context strings
// (Phase 3D M3). Caches ONLY the context JSON built by aiContext.js —
// never Gemini replies, chat history, authorization decisions, or
// document allowlists.
//
// Keys MUST be authoritative scope fingerprints produced by
// aiContext.resolveContextSignature (user id + role + intents +
// role-specific scope such as faculty course IDs / student record id).
// A cache entry can therefore never be served to a different user or a
// different data scope.
//
// In-memory: per-instance only. Multi-instance deployments get independent
// caches (more misses, never wrong data). TTL is the final staleness
// boundary — ERP writes do not actively invalidate (documented trade-off).

const DEFAULT_TTL_MS = Number(process.env.AI_ERP_CONTEXT_TTL_MS || 30000);
const MAX_ENTRIES = 500;

const createTtlCache = ({ ttlMs = DEFAULT_TTL_MS, maxEntries = MAX_ENTRIES } = {}) => {
  const store = new Map(); // key -> { value, expiresAt }

  const sweep = (now) => {
    for (const [k, v] of store) if (v.expiresAt <= now) store.delete(k);
  };

  return {
    get(key) {
      const e = store.get(key);
      if (!e) return undefined;
      if (e.expiresAt <= Date.now()) {
        store.delete(key);
        return undefined;
      }
      return e.value;
    },

    set(key, value) {
      if (store.size >= maxEntries) {
        sweep(Date.now());
        if (store.size >= maxEntries) {
          // Evict oldest-inserted entries (Map preserves insertion order).
          const excess = store.size - maxEntries + 1;
          let i = 0;
          for (const k of store.keys()) {
            store.delete(k);
            if (++i >= excess) break;
          }
        }
      }
      store.set(key, { value, expiresAt: Date.now() + ttlMs });
    },

    // Remove every entry belonging to one user. Keys embed the user id as
    // the first segment ("<userId>|<role>|<scope...>").
    invalidateUser(userId) {
      const prefix = `${userId}|`;
      for (const k of store.keys()) if (k.startsWith(prefix)) store.delete(k);
    },

    clear() {
      store.clear();
    },

    get size() {
      return store.size;
    },
  };
};

// Shared instance used by the AI route.
const erpContextCache = createTtlCache();

module.exports = { createTtlCache, erpContextCache, DEFAULT_TTL_MS };
