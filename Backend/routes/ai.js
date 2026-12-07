const express = require("express");
const { protect } = require("../middleware/auth");
const {
  getLinkedStudent,
  getLinkedFaculty,
  getFacultyCourseIds,
} = require("../utils/roleAccess");
const {
  buildStudentErpContext,
  buildFacultyErpContext,
  buildAdminErpContext,
  detectIntents,
  resolveContextSignature,
} = require("../services/aiContext");
const { checkAiRateLimit } = require("../middleware/aiRateLimit");
const { erpContextCache } = require("../services/erpContextCache");
const { checkAiChatPolicy } = require("../services/aiChatPolicy");
const Document = require("../models/Document");
const { visibilityQuery } = require("../controllers/documentController");

const router = express.Router();

// All AI endpoints require a valid JWT — role/identity is resolved from the
// database user, NEVER from client-supplied fields.
router.use(protect);

// Internal Python AI service (FastAPI). Server-side only — never exposed to React.
const AI_SERVICE_URL = (process.env.AI_SERVICE_URL || "http://localhost:8000").replace(/\/$/, "");
const AI_TIMEOUT_MS = Number(process.env.AI_TIMEOUT_MS || 30000);
const HEALTH_TIMEOUT_MS = 5000;

// Shared secret authenticating Node -> Python calls. Server-side only;
// NEVER sent to or stored in the frontend.
const AI_INTERNAL_SECRET = process.env.AI_INTERNAL_SECRET || "";
const internalHeaders = () => ({
  "Content-Type": "application/json",
  "X-AI-Internal-Key": AI_INTERNAL_SECRET,
});

// Build the permission-scoped context from VERIFIED database records.
const buildUserContext = async (user) => {
  const ctx = {
    user_id: user._id.toString(),
    role: user.role,
    name: user.name,
    student_id: null,
    faculty_id: null,
    allowed_course_ids: [],
  };

  if (user.role === "student") {
    const student = await getLinkedStudent(user);
    ctx.student_id = student ? student._id.toString() : null;
  } else if (user.role === "faculty") {
    const faculty = await getLinkedFaculty(user);
    ctx.faculty_id = faculty ? faculty._id.toString() : null;
    ctx.allowed_course_ids = await getFacultyCourseIds(user);
  }
  // admin: no record scoping — full permitted context handled by AI service

  return ctx;
};

// Whitelist + clamp conversation history coming from the client.
const sanitizeHistory = (history) => {
  if (!Array.isArray(history)) return [];
  return history
    .slice(-20)
    .map((m) => ({
      role: m && m.role === "assistant" ? "assistant" : "user",
      content: String(m?.content || "").slice(0, 4000),
    }))
    .filter((m) => m.content.trim().length > 0);
};

// AI service connectivity check
router.get("/health", async (req, res) => {
  try {
    const r = await fetch(`${AI_SERVICE_URL}/health`, {
      signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
    });
    const data = await r.json().catch(() => ({}));
    res.status(200).json({
      success: true,
      aiService: r.ok ? "connected" : "unavailable",
      status: r.status,
      geminiConfigured: !!data.gemini_configured,
    });
  } catch (error) {
    res.status(200).json({
      success: true,
      aiService: "unreachable",
      message: "AI service is not running.",
    });
  }
});

