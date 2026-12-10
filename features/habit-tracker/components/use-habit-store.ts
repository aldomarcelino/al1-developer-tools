"use client";
import { useEffect, useRef, useState } from "react";
import { emptyWorkspace, type Workspace } from "../lib/model";
import { openStore, readStore, saveStore } from "../lib/storage";

export function useHabitStore() {
  const [data, setData] = useState(emptyWorkspace);
  const [state, setState] = useState<
    "loading" | "saved" | "saving" | "error" | "corrupt" | "conflict"
  >("loading");
  const snapshot = useRef(emptyWorkspace);
  const db = useRef<IDBDatabase | null>(null);
  const rev = useRef(0);
  const pending = useRef(Promise.resolve());
  const sequence = useRef(0);
  const blocked = useRef(false);
  const corrupt = useRef(false);
  const active = useRef(false);

  useEffect(() => {
    let alive = true;
    active.current = true;
    let connection: IDBDatabase | undefined;
    async function load() {
      try {
        connection = await openStore();
        if (!alive) {
          connection.close();
          return;
        }
        db.current = connection;
        const entry = await readStore(connection);
        if (!alive) return;
        if (entry) {
          rev.current = entry.revision;
          snapshot.current = entry.data;
          setData(entry.data);
        }
        setState("saved");
      } catch {
        if (!alive) return;
        corrupt.current = !!connection;
        blocked.current = !!connection;
        setState(connection ? "corrupt" : "error");
      }
    }
    void load();
    return () => {
      alive = false;
      active.current = false;
      void pending.current.finally(() => connection?.close());
    };
  }, []);

  function update(change: (previous: Workspace) => Workspace, recover = false) {
    const next = change(snapshot.current);
    if (next === snapshot.current && !recover) return;
    snapshot.current = next;
    setData(next);
    if (!db.current || (blocked.current && !recover)) return;
    const ticket = ++sequence.current;
    const connection = db.current;
    setState("saving");
    pending.current = pending.current.then(async () => {
      if (blocked.current && !recover) return;
      const entry = { revision: rev.current + 1, data: next };
      try {
        await saveStore(connection, entry, recover && corrupt.current);
        rev.current = entry.revision;
        corrupt.current = false;
        blocked.current = false;
        if (ticket === sequence.current && active.current) setState("saved");
      } catch (error) {
        blocked.current = error instanceof Error && error.message === "conflict";
        if (active.current) setState(blocked.current ? "conflict" : "error");
      }
    });
  }
  return { data, state, update };
}
