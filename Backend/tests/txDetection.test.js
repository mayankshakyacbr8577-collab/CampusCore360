// Phase-1 test: detectTransactionSupport — topology/capability detection
// via `hello` (least-privilege). Mock conn objects; no DB required.
const { check, finish, Backend } = require("./helpers");
const { detectTransactionSupport } = require(require("path").join(Backend, "config", "db.js"));

// Build a fake mongoose connection whose admin().command({hello:1})
// returns the given response or throws.
const fakeConn = (helloResponse, failTimes = 0) => {
  let calls = 0;
  return {
    connection: {
      db: {
        admin: () => ({
          command: async (cmd) => {
            calls++;
            if (cmd.hello === 1) {
              if (calls <= failTimes) throw new Error("not yet primary / transient");
              if (helloResponse instanceof Error) throw helloResponse;
              return helloResponse;
            }
            throw new Error("unexpected command " + JSON.stringify(cmd));
          },
        }),
      },
    },
    _calls: () => calls,
  };
};

const RS_HELLO = {
  isWritablePrimary: true, setName: "rs0", hosts: ["a:27017"],
  logicalSessionTimeoutMinutes: 30, maxWireVersion: 25,
};
const STANDALONE_HELLO = {
  isWritablePrimary: true, hosts: [],
  logicalSessionTimeoutMinutes: 30, maxWireVersion: 25,
};
const ATLAS_HELLO = { ...RS_HELLO, setName: "atlas-xyz-shard-0" };
const MONGOS_HELLO = {
  msg: "isdbgrid", isdbgrid: true,
  logicalSessionTimeoutMinutes: 30, maxWireVersion: 25,
};

(async () => {
  // Standalone -> false
  check("standalone -> false", (await detectTransactionSupport(fakeConn(STANDALONE_HELLO))) === false);

  // Replica set primary -> true
  check("replica set -> true", (await detectTransactionSupport(fakeConn(RS_HELLO))) === true);

  // Replica set secondary -> true (setName present regardless of role)
  check("replica set secondary -> true", (await detectTransactionSupport(fakeConn({ ...RS_HELLO, isWritablePrimary: false, secondary: true }))) === true);

  // Atlas -> true
  check("atlas -> true", (await detectTransactionSupport(fakeConn(ATLAS_HELLO))) === true);

  // Mongos/sharded -> true
  check("mongos -> true", (await detectTransactionSupport(fakeConn(MONGOS_HELLO))) === true);

  // RS without session support -> false (transactions impossible)
  check("RS no sessions -> false", (await detectTransactionSupport(fakeConn({ setName: "rs0", isWritablePrimary: true }))) === false);

  // Command always fails (e.g. network/privilege catastrophe) -> false after retries
  const failConn = fakeConn(new Error("Unauthorized"), 99);
  check("persistent failure -> false", (await detectTransactionSupport(failConn)) === false);
  check("persistent failure retried 5x", failConn._calls() === 5, `calls=${failConn._calls()}`);

  // Transient failure then success -> true (election window)
  const flaky = fakeConn(RS_HELLO, 2);
  check("transient failure recovered -> true", (await detectTransactionSupport(flaky)) === true);
  check("transient retried", flaky._calls() === 3, `calls=${flaky._calls()}`);

  // Least-privilege proof: hello succeeds where replSetGetStatus would 401.
  // Simulate a user whose ONLY allowed command is hello — replSetGetStatus
  // throws Unauthorized but hello returns RS topology.
  const leastPriv = {
    connection: {
      db: {
        admin: () => ({
          command: async (cmd) => {
            if (cmd.hello === 1) return RS_HELLO;
            if (cmd.replSetGetStatus === 1) {
              const e = new Error("not authorized on admin to execute command");
              e.code = 13; throw e;
            }
            throw new Error("denied");
          },
        }),
      },
    },
  };
  check("least-privilege user on RS -> true (no false negative)", (await detectTransactionSupport(leastPriv)) === true);

  await finish(null);
})().catch((e) => { console.error(e); process.exit(2); });
