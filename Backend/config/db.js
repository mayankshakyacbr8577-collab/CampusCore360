const mongoose = require("mongoose");

// Detects whether the connected deployment supports multi-document
// transactions (replica set member, mongos, or MongoDB Atlas).
// Standalone mongod does not.
// Result is cached on the mongoose connection for reuse by services that
// need to choose between withTransaction and compensating rollback.
//
// PRIVILEGE MODEL: the `hello` command is runnable by ANY authenticated
// MongoDB user — no admin/monitoring role required. It reports topology
// (setName for replica-set members, msg:"isdbgrid" for mongos) and
// logicalSessionTimeoutMinutes (sessions are a prerequisite for
// transactions). The previous implementation used replSetGetStatus,
// which requires elevated privileges and produced false "standalone"
// negatives for least-privilege application users on replica sets.
const detectTransactionSupport = async (conn) => {
  // Retry: immediately after connect() a replica set may still be
  // electing a primary, making `hello` transiently fail or report
  // incomplete topology. A false negative would silently downgrade to
  // the weaker compensating-rollback path.
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const hello = await conn.connection.db.admin().command({ hello: 1 });
      const isReplicaSetMember =
        typeof hello.setName === "string" && hello.setName.length > 0;
      const isMongos = hello.msg === "isdbgrid";
      const sessionsSupported =
        typeof hello.logicalSessionTimeoutMinutes === "number";
      return (isReplicaSetMember || isMongos) && sessionsSupported;
    } catch (err) {
      if (attempt < 4) {
        await new Promise((r) => setTimeout(r, 500));
      }
    }
  }
  // Command failure after retries, standalone mongod, or a deployment
  // without session support -> safely fall back to compensating rollback
  return false;
};

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(
      process.env.MONGO_URI || "mongodb://127.0.0.1:27017/campuscore360"
    );

    conn.transactionsSupported = await detectTransactionSupport(conn);
    console.log(
      `MongoDB Connected: ${conn.connection.host}` +
        ` (transactions: ${conn.transactionsSupported ? "supported" : "unavailable - standalone"})`
    );
  } catch (error) {
    console.error(`MongoDB Connection Error: ${error.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
module.exports.detectTransactionSupport = detectTransactionSupport;
