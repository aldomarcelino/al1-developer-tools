export type Pathway = "traditional" | "journal" | "custom";
export const degrees = ["s1", "s2", "s3", "profession"] as const;
export type Degree = (typeof degrees)[number];

export const degreePresets: Record<
  Degree,
  { total: number; limit: number; light: number; pathway: Pathway }
> = {
  s1: { total: 144, limit: 24, light: 18, pathway: "traditional" },
  s2: { total: 36, limit: 12, light: 9, pathway: "traditional" },
  s3: { total: 42, limit: 12, light: 9, pathway: "traditional" },
  profession: { total: 24, limit: 12, light: 9, pathway: "custom" },
};
export type Scenario = "fast" | "light";
export type RecordedStatus = "idle" | "started" | "done";
export type Status = RecordedStatus | "planned" | "blocked" | "overdue" | "confirm";
export type Gate = "registration" | "collection" | "defense" | "audit";
export type Requirement = { id: string; title: string; gate: Gate };
export type CustomTask = {
  id: string;
  title: string;
  days: number;
  prerequisites: string[];
};
export type Config = {
  degree: Degree;
  completed: number;
  total: number;
  semester: number;
  year: number;
  term: 1 | 2;
  start: string;
  limit: number;
  light: number;
  target: number | null;
  defenseTarget: string;
  minimum: number | null;
  seminar: boolean;
  approval: boolean;
  acceptance: boolean;
  pathway: Pathway;
  requirements: Requirement[];
  overrides: { semester: number; limit: number }[];
  custom: CustomTask[];
};
export type Edit = {
  status?: RecordedStatus;
  completedOn?: string;
  start?: string;
  end?: string;
  notes?: string;
};
export type Plan = {
  version: 1;
  config: Config;
  scenario: Scenario;
  edits: Record<string, Edit>;
};
export type Term = {
  semester: number;
  year: number;
  term: number;
  start: string;
  limit: number;
  credits: number;
};
export type NodeType =
  | "start"
  | "semester"
  | "requirement"
  | "thesis"
  | "parallel"
  | "blocker"
  | "decision"
  | "final";
export type RoadNode = {
  id: string;
  type: NodeType;
  semester: number;
  status: Status;
  actionable: boolean;
  thesis?: boolean;
  title?: string;
  term?: Term;
  start?: string;
  end?: string;
  locked?: boolean;
  blockers: string[];
  conflicts: string[];
  inconsistent?: boolean;
};
export type Edge = {
  source: string;
  target: string;
  kind: "required" | "suggested" | "parallel";
};
export type Layer = { semester: number | null; rows: RoadNode[][] };

const DAY = 86_400_000;
const stamp = (date: string) => Date.parse(date + "T00:00:00Z");
const iso = (date: Date) => date.toISOString().slice(0, 10);
export const addDays = (date: string, days: number) =>
  iso(new Date(stamp(date) + days * DAY));
export const duration = (start: string, end: string) =>
  (stamp(end) - stamp(start)) / DAY + 1;
export const isDate = (date: unknown): date is string =>
  typeof date === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(date) &&
  date >= "1900-01-01" &&
  date <= "2500-12-31" &&
  Number.isFinite(stamp(date)) &&
  iso(new Date(stamp(date))) === date;

function addMonths(date: string, count: number) {
  const day = new Date(stamp(date));
  const month = new Date(
    Date.UTC(day.getUTCFullYear(), day.getUTCMonth() + count + 1, 0)
  );
  month.setUTCDate(Math.min(day.getUTCDate(), month.getUTCDate()));
  return iso(month);
}

export function todayLocal() {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return iso(date);
}

export function defaults(today: string, example = false, degree: Degree = "s1"): Config {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  const preset = degreePresets[degree];
  const undergraduateExample = example && degree === "s1";
  return {
    ...preset,
    degree,
    completed: undergraduateExample ? 96 : example ? Math.floor(preset.total / 2) : 0,
    semester: undergraduateExample ? 6 : example ? 2 : 1,
    year: month < 8 ? year - 1 : year,
    term: month < 8 ? 2 : 1,
    start: today,
    target: undergraduateExample ? 8 : null,
    defenseTarget: "",
    minimum: undergraduateExample ? 120 : null,
    seminar: undergraduateExample,
    approval: undergraduateExample,
    acceptance: false,
    requirements: [],
    overrides: [],
    custom: [],
  };
}

function integer(value: unknown, min: number, max: number): value is number {
  return (
    typeof value === "number" && Number.isInteger(value) && value >= min && value <= max
  );
}

