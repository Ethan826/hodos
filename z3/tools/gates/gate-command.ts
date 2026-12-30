/**
 * Runs a gate, prints any error it throws, and sets the exit code to 1 on
 * error. When the gate returns, the process keeps the code the gate set or
 * exits with 0 if the gate set none.
 *
 * On Windows, Node can crash while shutting down after an uncaught error.
 * The crash ends the process with status 3221226505. Catching the error
 * lets Node shut down with status 1.
 * https://github.com/nodejs/node/issues/56645
 */
export const runGateCommand = async (
  gate: () => void | Promise<void>,
): Promise<void> => {
  try {
    await gate();
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  }
};