// Chat proxy: JWT user -> verified UserContext -> Python AI service
router.post("/chat", async (req, res) => {
  try {
    const { message, history } = req.body || {};

    if (!message || typeof message !== "string" || !message.trim()) {
      return res.status(400).json({ success: false, message: "Message is required." });
    }
    if (message.length > 2000) {
      return res.status(400).json({ success: false, message: "Message is too long." });
    }

    // Deterministic result/marks access policy — runs BEFORE rate
    // limiting, ERP context building, caching and the AI-service proxy.
    // Individual student result/marks requests are refused here for
    // faculty/admin (and for students asking about anyone but their own
    // linked record), so no sensitive data is ever queried or sent to
    // Gemini. Applies to both assistant and knowledge modes.
    const policy = checkAiChatPolicy(req.user?.role, message.trim());
    if (policy.blocked) {
      return res.status(200).json({
        success: true,
        reply: policy.reply,
        sources: [],
        context_used: [],
        blocked: true,
      });
    }

    // Answer mode — resolved BEFORE rate limiting so assistant/knowledge
    // get independent quotas. Client hint only; anything else -> assistant.
    const mode = req.body?.mode === "knowledge" ? "knowledge" : "assistant";

    // Phase 3D M3: per-user rate limit — runs BEFORE buildUserContext,
    // document allowlist, ERP context builders and the Gemini proxy, so a
    // rejected request costs zero DB/Gemini work. Keyed on verified
    // req.user._id; fails closed if identity is missing.
    const rl = checkAiRateLimit(req.user?._id?.toString(), mode);
    if (!rl.allowed) {
      res.set("Retry-After", String(rl.retryAfterSec || 60));
      return res.status(429).json({
        success: false,
        message: "Too many AI requests. Please wait a moment and try again.",
        retryAfter: rl.retryAfterSec || 60,
      });
    }

    const userContext = await buildUserContext(req.user);

    // Phase 4B2/5: document-RAG allowlist — MongoDB-authoritative. Only
    // "ready" documents the requester may view are retrievable, and only
    // in knowledge mode. On any lookup failure the list stays empty = zero
    // document retrieval (fail closed). ERP-context chat is unaffected.
    if (mode === "knowledge") {
      userContext.document_scope = userContext.role;
      try {
        // Hard cap: max 1000 allowed IDs per chat request (~25KB payload).
        // Excess ready documents are excluded — fail-safe direction only;
        // never admits unauthorized docs. Matches Python schema max_length=1000.
        const allowedDocs = await Document.find({
          ...visibilityQuery(req.user),
          status: "ready",
        })
          .select("_id")
          .sort({ createdAt: -1 }) // deterministic: newest ready docs first
          .limit(1000)
          .lean();
        userContext.allowed_document_ids = allowedDocs.map((d) => d._id.toString());
      } catch (allowlistError) {
        console.error("Document allowlist lookup failed:", allowlistError.message);
        userContext.allowed_document_ids = [];
      }
    }

    // Phase 3A/3B/3C + Phase 5: permission-scoped ERP context — assistant
    // mode ONLY, and only when the question matches a real data intent.
    // "general" intent (programming/academic/general questions) gets no ERP
    // context at all — no DB queries, no "erp" provenance badge.
    // Knowledge mode is documents-only: no ERP context is ever injected.
    let erpContext = null;
    const intents = detectIntents(message.trim());
    const wantsErp = mode === "assistant" && intents.some((i) => i !== "general");
    if (wantsErp) {
      const contextBuilders = {
        student: buildStudentErpContext,
        faculty: buildFacultyErpContext,
        admin: buildAdminErpContext,
      };
      const contextBuilder = contextBuilders[userContext.role] || null;
      if (contextBuilder) {
        // Phase 3D M3: cache the serialized ERP context. The key is an
        // authoritative scope fingerprint (user id + role + intents +
        // faculty course IDs / student record version / admin flags),
        // resolved fresh on EVERY request — a scope change produces a
        // different key, so stale scoped data can never be served.
        // null signature (resolution failure) -> bypass cache entirely.
        const signature = await resolveContextSignature(
          req.user,
          message.trim()
        );
        if (signature) {
          const cached = erpContextCache.get(signature);
          if (cached !== undefined) erpContext = cached;
        }
        if (erpContext === null) {
          try {
            erpContext = await contextBuilder(req.user, message.trim());
            if (signature && typeof erpContext === "string") {
              erpContextCache.set(signature, erpContext);
            }
          } catch (contextError) {
            console.error("AI context build failed:", contextError.message);
            erpContext = null;
          }
        }
      }
    }

    let aiResponse;
    try {
      aiResponse = await fetch(`${AI_SERVICE_URL}/api/ai/chat`, {
        method: "POST",
        headers: internalHeaders(),
        body: JSON.stringify({
          message: message.trim(),
          history: sanitizeHistory(history),
          mode,
          user_context: userContext,
          erp_context: erpContext,
        }),
        signal: AbortSignal.timeout(AI_TIMEOUT_MS),
      });
    } catch (error) {
      const timedOut = error.name === "TimeoutError" || error.name === "AbortError";
      return res.status(502).json({
        success: false,
        message: timedOut
          ? "Campus AI took too long to respond. Please try again."
          : "Campus AI service is unreachable. Please try again later.",
      });
    }

    const data = await aiResponse.json().catch(() => ({}));

    if (!aiResponse.ok) {
      // Pass through meaningful upstream errors (e.g. 501 not-implemented, 422)
      return res.status(aiResponse.status === 422 ? 400 : 502).json({
        success: false,
        message: data.detail || data.message || "Campus AI returned an error.",
        upstreamStatus: aiResponse.status,
      });
    }

    res.status(200).json({ success: true, ...data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
