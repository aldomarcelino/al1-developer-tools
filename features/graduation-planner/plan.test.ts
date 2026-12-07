import assert from "node:assert/strict";
import test from "node:test";
import {
  buildRoadmap,
  calculate,
  defaults,
  isDate,
  readPlan,
  termAt,
  topological,
  validate,
  type Plan,
} from "./plan.ts";
import { routeEdges } from "./roadmap-layout.ts";

const today = "2026-12-07";
const example = (): Plan => ({
  version: 1,
  config: defaults(today, true),
  scenario: "fast",
  edits: {},
});

test("credit workloads share limits and place completion in the correct academic term", () => {
  const { config } = example();
  const fast = calculate(config, "fast");
  const light = calculate(config, "light");
  assert.equal(fast.percent, 67);
  assert.equal(fast.remaining, 48);
  assert.deepEqual(
    fast.terms.map(({ credits, limit }) => [credits, limit]),
    [
      [24, 24],
      [24, 24],
    ]
  );
  assert.deepEqual(
    light.terms.map(({ credits, limit }) => [credits, limit]),
    [
      [18, 24],
      [18, 24],
      [12, 24],
    ]
  );
  assert.equal(fast.completion?.semester, 7);
  assert.equal(light.completion?.semester, 8);
  assert.equal(light.completion?.year, 2027);
  assert.equal(light.completion?.term, 1);
  assert.equal(calculate({ ...config, total: 300, completed: 299 }, "fast").percent, 99);
});

test("zero-load semesters and target shortfalls use the applicable workload", () => {
  const { config } = example();
  config.target = 7;
  config.overrides = [
    { semester: 6, limit: 0 },
    { semester: 7, limit: 12 },
  ];
  const fast = calculate(config, "fast");
  const light = calculate(config, "light");
  assert.equal(fast.targetFeasible, false);
  assert.equal(fast.shortfall, 36);
  assert.deepEqual(
    fast.terms.map(({ credits }) => credits),
    [0, 12, 24, 12]
  );
  assert.deepEqual(
    light.terms.map(({ credits }) => credits),
    [0, 12, 18, 18]
  );
  assert.equal(validate(config), null);
});

test("academic dates clamp month ends and roll the academic year after term two", () => {
  const { config } = example();
  config.start = "2024-08-31";
  config.year = 2024;
  assert.equal(termAt(config, 1).start, "2025-02-28");
  assert.equal(termAt(config, 2).start, "2025-08-31");
  assert.equal(termAt(config, 2).year, 2025);
  assert.equal(isDate("2026-02-29"), false);
  assert.equal(isDate("2024-02-29"), true);
  assert.equal(isDate("9999-12-01"), false);
});

test("projected credits never satisfy registration or clearance requirements", () => {
  const plan = example();
  const graph = buildRoadmap(plan, today)!;
  assert.equal(graph.byId.get("minimum")?.status, "blocked");
  assert.deepEqual(graph.byId.get("registration")?.blockers, ["minimum"]);
  assert.equal(graph.byId.get("credits")?.status, "planned");
  assert.deepEqual(graph.byId.get("audit")?.blockers, ["credits"]);
  assert.equal(graph.next?.id, "topic");
  plan.config.completed = plan.config.total;
  const complete = buildRoadmap(plan, today)!;
  assert.equal(complete.byId.get("minimum")?.status, "done");
  assert.equal(complete.byId.get("credits")?.status, "done");
  assert.deepEqual(complete.byId.get("audit")?.blockers, []);
  assert.equal(complete.byId.get("ceremony")?.status, "confirm");
  assert.equal(complete.tasks.done, 0);
});

test("parallel and suggested edges do not enforce university rules", () => {
  const plan = example();
  plan.config.minimum = null;
  plan.config.approval = false;
  plan.config.seminar = false;
  const graph = buildRoadmap(plan, today)!;
  assert.equal(graph.byId.get("registration")?.status, "confirm");
  assert.equal(graph.byId.get("literature")?.start, graph.byId.get("supervisor")?.start);
  assert.equal(
    graph.edges.find(({ target }) => target === "literature")?.kind,
    "parallel"
  );
  assert.deepEqual(graph.byId.get("collection")?.blockers, []);
});

test("recorded completion preserves unresolved blockers and reports conflicts on locked dates", () => {
  const plan = example();
  plan.config.requirements = [
    { id: "course-ethics", gate: "collection", title: "Research ethics" },
    { id: "course-kkn", gate: "defense", title: "KKN" },
  ];
  plan.edits.collection = {
    status: "done",
    start: today,
    end: today,
    completedOn: today,
    notes: "Recorded",
  };
  plan.edits.registration = { status: "done" };
  const fast = buildRoadmap(plan, today)!;
  assert.equal(fast.byId.get("collection")?.status, "done");
  assert.equal(fast.byId.get("collection")?.inconsistent, true);
  assert.ok(fast.byId.get("collection")?.conflicts.includes("preparation"));
  assert.deepEqual(fast.byId.get("collection")?.blockers, ["approval", "course-ethics"]);
  assert.deepEqual(fast.byId.get("defense")?.blockers, ["course-kkn"]);
  assert.equal(fast.byId.get("registration")?.inconsistent, true);
  assert.equal(fast.byId.get("minimum")?.status, "blocked");
  const light = buildRoadmap({ ...plan, scenario: "light" }, today)!;
  assert.equal(light.byId.get("collection")?.start, today);
  assert.equal(light.byId.get("collection")?.locked, true);
  assert.equal(light.tasks.done, 2);
  const roundtrip = readPlan(JSON.stringify(plan))!;
  assert.equal(roundtrip.edits.collection.notes, "Recorded");
  assert.equal(roundtrip.edits.collection.completedOn, today);
});

