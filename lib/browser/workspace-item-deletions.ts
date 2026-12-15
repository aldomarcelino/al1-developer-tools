const CHANNEL = "ramupod-workspace-item-deletions";

export function notifyWorkspaceItemDeletion(groupId: string, ids: ReadonlySet<string>) {
  if (typeof BroadcastChannel === "undefined") return;
  try {
    const channel = new BroadcastChannel(CHANNEL);
    try {
      channel.postMessage({ groupId, ids: [...ids] });
    } finally {
      channel.close();
    }
  } catch {
    // Storage was already updated. Some browser contexts disable cross-tab messaging.
  }
}

export function subscribeToWorkspaceItemDeletion(
  groupId: string,
  onDelete: (ids: ReadonlySet<string>) => void
) {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel(CHANNEL);
  channel.onmessage = ({ data }) => {
    if (data?.groupId !== groupId || !Array.isArray(data.ids)) return;
    onDelete(new Set(data.ids.filter((id: unknown) => typeof id === "string")));
  };
  return () => channel.close();
}
