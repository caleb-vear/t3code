import type { EnvironmentServerConfig } from "@t3tools/client-runtime/connection";
import { compareSemverVersions } from "@t3tools/shared/semver";

// Servers have no tag capability flag; `thread.tag.set` ships with the 0.1.13 line this fork
// tracks, so an older server hides tag editing instead of rejecting the command. The prerelease
// suffix lets 0.1.13 nightlies through.
const MIN_THREAD_TAG_SERVER_VERSION = "0.1.13-0";

export function serverSupportsThreadTags(config: EnvironmentServerConfig | undefined): boolean {
  if (config === undefined) return false;
  return (
    compareSemverVersions(config.environment.serverVersion, MIN_THREAD_TAG_SERVER_VERSION) >= 0
  );
}