const idPattern = /^(?:course|task)-[a-z0-9-]{1,60}$/;
const validTitle = (title: unknown) =>
  typeof title === "string" && title.trim().length > 0 && title.length <= 120;

export function validate(config: Config): string | null {
  if (!degrees.includes(config.degree)) return "degreeError";
  if (!integer(config.total, 1, 300) || !integer(config.completed, 0, config.total))
    return "creditsError";
  if (
    !integer(config.semester, 1, 40) ||
    !integer(config.year, 1900, 2200) ||
    ![1, 2].includes(config.term) ||
    !isDate(config.start) ||
    config.start > "2200-12-31"
  )
    return "semesterError";
  if (!integer(config.limit, 1, 40) || !integer(config.light, 1, config.limit))
    return "limitsError";
  if (
    config.target !== null &&
    !integer(config.target, config.semester, config.semester + 100)
  )
    return "targetError";
  if (config.defenseTarget !== "" && !isDate(config.defenseTarget)) return "dateError";
  if (config.minimum !== null && !integer(config.minimum, 0, config.total))
    return "minimumError";
  if (
    !["traditional", "journal", "custom"].includes(config.pathway) ||
    ![config.seminar, config.approval, config.acceptance].every(
      (value) => typeof value === "boolean"
    )
  )
    return "pathError";
  if (
    !Array.isArray(config.requirements) ||
    config.requirements.length > 40 ||
    config.requirements.some(
      (item) =>
        !item ||
        !/^course-/.test(item.id) ||
        !idPattern.test(item.id) ||
        !validTitle(item.title) ||
        !["registration", "collection", "defense", "audit"].includes(item.gate)
    ) ||
    new Set(config.requirements.map(({ id }) => id)).size !== config.requirements.length
  )
    return "requirementError";
  if (
    !Array.isArray(config.overrides) ||
    config.overrides.length > 40 ||
    config.overrides.some(
      (item) =>
        !item ||
        !integer(item.semester, config.semester, config.semester + 100) ||
        !integer(item.limit, 0, config.limit)
    ) ||
    new Set(config.overrides.map(({ semester }) => semester)).size !==
      config.overrides.length
  )
    return "overrideError";
  if (
    !Array.isArray(config.custom) ||
    config.custom.length > 60 ||
    config.custom.some(
      (item) =>
        !item ||
        !/^task-/.test(item.id) ||
        !idPattern.test(item.id) ||
        !validTitle(item.title) ||
        !integer(item.days, 1, 365) ||
        !Array.isArray(item.prerequisites)
    ) ||
    new Set(config.custom.map(({ id }) => id)).size !== config.custom.length
  )
    return "customError";
  const ids = config.custom.map(({ id }) => id);
  const edges = config.custom.flatMap(({ id, prerequisites }) =>
    prerequisites.map((source): Edge => ({ source, target: id, kind: "required" }))
  );
  return topological(ids, edges) ? null : "cycleError";
}

export function readPlan(raw: string | null): Plan | null {
  try {
    const value = JSON.parse(raw ?? "null") as Plan | null;
    // Plans created before degree selection use the original S1 workflow.
    const config = value?.config && {
      ...value.config,
      degree: value.config.degree === undefined ? ("s1" as const) : value.config.degree,
    };
    if (
      !value ||
      value.version !== 1 ||
      !["fast", "light"].includes(value.scenario) ||
      !config ||
      validate(config) ||
      !value.edits ||
      typeof value.edits !== "object" ||
      Array.isArray(value.edits)
    )
      return null;
    const edits: Plan["edits"] = Object.create(null);
    for (const [id, edit] of Object.entries(value.edits)) {
      if (!/^[a-z][a-z0-9-]{0,75}$/.test(id) || !edit || typeof edit !== "object")
        continue;
      const validDates = isDate(edit.start) && isDate(edit.end) && edit.end >= edit.start;
      edits[id] = {
        status:
          edit.status && ["idle", "started", "done"].includes(edit.status)
            ? edit.status
            : undefined,
        start: validDates ? edit.start : undefined,
        end: validDates ? edit.end : undefined,
        completedOn: isDate(edit.completedOn) ? edit.completedOn : undefined,
        notes: typeof edit.notes === "string" ? edit.notes.slice(0, 2000) : undefined,
      };
    }
    return { ...value, config, edits };
  } catch {
    return null;
  }
}

export function termAt(config: Config, offset: number): Term {
  const term = config.term - 1 + offset;
  return {
    semester: config.semester + offset,
    year: config.year + Math.floor(term / 2),
    term: (term % 2) + 1,
    start: addMonths(config.start, offset * 6),
    limit: config.limit,
    credits: 0,
  };
}

