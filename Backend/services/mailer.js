const nodemailer = require("nodemailer");

// SMTP is optional in development: when SMTP_HOST is not configured the
// reset link is printed to the server console instead of being emailed.
const isSmtpConfigured = () =>
  Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

const getFrontendUrl = () =>
  (process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/$/, "");

let transporter = null;
const getTransporter = () => {
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT || 587);
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      // 465 = implicit TLS; 587/25 = STARTTLS (secure must stay false)
      secure: port === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }
  return transporter;
};

// Called once at server startup — logs whether SMTP auth/connection works.
const verifyTransporter = async () => {
  if (!isSmtpConfigured()) {
    console.warn(
      "[mailer] SMTP not configured (SMTP_HOST/SMTP_USER/SMTP_PASS missing) — " +
        "password reset links will be printed to this console instead of emailed."
    );
    return false;
  }
  try {
    await getTransporter().verify();
    console.log(`[mailer] SMTP ready (${process.env.SMTP_HOST}:${process.env.SMTP_PORT || 587})`);
    return true;
  } catch (err) {
    console.error(
      `[mailer] SMTP verification FAILED for ${process.env.SMTP_HOST}: ${err.message}`
    );
    return false;
  }
};

const sendPasswordResetEmail = async ({ to, resetUrl, userName }) => {
  const name = userName || "there";
  const expiresNote = "This link expires in 30 minutes.";
  const subject = "Reset your CampusCore360 password";

  const text = [
    `Hi ${name},`,
    "",
    "We received a request to reset your CampusCore360 password.",
    "Click the link below to choose a new password.",
    "",
    resetUrl,
    "",
    expiresNote,
    "If you did not request this, you can ignore this email.",
    "",
    "— CampusCore360",
  ].join("\n");

  const html = `
  <div style="margin:0;padding:24px;background:#f4f5fb;font-family:Arial,Helvetica,sans-serif">
    <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e4e6f0">
      <div style="background:#16224d;padding:24px 32px">
        <span style="color:#ffffff;font-size:20px;font-weight:700;letter-spacing:0.5px">CampusCore<span style="color:#d4af37">360</span></span>
      </div>
      <div style="padding:32px">
        <h2 style="margin:0 0 12px;color:#16224d;font-size:20px">Reset your password</h2>
        <p style="margin:0 0 8px;color:#3a3f55;font-size:14px">Hi ${name},</p>
        <p style="margin:0 0 24px;color:#3a3f55;font-size:14px">
          We received a request to reset your CampusCore360 password. Click the button below to choose a new password.
        </p>
        <p style="margin:0 0 24px;text-align:center">
          <a href="${resetUrl}" style="background:#2f4bd7;color:#ffffff;padding:13px 32px;border-radius:8px;text-decoration:none;display:inline-block;font-size:15px;font-weight:600">Reset Password</a>
        </p>
        <p style="margin:0 0 8px;color:#8a8fa8;font-size:13px">${expiresNote}</p>
        <p style="margin:0;color:#8a8fa8;font-size:13px">
          If you did not request this, you can ignore this email.<br>
          <span style="color:#b9bdd4">${resetUrl}</span>
        </p>
      </div>
      <div style="background:#f8f9fd;padding:16px 32px;border-top:1px solid #e4e6f0">
        <p style="margin:0;color:#8a8fa8;font-size:12px">© 2026 CampusCore360 — Intelligent Campus ERP</p>
      </div>
    </div>
  </div>`;

  if (!isSmtpConfigured()) {
    // Dev-only fallback so the flow can be tested without an SMTP server.
    // (The raw token inside resetUrl is only ever printed here.)
    console.warn("[mailer] SMTP not configured, email not sent.");
    console.log(`[mailer] Dev reset link for ${to}: ${resetUrl}`);
    return { delivered: false };
  }

  try {
    const info = await getTransporter().sendMail({
      from: process.env.MAIL_FROM || process.env.SMTP_USER,
      to,
      subject,
      text,
      html,
    });
    console.log(`[mailer] Password reset email sent to ${to} (messageId: ${info.messageId})`);
    return { delivered: true };
  } catch (err) {
    // Log the real failure server-side; caller still returns the generic
    // response so user enumeration stays impossible.
    console.error(
      `[mailer] Failed to send password reset email to ${to}: ${err.message} (code: ${err.code || "n/a"})`
    );
    throw err;
  }
};

module.exports = {
  sendPasswordResetEmail,
  isSmtpConfigured,
  verifyTransporter,
  getFrontendUrl,
};
