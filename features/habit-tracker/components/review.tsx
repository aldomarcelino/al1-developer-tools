"use client";

import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { useState } from "react";
import { ActionButton } from "@/components/ui/action-button";
import { CustomSelect } from "@/components/ui/custom-select";
import { DatePicker } from "@/components/ui/date-picker";
import { NumberInput } from "@/components/ui/number-input";
import shared from "@/styles/shared/toolkit.module.css";
import { percentLabel, type Translate } from "../lib/labels";
import { dayKey, firstDay, lastDay, ordinal, validDay, weekStart } from "../lib/dates";
import { metrics, statusOn, success } from "../lib/engine";
import type { Reflection, Workspace } from "../lib/model";
import type { ChangeWorkspace } from "./settings";
import styles from "../styles.module.css";

export function Reflections({
  data,
  date,
  t,
  onUpdate,
}: {
  data: Workspace;
  date: string;
  t: Translate;
  onUpdate: ChangeWorkspace;
}) {
  const [weekly, setWeekly] = useState(false);
  const key = weekly
    ? "w" + dayKey(weekStart(ordinal(date), data.prefs.weekStart))
    : "d" + date;
  const empty = { worked: "", difficult: "", adjust: "" };
  const value = data.reflections[key] ?? empty;
  const prompts = {
    worked: t("What worked well?", "Apa yang berjalan baik?"),
    difficult: t("What was difficult?", "Apa yang terasa sulit?"),
    adjust: t("What will you adjust?", "Apa yang ingin kamu ubah?"),
  };
  return (
    <details className={shared.panel}>
      <summary>{t("Reflection", "Refleksi")}</summary>
      <div className={styles.actions}>
        <ActionButton aria-pressed={!weekly} onClick={() => setWeekly(false)}>
          {t("Daily", "Harian")}
        </ActionButton>
        <ActionButton aria-pressed={weekly} onClick={() => setWeekly(true)}>
          {t("Weekly", "Mingguan")}
        </ActionButton>
        <span>{key.slice(1)}</span>
      </div>
      <div className={styles.fields}>
        {(Object.keys(prompts) as (keyof Reflection)[]).map((field) => (
          <label className={shared.field} key={field}>
            {prompts[field]}
            <textarea
              value={value[field]}
              maxLength={500}
              onChange={(e) => {
                const text = e.target.value;
                onUpdate((p) => ({
                  ...p,
                  reflections: {
                    ...p.reflections,
                    [key]: { ...(p.reflections[key] ?? empty), [field]: text },
                  },
                }));
              }}
            />
          </label>
        ))}
      </div>
    </details>
  );
}