export function calculate(config: Config, scenario: Scenario) {
  const remaining = config.total - config.completed;
  const limits = new Map(
    config.overrides.map(({ semester, limit }) => [semester, limit])
  );
  const terms: Term[] = [];
  let unplanned = remaining;
  let targetCapacity = 0;
  const targetOffset = config.target === null ? -1 : config.target - config.semester;
  for (let offset = 0; offset <= targetOffset || unplanned > 0; offset++) {
    const term = termAt(config, offset);
    term.limit = limits.get(term.semester) ?? config.limit;
    const workload =
      scenario === "fast" ? term.limit : Math.min(term.limit, config.light);
    if (offset <= targetOffset) targetCapacity += workload;
    if (unplanned > 0) {
      term.credits = Math.min(unplanned, workload);
      terms.push(term);
      unplanned -= term.credits;
    }
  }
  return {
    remaining,
    terms,
    completion: terms.at(-1),
    shortfall: Math.max(0, remaining - targetCapacity),
    targetFeasible: config.target === null || targetCapacity >= remaining,
    percent:
      remaining === 0
        ? 100
        : Math.min(99, Math.round((config.completed / config.total) * 100)),
  };
}

export function topological(ids: string[], edges: Edge[]) {
  if (new Set(ids).size !== ids.length) return null;
  const incoming = new Map(ids.map((id) => [id, new Set<string>()]));
  const outgoing = new Map(ids.map((id) => [id, new Set<string>()]));
  for (const { source, target } of edges) {
    if (!outgoing.has(source) || !incoming.has(target)) return null;
    outgoing.get(source)!.add(target);
    incoming.get(target)!.add(source);
  }
  const order = ids.filter((id) => !incoming.get(id)!.size);
  for (const id of order) {
    for (const next of outgoing.get(id)!) {
      const parents = incoming.get(next)!;
      parents.delete(id);
      if (!parents.size) order.push(next);
    }
  }
  return order.length === incoming.size ? order : null;
}