test("journal acceptance is conditional and switching preserves shared work", () => {
  const plan = example();
  plan.edits.topic = { status: "done" };
  plan.edits.writing = { status: "done" };
  plan.config.pathway = "journal";
  plan.config.requirements = [
    { id: "course-defense", title: "Defense course", gate: "defense" },
  ];
  const journal = buildRoadmap(plan, today)!;
  assert.equal(journal.byId.get("topic")?.status, "done");
  assert.equal(journal.byId.get("manuscript")?.status, "planned");
  assert.equal(journal.byId.has("defense"), false);
  assert.equal(journal.byId.has("course-defense"), false);
  assert.equal(journal.byId.has("publication"), false);
  plan.config.acceptance = true;
  assert.ok(
    buildRoadmap(plan, today)?.byId.get("audit")?.blockers.includes("publication")
  );
  plan.config.pathway = "traditional";
  assert.equal(buildRoadmap(plan, today)?.byId.get("writing")?.status, "done");
  assert.ok(
    buildRoadmap(plan, today)?.byId.get("defense")?.blockers.includes("course-defense")
  );
});

test("custom branches reject cycles and stale references, and stay stable on status changes", () => {
  const plan = example();
  plan.config.pathway = "custom";
  plan.config.minimum = null;
  plan.config.custom = [
    { id: "task-a", title: "Design", days: 9, prerequisites: [] },
    { id: "task-b", title: "Research", days: 9, prerequisites: [] },
    { id: "task-c", title: "Build", days: 4, prerequisites: ["task-a", "task-b"] },
  ];
  assert.equal(validate(plan.config), null);
  const first = buildRoadmap(plan, today)!;
  assert.deepEqual(first.byId.get("task-c")?.blockers, ["task-a", "task-b"]);
  plan.edits["task-b"] = { status: "started" };
  const second = buildRoadmap(plan, today)!;
  const positions = (graph: typeof first) =>
    graph.layers.map(({ rows }) => rows.map((row) => row.map(({ id }) => id)));
  assert.deepEqual(positions(first), positions(second));
  plan.config.custom[0].prerequisites = ["task-c"];
  assert.equal(validate(plan.config), "cycleError");
  assert.equal(buildRoadmap(plan, today), null);
  plan.config.custom[0].prerequisites = ["task-missing"];
  assert.equal(validate(plan.config), "cycleError");
  assert.equal(topological(["a", "a"], []), null);
});

test("invalid or unsupported persisted data is not loaded", () => {
  const plan = example();
  assert.equal(readPlan("{"), null);
  assert.equal(readPlan(JSON.stringify({ ...plan, version: 2 })), null);
  plan.config.completed = 145;
  assert.equal(validate(plan.config), "creditsError");
  assert.equal(readPlan(JSON.stringify(plan)), null);
  plan.config.completed = 96;
  plan.edits.topic = { start: "2026-12-08", end: "2026-12-07" };
  assert.equal(readPlan(JSON.stringify(plan))?.edits.topic.start, undefined);
});

test("orthogonal routes skip hidden targets and bypass intervening node bands", () => {
  const boxes = new Map([
    ["top", { left: 100, right: 180, top: 10, bottom: 60 }],
    ["neighbor", { left: 190, right: 270, top: 10, bottom: 75 }],
    ["middle", { left: 100, right: 180, top: 90, bottom: 150 }],
    ["bottom", { left: 100, right: 180, top: 180, bottom: 240 }],
  ]);
  const routes = routeEdges(boxes, 400, [
    { source: "top", target: "middle", kind: "parallel" },
    { source: "top", target: "bottom", kind: "required" },
    { source: "bottom", target: "hidden", kind: "suggested" },
  ]);
  assert.deepEqual(
    routes.map(({ path }) => path),
    ["M140 60 V83 H140 V90", "M140 60 V83 H6 V165 H140 V180"]
  );
});

test("degree presets create valid editable examples and a professional project pathway", () => {
  for (const [degree, sampleTotal] of [
    ["s1", 144],
    ["s2", 36],
    ["s3", 42],
    ["profession", 24],
  ] as const) {
    const config = defaults(today, true, degree);
    assert.equal(config.degree, degree);
    assert.equal(config.total, sampleTotal);
    assert.equal(validate(config), null);
    assert.equal(
      readPlan(JSON.stringify({ ...example(), config }))?.config.degree,
      degree
    );
  }
  const config = defaults(today, false, "profession");
  const graph = buildRoadmap({ ...example(), config }, today)!;
  assert.equal(graph.next?.id, "practice");
  assert.equal(graph.byId.has("portfolio"), true);
  assert.deepEqual(graph.byId.get("defense")?.blockers, []);
});

test("saved plans without a degree retain their settings and progress as S1", () => {
  const plan = example();
  plan.edits.topic = { status: "done", notes: "Keep this" };
  const { degree: _degree, ...legacyConfig } = plan.config;
  const old = readPlan(JSON.stringify({ ...plan, config: legacyConfig }));
  assert.equal(old?.config.degree, "s1");
  assert.equal(old?.config.total, plan.config.total);
  assert.equal(old?.edits.topic.notes, "Keep this");
  assert.equal(
    readPlan(JSON.stringify({ ...plan, config: { ...legacyConfig, degree: "invalid" } })),
    null
  );
});
