"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { maxBackupBytes, type Project } from "../lib/project";
import {
  clearStudio,
  deleteProject,
  listKits,
  listProjects,
  saveProject,
  type BrandKit,
} from "../lib/storage";

const maxHistory = 40;
function assetsSize(project: Project) {
  return [
    project.brand.logo,
    project.brand.photo,
    ...project.slides.flatMap(({ image, secondImage }) => [image, secondImage]),
  ].reduce((sum, asset) => sum + (asset?.data.length ?? 0), 0);
}

export function useStudio() {
  const [project, setProject] = useState<Project | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [kits, setKits] = useState<BrandKit[]>([]);
  const [status, setStatus] = useState<"saving" | "saved" | "error">("saved");
  const [availability, setAvailability] = useState({ canUndo: false, canRedo: false });
  const current = useRef<Project | null>(null);
  const lastSaved = useRef<Project | null>(null);
  const durable = useRef<Project | null>(null);
  const history = useRef<{
    past: Project[];
    future: Project[];
    key?: string;
    time: number;
  }>({ past: [], future: [], time: 0 });
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const persist = useCallback((snapshot: Project) => {
    if (lastSaved.current === snapshot) return;
    lastSaved.current = snapshot;
    queue.current = queue.current
      .catch(() => {})
      .then(() => saveProject(snapshot))
      .then(() => {
        durable.current = snapshot;
        setProjects((previous) =>
          [snapshot, ...previous.filter(({ id }) => id !== snapshot.id)].sort(
            (a, b) => b.updated - a.updated
          )
        );
        if (current.current === snapshot) setStatus("saved");
      })
      .catch(() => {
        if (lastSaved.current === snapshot) lastSaved.current = null;
        if (current.current === snapshot) setStatus("error");
      });
  }, []);

  useEffect(() => {
    let active = true;
    void listProjects()
      .then((entries) => {
        if (active)
          setProjects((previous) =>
            [
              ...new Map(
                [...entries, ...previous].map((value) => [value.id, value])
              ).values(),
            ].sort((a, b) => b.updated - a.updated)
          );
      })
      .catch(() => {
        if (active) setStatus("error");
      });
    void listKits()
      .then((entries) => {
        if (active) setKits(entries);
      })
      .catch(() => {});
    function hide() {
      if (document.visibilityState === "hidden" && current.current)
        persist(current.current);
    }
    document.addEventListener("visibilitychange", hide);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", hide);
      if (current.current) persist(current.current);
    };
  }, [persist]);

  useEffect(() => {
    if (!project) return;
    const timer = setTimeout(() => persist(project), 420);
    return () => clearTimeout(timer);
  }, [project, persist]);

  function show(value: Project | null) {
    if (current.current) persist(current.current);
    history.current = { past: [], future: [], time: 0 };
    setAvailability({ canUndo: false, canRedo: false });
    current.current = value;
    setProject(value);
    if (value) setStatus(durable.current === value ? "saved" : "saving");
  }

  function display(value: Project) {
    const snapshot = { ...value, updated: Date.now() };
    current.current = snapshot;
    setProject(snapshot);
    setStatus("saving");
    setAvailability({
      canUndo: history.current.past.length > 0,
      canRedo: history.current.future.length > 0,
    });
  }
  function commit(transform: (before: Project) => Project, key?: string) {
    const before = current.current;
    if (!before) return true;
    const value = transform(before);
    if (value === before) return true;
    if (assetsSize(value) > maxBackupBytes - 2_000_000) return false;
    const track = history.current;
    const now = Date.now();
    if (!key || track.key !== key || now - track.time > 650) {
      track.past = [...track.past.slice(-(maxHistory - 1)), before];
      let budget = 64_000_000;
      for (let index = track.past.length - 1; index >= 0; index--) {
        budget -= assetsSize(track.past[index]);
        if (budget < 0) {
          track.past = track.past.slice(index + 1);
          break;
        }
      }
    }
    track.key = key;
    track.time = now;
    track.future = [];
    display(value);
    return true;
  }
  function undo() {
    const track = history.current;
    const earlier = track.past.pop();
    if (!earlier || !current.current) return;
    track.future.push(current.current);
    track.key = undefined;
    display(earlier);
  }
  function redo() {
    const track = history.current;
    const next = track.future.pop();
    if (!next || !current.current) return;
    track.past.push(current.current);
    track.key = undefined;
    display(next);
  }
  async function remove(id: string) {
    await queue.current;
    await deleteProject(id);
    setProjects((previous) => previous.filter((item) => item.id !== id));
  }
  async function clear() {
    await queue.current;
    await clearStudio();
    for (const key of ["favorite", "recent"])
      try {
        localStorage.removeItem(`ramupod-carousel-${key}`);
      } catch {}
    lastSaved.current = null;
    durable.current = null;
    setProjects([]);
    setKits([]);
  }
  return {
    project,
    projects,
    kits,
    setKits,
    status,
    show,
    commit,
    remove,
    clear,
    undo,
    redo,
    ...availability,
  };
}
