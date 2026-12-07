// Fake sidebar data for the thread-group browser tests and the fork's review renders.
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import {
  EnvironmentId,
  ProjectId,
  ProviderInstanceId,
  ThreadId,
  type ThreadGroup,
} from "@t3tools/contracts";

import { makeThreadFixture } from "../../../test-fixtures";
import type { Project } from "../../../types";

export const FIXTURE_ENVIRONMENT_ID = EnvironmentId.make("local");

function project(id: string, title: string): Project {
  return {
    id: ProjectId.make(id),
    environmentId: FIXTURE_ENVIRONMENT_ID,
    title,
    workspaceRoot: `/home/dev/src/${id}`,
    repositoryIdentity: null,
    defaultModelSelection: null,
    createdAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-11-01T00:00:00.000Z",
    scripts: [],
  };
}

export const FIXTURE_PROJECTS = [
  project("drover", "drover"),
  project("smp-lab", "smp-lab"),
  project("infra", "infra"),
] as const;

type FixtureState = "active" | "pinned" | "working" | "snoozed" | "settled";

interface FixtureThread {
  readonly title: string;
  readonly project: 0 | 1 | 2;
  readonly tags?: ReadonlyArray<string>;
  readonly state?: FixtureState;
  readonly branch?: string;
}

const FIXTURE_THREADS: ReadonlyArray<FixtureThread> = [
  { title: "Agent lead scoring v2", project: 0, tags: ["agent-leads"], state: "pinned" },
  { title: "Release checklist Dec", project: 0, state: "pinned" },
  { title: "Falco rule tuning for prod", project: 2, tags: ["falco", "infra"], state: "pinned" },
  {
    title: "Backfill lead owners from CRM",
    project: 0,
    tags: ["agent-leads"],
    state: "working",
    branch: "leads/backfill-owners",
  },
  {
    title: "Calibrate SMP sensor offsets",
    project: 1,
    tags: ["smp-calibration"],
    state: "working",
  },
  { title: "Lead routing by territory", project: 0, tags: ["agent-leads"], branch: "leads/route" },
  { title: "Dedupe inbound agent leads", project: 0, tags: ["agent-leads", "drover"] },
  { title: "Lead webhook retries", project: 0, tags: ["agent-leads"] },
  { title: "Drover dispatch queue rewrite", project: 0, tags: ["drover"], branch: "drover/queue" },
  { title: "Drover driver app crash on resume", project: 0, tags: ["drover"] },
  { title: "Drover ETA model refresh", project: 0, tags: ["drover", "smp-calibration"] },
  { title: "SMP drift report for Q4", project: 1, tags: ["smp-calibration"] },
  { title: "Thermal chamber run notes", project: 1, tags: ["smp-calibration"] },
  { title: "Rotate cluster TLS certs", project: 2, tags: ["infra"] },
  { title: "Falco alert noise from cron", project: 2, tags: ["falco"] },
  { title: "Terraform state cleanup", project: 2, tags: ["infra"], branch: "tf/state-mv" },
  { title: "Fix flaky login e2e test", project: 0 },
  { title: "Explore pgvector for search", project: 0 },
  { title: "Onboarding doc review", project: 0 },
  { title: "Lead enrichment vendor eval", project: 0, tags: ["agent-leads"], state: "snoozed" },
  { title: "Drover pricing experiment", project: 0, tags: ["drover"], state: "snoozed" },
  { title: "Upgrade Node to 26", project: 2, tags: ["infra"], state: "settled" },
  { title: "SMP firmware 4.2 rollout", project: 1, tags: ["smp-calibration"], state: "settled" },
  { title: "Old lead CSV import", project: 0, tags: ["agent-leads"], state: "settled" },
  { title: "Drover map tiles caching", project: 0, tags: ["drover"], state: "settled" },
];

const minutesAgo = (now: number, minutes: number) => new Date(now - minutes * 60_000).toISOString();

export function makeFixtureThreads(now: number): ReadonlyArray<EnvironmentThreadShell> {
  return FIXTURE_THREADS.map((entry, index) => {
    const base = makeThreadFixture({
      environmentId: FIXTURE_ENVIRONMENT_ID,
      id: ThreadId.make(`fixture-${index}`),
      projectId: FIXTURE_PROJECTS[entry.project].id,
      title: entry.title,
      branch: entry.branch ?? null,
    });
    const at = minutesAgo(now, 7 + index * 23);
    const state = entry.state ?? "active";
    return {
      ...base,
      createdAt: at,
      updatedAt: at,
      latestUserMessageAt: at,
      activeOrderKey: `a${String(index).padStart(3, "0")}`,
      source: { ...base.source, tags: entry.tags ?? [] },
      ...(state === "pinned" && {
        pinnedAt: at,
        pinOrderKey: `p${String(index).padStart(3, "0")}`,
      }),
      ...(state === "working" && {
        runtime: {
          status: "running" as const,
          activeRunId: null,
          providerInstanceId: ProviderInstanceId.make("codex"),
          providerName: "Codex",
          lastError: null,
          updatedAt: at,
        },
      }),
      ...(state === "snoozed" && {
        snoozedAt: at,
        snoozedUntil: new Date(now + (index + 1) * 3_600_000).toISOString(),
      }),
      ...(state === "settled" && { settledOverride: "settled" as const, settledAt: at }),
    } as EnvironmentThreadShell;
  });
}

export const FIXTURE_GROUPS: ReadonlyArray<ThreadGroup> = [
  { id: "g-agent-leads", name: "Agent leads", tags: ["agent-leads"], match: "any" },
  { id: "g-drover", name: "Drover", tags: ["drover"], match: "any" },
  { id: "g-smp", name: "SMP calibration", tags: ["smp-calibration"], match: "any" },
  { id: "g-ops", name: "Ops", tags: ["infra", "falco"], match: "any" },
];
