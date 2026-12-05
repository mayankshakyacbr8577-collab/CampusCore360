// Shared test helpers. All Phase-1 tests run against a DEDICATED test
// database and REFUSE to run against anything else.
const path = require("path");
const Backend = path.join(__dirname, "..");

const TEST_DB_NAME = "campuscore360_test";
const TEST_URI = `mongodb://127.0.0.1:27017/${TEST_DB_NAME}`;

// Hard guard: tests may ONLY run when MONGO_URI explicitly targets the
// test database. Never fall back to the dev database.
const assertTestUri = () => {
  const uri = process.env.MONGO_URI || TEST_URI;
  const dbName = uri.split("/").pop().split("?")[0];
  if (dbName !== TEST_DB_NAME) {
    console.error(
      `REFUSING TO RUN: test database must be "${TEST_DB_NAME}" ` +
        `(got "${dbName}"). Set MONGO_URI accordingly.`
    );
    process.exit(2);
  }
  process.env.MONGO_URI = uri;
  return uri;
};

const results = [];
const check = (name, cond, extra = "") => {
  results.push([name, !!cond]);
  console.log(cond ? "PASS" : "FAIL", name, extra);
};

const finish = async (mongoose) => {
  const failed = results.filter(([, ok]) => !ok);
  console.log(`\n=== ${results.length - failed.length}/${results.length} passed ===`);
  if (mongoose) await mongoose.disconnect().catch(() => {});
  process.exit(failed.length ? 1 : 0);
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = { Backend, TEST_URI, TEST_DB_NAME, assertTestUri, check, finish, sleep, results };
