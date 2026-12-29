import { flow } from "../domain/flow.ts";
import type { Target } from "../domain/target.ts";
import { uploadSegment } from "../features/upload-segment.ts";
import { uploadSegmentFailure } from "../format/public-failure.ts";
import { toSafe } from "./safe-result.ts";

/** Adapts the common upload name check to this target's public result. */
export const safeUploadFor = <T extends Target>(target: T) =>
  flow(uploadSegment(target), toSafe(uploadSegmentFailure));
