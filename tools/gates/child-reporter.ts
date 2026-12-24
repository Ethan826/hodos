import { AssertionError } from "node:assert";

/** Reports the actual exception kind before Node prints its diagnostic. */
const report = (error: Error) => {
  console.error(
    error instanceof AssertionError ? "child assertion" : "child exception",
  );
};

process.on("uncaughtExceptionMonitor", report);
