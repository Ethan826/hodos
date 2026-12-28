import { routeFailureMessage } from "../../format/route-failure-message.ts";
import { dataOrThrowAs } from "../throwing.ts";

/**
 * Gives the data of a route's result, or throws a plain `Error` whose `cause`
 * is the failure. The message has its codes, those inside it included.
 */
export const routeDataOrThrow =
  /* @__PURE__ */ dataOrThrowAs(routeFailureMessage);