export function ChallengeBoard({
  data,
  today,
  t,
  onUpdate,
  onOpen,
}: {
  data: Workspace;
  today: string;
  t: Translate;
  onUpdate: ChangeWorkspace;
  onOpen: (date: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [start, setStart] = useState(today);
  const [length, setLength] = useState("7");
  const [habits, setHabits] = useState<string[]>([]);
  const [criteria, setCriteria] = useState<"all" | "any">("any");
  const [reward, setReward] = useState("");
  return (
    <section className={shared.panel}>
      <div className={styles.heading}>
        <h2>{t("Personal challenges", "Tantangan pribadi")}</h2>
        <ActionButton
          disabled={!data.habits.length || data.challenges.length >= 100}
          onClick={() => setOpen(!open)}
        >
          {t("New challenge", "Tantangan baru")}
        </ActionButton>
      </div>
      {!data.challenges.length && (
        <p className={shared.hint}>
          {t(
            "Start a challenge when you want to try a routine for a set number of days.",
            "Buat tantangan jika ingin mencoba rutinitas selama beberapa hari."
          )}
        </p>
      )}
      {open && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const count = Number(length);
            if (
              !name.trim() ||
              !validDay(start) ||
              !Number.isInteger(count) ||
              count < 1 ||
              count > 100 ||
              !habits.length ||
              ordinal(start) + count - 1 > ordinal(lastDay)
            )
              return;
            const challenge = {
              id: crypto.randomUUID(),
              name: name.trim(),
              start,
              length: count,
              habits,
              criteria,
              reward: reward.trim(),
            };
            onUpdate((p) => ({ ...p, challenges: [...p.challenges, challenge] }));
            setOpen(false);
            setName("");
            setHabits([]);
            setReward("");
          }}
        >
          <div className={styles.fields}>
            <label className={shared.field}>
              {t("Challenge name", "Nama tantangan")}
              <input
                required
                maxLength={70}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <DatePicker
              label={t("Start date", "Tanggal mulai")}
              required
              min={firstDay}
              max={lastDay}
              value={start}
              onChange={setStart}
            />
            <label className={shared.field}>
              {t("Length in days", "Durasi dalam hari")}
              <NumberInput
                required
                min={1}
                max={100}
                value={length}
                onChange={(e) => setLength(e.target.value)}
              />
            </label>
            <CustomSelect
              label={t("Completion rule", "Aturan selesai")}
              layout="stacked"
              value={criteria}
              onChange={(value) => setCriteria(value as typeof criteria)}
              options={[
                {
                  value: "any",
                  label: t("Any eligible habit", "Salah satu kebiasaan terjadwal"),
                },
                {
                  value: "all",
                  label: t("All eligible habits", "Semua kebiasaan terjadwal"),
                },
              ]}
            />
            <label className={shared.field}>
              {t("Personal reward (optional)", "Hadiah pribadi (opsional)")}
              <input
                maxLength={160}
                value={reward}
                onChange={(e) => setReward(e.target.value)}
              />
            </label>
          </div>
          <div className={styles.options}>
            {data.habits.map((h) => (
              <label className={styles.inlineLabel} key={h.id}>
                <input
                  type="checkbox"
                  checked={habits.includes(h.id)}
                  onChange={(e) =>
                    setHabits((items) =>
                      e.target.checked
                        ? [...items, h.id]
                        : items.filter((id) => id !== h.id)
                    )
                  }
                />
                {h.name}
              </label>
            ))}
          </div>
          <ActionButton type="submit" variant="primary" disabled={!habits.length}>
            {t("Save challenge", "Simpan tantangan")}
          </ActionButton>
        </form>
      )}
      {data.challenges.map((c) => {
        const days = Array.from({ length: c.length }, (_, i) => {
          const date = dayKey(ordinal(c.start) + i);
          const values = data.habits
            .filter((h) => c.habits.includes(h.id))
            .map((h) =>
              statusOn(h, data.records[h.id] ?? {}, date, today, data.vacations)
            )
            .filter((s) => s !== "rest" && s !== "skipped");
          const met =
            values.length > 0 &&
            (c.criteria === "any" ? values.some(success) : values.every(success));
          return {
            date,
            met,
            state:
              date > today
                ? "future"
                : met
                  ? "done"
                  : !values.length
                    ? "rest"
                    : date === today
                      ? "pending"
                      : "missed",
          };
        });
        const completed = days.filter((d) => d.met).length;
        const current = Math.min(
          c.length,
          Math.max(0, ordinal(today) - ordinal(c.start) + 1)
        );
        return (
          <div className={styles.challenge} key={c.id}>
            <h3>{c.name}</h3>
            <p>
              {c.start} · {completed}/{c.length} {t("days completed", "hari selesai")} ·{" "}
              {t("Day", "Hari")} {current} · {c.length - current}{" "}
              {t("days remaining", "hari tersisa")}
            </p>
            {c.reward && (
              <p>
                {t("Reward", "Hadiah")} · {c.reward}
              </p>
            )}
            <div className={styles.challengeTiles}>
              {days.map(({ date, state }, i) => (
                <button
                  type="button"
                  className={styles.cell}
                  key={date}
                  data-status={state}
                  aria-label={
                    date +
                    " · " +
                    t(
                      state,
                      {
                        future: "Akan datang",
                        done: "Selesai",
                        rest: "Istirahat",
                        pending: "Belum dicatat",
                        missed: "Terlewat",
                      }[state] ?? state
                    )
                  }
                  disabled={date > today}
                  onClick={() => onOpen(date)}
                >
                  {i + 1}
                  {state === "done" ? " ✓" : state === "missed" ? " –" : ""}
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </section>
  );
}

const presets = {
  square: [1080, 1080],
  portrait: [1080, 1350],
  story: [1080, 1920],
  landscape: [1280, 720],
} as const;

export function ShareCard({
  data,
  today,
  t,
}: {
  data: Workspace;
  today: string;
  t: Translate;
}) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState("week");
  const [format, setFormat] = useState<keyof typeof presets>("square");
  const [title, setTitle] = useState("");
  const [from, setFrom] = useState(dayKey(ordinal(today) - 6));
  const [to, setTo] = useState(today);
  const [habit, setHabit] = useState("");
  const [privateName, setPrivateName] = useState(false);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [palette, setPalette] = useState("lime");
  const [dark, setDark] = useState(false);
  const [credit, setCredit] = useState(false);
  const [error, setError] = useState(false);
  const valid = validDay(from) && validDay(to) && from <= to && to <= today;
  const habits = data.habits.filter((h) => !habit || h.id === habit);
  const values =
    open && valid
      ? habits.map((h) =>
          metrics(h, data.records[h.id] ?? {}, today, data.vacations, from, to)
        )
      : [];
  const possible = values.reduce((sum, v) => sum + v.possible, 0);
  const tallies =
    kind === "challenge"
      ? data.challenges.map((c) => {
          const end = Math.min(ordinal(to), ordinal(c.start) + c.length - 1);
          let completed = 0,
            days = 0;
          for (let day = Math.max(ordinal(from), ordinal(c.start)); day <= end; day++) {
            const statuses = data.habits
              .filter((h) => c.habits.includes(h.id))
              .map((h) =>
                statusOn(h, data.records[h.id] ?? {}, dayKey(day), today, data.vacations)
              )
              .filter((s) => s !== "rest" && s !== "skipped" && s !== "future");
            if (statuses.length) {
              days++;
              if (c.criteria === "all" ? statuses.every(success) : statuses.some(success))
                completed++;
            }
          }
          return { completed, days };
        })
      : [];
  const completed = values.reduce((sum, v) => sum + v.completed, 0);
  const longest = Math.max(0, ...values.map((v) => v.longest));
  const headline =
    title.trim() ||
    ({
      week: t("Weekly progress", "Progres mingguan"),
      month: t("Monthly consistency", "Konsistensi bulanan"),
      streak: t("Best streak", "Streak terbaik"),
      milestone: t("Habit milestone", "Pencapaian kebiasaan"),
      challenge: t("Challenge progress", "Progres tantangan"),
      journey: t("Habit journey", "Perjalanan kebiasaan"),
    }[kind] ??
      "");
  const number =
    kind === "streak"
      ? String(longest)
      : kind === "month"
        ? percentLabel(
            possible ? values.reduce((sum, v) => sum + v.finished, 0) / possible : null
          )
        : kind === "challenge"
          ? tallies.reduce((sum, v) => sum + v.completed, 0) +
            "/" +
            tallies.reduce((sum, v) => sum + v.days, 0)
          : String(completed);
  const label =
    kind === "streak"
      ? t("consecutive successes", "keberhasilan berturut-turut")
      : kind === "month"
        ? t("scheduled completion", "penyelesaian terjadwal")
        : kind === "challenge"
          ? t("challenge days completed", "hari tantangan selesai")
          : t("successful check-ins", "check-in berhasil");
  const selected = privateName && habit ? (habits[0]?.name ?? "") : "";
  const accent =
    { lime: BRAND_COLORS.lime, lilac: BRAND_COLORS.lilac, orange: BRAND_COLORS.orange, mint: BRAND_COLORS.green }[palette] ??
    BRAND_COLORS.lime;
  async function exportCard() {
    const { downloadCanvas } = await import("../lib/exports");
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = presets[format];
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error();
    const scale = Math.min(canvas.width, canvas.height) / 800;
    ctx.scale(scale, scale);
    const w = canvas.width / scale,
      h = canvas.height / scale;
    ctx.fillStyle = dark ? BRAND_COLORS.ink : BRAND_COLORS.lime;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = dark ? BRAND_COLORS.surface : BRAND_COLORS.ink;
    ctx.font = "bold 49px sans-serif";
    ctx.fillText(headline, 52, 108, w - 104);
    ctx.font = "23px sans-serif";
    ctx.fillText(from + " – " + to, 55, 155, w - 110);
    ctx.fillStyle = accent;
    ctx.fillRect(52, h * 0.3, w - 104, 215);
    ctx.fillStyle = BRAND_COLORS.ink;
    ctx.font = "bold 91px sans-serif";
    ctx.fillText(number, 77, h * 0.3 + 118, w - 154);
    ctx.font = "26px sans-serif";
    ctx.fillText(label, 79, h * 0.3 + 166, w - 154);
    ctx.fillStyle = dark ? BRAND_COLORS.surface : BRAND_COLORS.ink;
    ctx.font = "26px sans-serif";
    [selected, name, message]
      .filter(Boolean)
      .forEach((value, i) => ctx.fillText(value, 55, h * 0.3 + 269 + i * 39, w - 110));
    if (credit) {
      ctx.font = "bold 22px sans-serif";
      ctx.fillText("Ramupod", 55, h - 42);
    }
    await downloadCanvas(canvas, "ramupod-habit-progress.png");
  }
  return (
    <details className={shared.panel} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>{t("Progress card", "Kartu progres")}</summary>
      {open && (
        <>
          <p className={shared.hint}>
            {t(
              "The card contains only the summary and fields you choose. Notes stay private.",
              "Kartu hanya berisi ringkasan dan kolom yang kamu pilih. Catatan tetap pribadi."
            )}
          </p>
          <div className={styles.fields}>
            <CustomSelect
              label={t("Card type", "Jenis kartu")}
              layout="stacked"
              value={kind}
              onChange={(value) => {
                setKind(value);
                setFrom(dayKey(ordinal(today) - (value === "month" ? 29 : 6)));
              }}
              options={[
                { value: "week", label: t("Weekly report", "Laporan mingguan") },
                {
                  value: "month",
                  label: t("Monthly consistency", "Konsistensi bulanan"),
                },
                { value: "streak", label: t("Streak", "Streak") },
                { value: "milestone", label: t("Milestone", "Pencapaian") },
                { value: "challenge", label: t("Challenge", "Tantangan") },
                { value: "journey", label: t("Habit journey", "Perjalanan kebiasaan") },
              ]}
            />
            <CustomSelect
              label={t("Size", "Ukuran")}
              layout="stacked"
              value={format}
              onChange={(value) => setFormat(value as typeof format)}
              options={[
                { value: "square", label: "1:1" },
                { value: "portrait", label: "4:5" },
                { value: "story", label: "9:16" },
                { value: "landscape", label: "16:9" },
              ]}
            />
            <label className={shared.field}>
              {t("Card title", "Judul kartu")}
              <input
                maxLength={75}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
            <CustomSelect
              label={t("Habit filter", "Filter kebiasaan")}
              layout="stacked"
              value={habit}
              onChange={(value) => {
                setHabit(value);
                setPrivateName(false);
              }}
              options={[
                { value: "", label: t("All habits", "Semua kebiasaan") },
                ...data.habits.map((h) => ({ value: h.id, label: h.name })),
              ]}
            />
            <DatePicker
              label={t("From", "Mulai")}
              value={from}
              min={firstDay}
              max={today}
              onChange={setFrom}
            />
            <DatePicker
              label={t("Through", "Hingga")}
              value={to}
              min={from || firstDay}
              max={today}
              onChange={setTo}
            />
            <label className={shared.field}>
              {t("Name to show (optional)", "Nama yang ditampilkan (opsional)")}
              <input
                maxLength={55}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label className={shared.field}>
              {t("Card message (optional)", "Pesan kartu (opsional)")}
              <input
                maxLength={80}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </label>
            <CustomSelect
              label={t("Color", "Warna")}
              layout="stacked"
              value={palette}
              onChange={setPalette}
              options={[
                { value: "lime", label: t("Lime", "Limau") },
                { value: "lilac", label: t("Lilac", "Ungu") },
                { value: "orange", label: t("Orange", "Jingga") },
                { value: "mint", label: "Mint" },
              ]}
            />
            <div className={styles.options}>
              <label className={styles.inlineLabel}>
                <input
                  type="checkbox"
                  checked={dark}
                  onChange={(e) => setDark(e.target.checked)}
                />
                {t("Dark card", "Kartu gelap")}
              </label>
              <label className={styles.inlineLabel}>
                <input
                  type="checkbox"
                  checked={credit}
                  onChange={(e) => setCredit(e.target.checked)}
                />
                {t("Show Ramupod credit", "Tampilkan kredit Ramupod")}
              </label>
              <label className={styles.inlineLabel}>
                <input
                  type="checkbox"
                  disabled={!habit}
                  checked={privateName}
                  onChange={(e) => setPrivateName(e.target.checked)}
                />
                {t("Show selected habit name", "Tampilkan nama kebiasaan terpilih")}
              </label>
            </div>
          </div>
          <div
            className={styles.sharePreview}
            data-dark={dark}
            role="img"
            aria-label={headline + " · " + number + " " + label}
          >
            <h3>{headline}</h3>
            <p>
              {from} – {to}
            </p>
            <strong style={{ background: accent }}>
              {number}
              <small>{label}</small>
            </strong>
            {[selected, name, message].filter(Boolean).map((value, i) => (
              <p key={i}>{value}</p>
            ))}
            {credit && <small>Ramupod</small>}
          </div>
          <ActionButton
            disabled={!valid}
            onClick={() => {
              setError(false);
              void exportCard().catch(() => setError(true));
            }}
          >
            {t("Download PNG", "Unduh PNG")}
          </ActionButton>
          {error && (
            <p role="alert">
              {t("Could not export the card.", "Kartu tidak bisa diekspor.")}
            </p>
          )}
        </>
      )}
    </details>
  );
}