type Task = {
  id: string;
  type: NodeType;
  days: number;
  thesis?: boolean;
  title?: string;
};
export function buildRoadmap(plan: Plan, today: string) {
  const { config, scenario, edits } = plan;
  const academic = calculate(config, scenario);
  const tasks: Task[] = [];
  const edges: Edge[] = [];
  const add = (
    id: string,
    days: number,
    parents: string[] = [],
    type: NodeType = "thesis",
    required = false,
    title?: string
  ) => {
    tasks.push({
      id,
      days,
      type,
      title,
      thesis:
        type === "thesis" ||
        type === "parallel" ||
        ["defense", "revisions", "publication"].includes(id),
    });
    for (const source of parents)
      edges.push({
        source,
        target: id,
        kind: required ? "required" : type === "parallel" ? "parallel" : "suggested",
      });
  };
  const gate = (id: Gate, target: string) => {
    for (const item of config.requirements.filter((item) => item.gate === id)) {
      add(item.id, 1, [], "requirement", false, item.title);
      edges.push({ source: item.id, target, kind: "required" });
    }
  };

  add("pathway", 0, [], "decision");
  let thesisEnd: string[] = [];
  if (config.pathway !== "custom") {
    add("topic", 14, ["pathway"]);
    add("literature", 42, ["topic"], "parallel");
    if (config.pathway === "traditional") add("supervisor", 21, ["topic"], "parallel");
    add("registration", 7, ["topic"]);
    if (config.minimum !== null) {
      add("minimum", 0, [], "blocker");
      edges.push({ source: "minimum", target: "registration", kind: "required" });
    }
    gate("registration", "registration");
    if (config.pathway === "traditional") {
      add("proposal", 35, ["literature", "supervisor", "registration"]);
      if (config.seminar) add("seminar", 7, ["proposal"], "thesis", true);
      const review = config.seminar ? "seminar" : "proposal";
      if (config.approval) add("approval", 7, [review], "requirement", true);
      add("preparation", 21, [review]);
      add("collection", 42, ["preparation"]);
      if (config.approval)
        edges.push({ source: "approval", target: "collection", kind: "required" });
    } else {
      add("method", 35, ["literature", "registration"]);
      add("collection", 42, ["method"]);
    }
    gate("collection", "collection");
    add("analysis", 28, ["collection"]);
    const draft = config.pathway === "traditional" ? "writing" : "manuscript";
    add(draft, 42, ["analysis"]);
    if (config.pathway === "traditional") {
      add("review", 21, ["writing"]);
      thesisEnd = ["review"];
    } else {
      add("journal", 21, ["analysis"], "parallel");
      add("submission", 7, ["manuscript", "journal"]);
      add("reviewers", 42, ["submission"]);
      thesisEnd = ["reviewers"];
      if (config.acceptance) {
        add("publication", 30, ["reviewers"], "final");
        thesisEnd = ["publication"];
      }
    }
  } else {
    if (
      config.minimum !== null ||
      config.requirements.some(({ gate }) => gate === "registration")
    ) {
      add("registration", 7, ["pathway"]);
      if (config.minimum !== null) {
        add("minimum", 0, [], "blocker");
        edges.push({ source: "minimum", target: "registration", kind: "required" });
      }
      gate("registration", "registration");
    }
    const referenced = new Set(
      config.custom.flatMap(({ prerequisites }) => prerequisites)
    );
    for (const item of config.custom) {
      add(item.id, item.days, item.prerequisites, "thesis", true, item.title);
      if (!item.prerequisites.length)
        edges.push({
          source: tasks.some(({ id }) => id === "registration")
            ? "registration"
            : "pathway",
          target: item.id,
          kind: "suggested",
        });
    }
    thesisEnd = config.custom.filter(({ id }) => !referenced.has(id)).map(({ id }) => id);
    if (!thesisEnd.length) {
      const root = tasks.some(({ id }) => id === "registration")
        ? "registration"
        : "pathway";
      if (config.degree === "profession") {
        add("practice", 42, [root]);
        add("portfolio", 21, ["practice"]);
        thesisEnd = ["portfolio"];
      } else if (root === "registration") thesisEnd = [root];
    }
  }
  if (config.pathway !== "journal") {
    add("defense", 1, thesisEnd.length ? thesisEnd : ["pathway"], "final");
    gate("defense", "defense");
    add("revisions", 21, ["defense"], "final", config.degree !== "profession");
  }
  add("credits", 0, [], "final");
  const auditParents = config.pathway === "journal" ? thesisEnd : ["revisions"];
  add("audit", 7, auditParents, "final");
  edges.push({ source: "credits", target: "audit", kind: "required" });
  if (config.pathway === "journal") {
    if (config.acceptance) {
      const link = edges.find(
        ({ source, target }) => source === "publication" && target === "audit"
      );
      if (link) link.kind = "required";
    }
  }
  gate("audit", "audit");
  add("ceremony", 1, ["audit"], "final");

  const taskIndex = new Map(tasks.map((task) => [task.id, task]));
  const incoming = new Map<string, Edge[]>();
  for (const edge of edges) {
    const list = incoming.get(edge.target) ?? [];
    list.push(edge);
    incoming.set(edge.target, list);
  }
  const order = topological(
    tasks.map(({ id }) => id),
    edges
  );
  if (!order) return null;
  const computed = new Map<string, RoadNode>();
  const offsets = new Map<string, number>();
  const projected = new Map<string, string>();
  let accumulated = config.completed;
  const minimumTerm = academic.terms.find(({ credits }) => {
    accumulated += credits;
    return accumulated >= (config.minimum ?? 0);
  });
  for (const id of order) {
    const task = taskIndex.get(id)!;
    const edit = edits[id];
    const dependencies = incoming.get(id) ?? [];
    const auto = id === "minimum" || id === "credits";
    const autoDone =
      id === "minimum"
        ? config.completed >= (config.minimum ?? 0)
        : academic.remaining === 0;
    const needsConfirmation =
      ["pathway", "audit", "ceremony", "defense"].includes(id) ||
      (id === "registration" && config.minimum === null);
    const blockers = dependencies
      .filter(
        ({ source, kind }) =>
          kind === "required" &&
          (computed.get(source)?.status !== "done" || computed.get(source)?.inconsistent)
      )
      .map(({ source }) => source);
    const earliest = dependencies.reduce((latest, { source }) => {
      const parent = projected.get(source) ?? config.start;
      return parent > latest ? parent : latest;
    }, config.start);
    const projectedTerm = id === "minimum" ? minimumTerm : academic.completion;
    const autoDate =
      autoDone || !projectedTerm
        ? config.start
        : addDays(termAt(config, projectedTerm.semester - config.semester + 1).start, -1);
    const estimatedStart = auto ? autoDate : earliest;
    const locked = !auto && Boolean(task.days && edit?.start && edit.end);
    const start = locked ? edit!.start! : estimatedStart;
    const end = locked ? edit!.end! : addDays(start, Math.max(0, task.days - 1));
    const done = auto ? autoDone : edit?.status === "done";
    const conflicts = dependencies
      .filter(({ source }) => {
        const parent = computed.get(source);
        if (!parent?.end || parent.status === "done") return false;
        return parent.end >= start;
      })
      .map(({ source }) => source);
    let offset = 0;
    const groupDate = locked ? start : estimatedStart;
    while (termAt(config, offset + 1).start <= groupDate) offset++;
    // Keep the diagram topological even when an edited date violates the sequence.
    offset = dependencies.reduce(
      (max, { source }) => Math.max(max, offsets.get(source) ?? 0),
      offset
    );
    offsets.set(id, offset);
    projected.set(
      id,
      task.days ? addDays(end, 1) : auto && !autoDone ? addDays(end, 1) : end
    );
    const status = done
      ? "done"
      : auto && id === "minimum"
        ? "blocked"
        : blockers.length
          ? "blocked"
          : task.days && end < today
            ? "overdue"
            : edit?.status === "started"
              ? "started"
              : needsConfirmation
                ? "confirm"
                : edit?.status === "idle"
                  ? "idle"
                  : "planned";
    computed.set(id, {
      id,
      type: task.type,
      title: task.title,
      thesis: task.thesis,
      semester: config.semester + offset,
      actionable: Boolean(task.days && !auto),
      status,
      start: task.days || auto ? start : undefined,
      end: task.days || auto ? end : undefined,
      locked,
      blockers,
      conflicts,
      inconsistent: done && blockers.length > 0,
    });
  }

  const start: RoadNode = {
    id: "start",
    type: "start",
    semester: config.semester,
    status: "planned",
    actionable: false,
    blockers: [],
    conflicts: [],
  };
  const nodes = [start];
  const last = Math.max(
    config.semester,
    academic.completion?.semester ?? 0,
    ...Array.from(computed.values(), ({ semester }) => semester)
  );
  for (let semester = config.semester; semester <= last; semester++) {
    const term = academic.terms[semester - config.semester];
    const group = order
      .map((id) => computed.get(id)!)
      .filter((node) => node.semester === semester);
    if (!term && !group.length && nodes.length > 1) continue;
    const id = "semester-" + semester;
    const prior = nodes.findLast((node) => node.type === "semester")?.id ?? "start";
    nodes.push(
      {
        id,
        type: "semester",
        semester,
        status: "planned",
        actionable: false,
        term: term ?? {
          ...termAt(config, semester - config.semester),
          limit:
            config.overrides.find((item) => item.semester === semester)?.limit ??
            config.limit,
        },
        blockers: [],
        conflicts: [],
      },
      ...group
    );
    edges.push({ source: prior, target: id, kind: "suggested" });
    for (const node of group) {
      if (!incoming.has(node.id))
        edges.push({ source: id, target: node.id, kind: "suggested" });
    }
  }
  const ordered = topological(
    nodes.map(({ id }) => id),
    edges
  );
  if (!ordered) return null;
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const depth = new Map<string, number>();
  const groups = new Map<number | null, RoadNode[][]>();
  for (const id of ordered) {
    const node = byId.get(id)!;
    const group = id === "start" ? null : node.semester;
    const rows = groups.get(group) ?? [];
    const parents = incoming.get(id) ?? [];
    const level =
      node.type === "start" || node.type === "semester"
        ? 0
        : parents.reduce(
            (max, { source }) =>
              byId.get(source)?.semester === node.semester
                ? Math.max(max, (depth.get(source) ?? 0) + 1)
                : max,
            1
          );
    depth.set(id, level);
    (rows[level] ??= []).push(node);
    groups.set(group, rows);
  }
  const layers: Layer[] = [...groups]
    .sort(([a], [b]) => (a ?? 0) - (b ?? 0))
    .map(([semester, rows]) => ({
      semester,
      rows: rows.flatMap((row) =>
        Array.from({ length: Math.ceil(row.length / 3) }, (_, index) =>
          row.slice(index * 3, index * 3 + 3)
        )
      ),
    }));
  const actionable = nodes.filter((node) => node.actionable);
  const thesis = actionable.filter((node) => node.thesis);
  const count = (items: RoadNode[]) => ({
    done: items.filter(({ status }) => status === "done").length,
    total: items.length,
  });
  const next = actionable.find(
    ({ status, blockers }) => status !== "done" && !blockers.length
  );
  const blocked = actionable.find(({ status }) => status === "blocked");
  return {
    nodes,
    byId,
    edges,
    layers,
    next,
    blocked,
    tasks: count(actionable),
    thesis: count(thesis),
  };
}
