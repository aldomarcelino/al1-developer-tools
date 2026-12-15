function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function withoutReferences(value: unknown, keys: ReadonlySet<string>, property: string) {
  if (!Array.isArray(value)) return value;
  return value.filter((entry: unknown) => {
    const id = record(entry)[property];
    return typeof id !== "string" || !keys.has(id);
  });
}

export function deleteTrackerApplications<
  T extends {
    applications: unknown;
    events?: unknown;
    tasks?: unknown;
    stageHistory?: unknown;
  },
>(state: T, ids: ReadonlySet<string>): T {
  return {
    ...state,
    applications: withoutReferences(state.applications, ids, "id"),
    events: withoutReferences(state.events, ids, "applicationId"),
    tasks: withoutReferences(state.tasks, ids, "applicationId"),
    stageHistory: withoutReferences(state.stageHistory, ids, "applicationId"),
  };
}

export function deletePlannerTasks<
  T extends {
    tasks: unknown;
    blocks?: unknown;
    exceptions?: unknown;
    dailyPriorities?: unknown;
  },
>(state: T, ids: ReadonlySet<string>): T {
  const blocks: unknown[] = Array.isArray(state.blocks) ? state.blocks : [];
  const blockIds = new Set<string>();
  for (const entry of blocks) {
    const { id, taskId } = record(entry);
    if (typeof id === "string" && typeof taskId === "string" && ids.has(taskId))
      blockIds.add(id);
  }

  return {
    ...state,
    tasks: withoutReferences(state.tasks, ids, "id"),
    ...(Array.isArray(state.blocks) && {
      blocks: withoutReferences(state.blocks, ids, "taskId"),
    }),
    ...(Array.isArray(state.exceptions) && {
      exceptions: state.exceptions.filter((entry: unknown) => {
        const { targetType, parentId } = record(entry);
        if (typeof parentId !== "string") return true;
        if (targetType === "task") return !ids.has(parentId);
        if (targetType === "block") return !blockIds.has(parentId);
        return true;
      }),
    }),
    ...(typeof state.dailyPriorities === "object" &&
      state.dailyPriorities !== null && {
        dailyPriorities: Object.fromEntries(
          Object.entries(record(state.dailyPriorities)).map(([date, priorities]) => [
            date,
            Array.isArray(priorities)
              ? priorities.filter((id: unknown) => typeof id !== "string" || !ids.has(id))
              : priorities,
          ])
        ),
      }),
  };
}
