// Phase-1 test runner — executes every suite against the isolated
// campuscore360_test database. Refuses non-test DBs via helpers.assertTestUri.
const { execFileSync } = require("child_process");
const path = require("path");

const SUITES = [
  "middleware.test.js",
  "txDetection.test.js",
  "authFlow.test.js",
  "lifecycle.test.js",
  "aiContext.test.js",
  "aiResultPolicy.test.js",
  "aiRateLimit.test.js",
  "reportFilters.test.js",
  "authRateLimit.test.js",
  "activityLog.test.js",
  "notifications.test.js",
  "notificationRetention.test.js",
  "academicAlerts.test.js",
  "profileSync.test.js",
  "courseAssignment.test.js",
  "lastAdmin.test.js",
  "recoveryCli.test.js",
];

// Defaults to the isolated test DB on the standalone instance; override
// MONGO_URI to point at a replica-set test deployment (e.g. port 27018)
// to exercise the transaction path.
const TEST_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/campuscore360_test";

let failed = 0;
for (const suite of SUITES) {
  console.log(`\n########## ${suite} ##########`);
  try {
    execFileSync("node", [path.join(__dirname, suite)], {
      env: { ...process.env, MONGO_URI: TEST_URI },
      stdio: "inherit",
    });
  } catch (e) {
    failed++;
    console.log(`SUITE FAILED: ${suite} (exit ${e.status})`);
  }
}

console.log(`\n===== ${SUITES.length - failed}/${SUITES.length} suites passed =====`);
process.exit(failed ? 1 : 0);
