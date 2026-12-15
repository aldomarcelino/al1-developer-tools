"use client";

import { TextAreaField, TextField } from "@/components/ui/text-field";
import { Checkbox } from "@/components/ui/checkbox";
import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { ActionButton } from "@/components/ui/action-button";
import { Accordion } from "@/components/ui/accordion";
import { CustomSelect } from "@/components/ui/custom-select";
import { DatePicker } from "@/components/ui/date-picker";
import shared from "@/styles/shared/toolkit.module.css";
import { percentLabel, type HabitMessages } from "../lib/labels";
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
  t: HabitMessages;
  onUpdate: ChangeWorkspace;
}) {
  const [weekly, setWeekly] = useState(false);
  const key = weekly
    ? "w" + dayKey(weekStart(ordinal(date), data.prefs.weekStart))
    : "d" + date;
  const empty = { worked: "", difficult: "", adjust: "" };
  const value = data.reflections[key] ?? empty;
  const prompts = {
    worked: t.whatWorkedWell,
    difficult: t.whatWasDifficult,
    adjust: t.whatWillYouAdjust,
  };
  return (
    <Accordion title={t.reflection} className={styles.sectionAccordion}>
      <div className={styles.actions}>
        <ActionButton aria-pressed={!weekly} onClick={() => setWeekly(false)}>
          {t.daily}
        </ActionButton>
        <ActionButton aria-pressed={weekly} onClick={() => setWeekly(true)}>
          {t.weekly}
        </ActionButton>
        <span>{key.slice(1)}</span>
      </div>
      <div className={styles.fields}>
        {(Object.keys(prompts) as (keyof Reflection)[]).map((field) => (
          <label className={shared.field} key={field}>
            {prompts[field]}
            <TextAreaField
              variant="basic"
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
              standalone
            />
          </label>
        ))}
      </div>
    </Accordion>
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
  t: HabitMessages;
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
    <section className={`${shared.panel} ${styles.sectionStack}`}>
      <div className={styles.heading}>
        <h2>{t.personalChallenges}</h2>
        <ActionButton
          disabled={!data.habits.length || data.challenges.length >= 100}
          onClick={() => setOpen(!open)}
        >
          {t.newChallenge}
        </ActionButton>
      </div>
      {!data.challenges.length && (
        <p className={shared.hint}>{t.startAChallengeWhenYou}</p>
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
            <TextField
              variant="basic"
              required
              maxLength={70}
              value={name}
              onChange={(e) => setName(e.target.value)}
              label={t.challengeName}
              fieldClassName={shared.field}
            />
            <DatePicker
              variant="basic"
              label={t.startDate}
              required
              min={firstDay}
              max={lastDay}
              value={start}
              onChange={setStart}
            />
            <label className={shared.field}>
              {t.lengthInDays}
              <TextField
                variant="basic"
                standalone
                type="number"
                required
                min={1}
                max={100}
                value={length}
                onChange={(e) => setLength(e.target.value)}
              />
            </label>
            <CustomSelect
              variant="basic"
              label={t.completionRule}
              layout="stacked"
              value={criteria}
              onChange={(value) => setCriteria(value as typeof criteria)}
              options={[
                {
                  value: "any",
                  label: t.anyEligibleHabit,
                },
                {
                  value: "all",
                  label: t.allEligibleHabits,
                },
              ]}
            />
            <TextField
              variant="basic"
              maxLength={160}
              value={reward}
              onChange={(e) => setReward(e.target.value)}
              label={t.personalRewardOptional}
              fieldClassName={shared.field}
            />
          </div>
          <div className={styles.options}>
            {data.habits.map((h) => (
              <label className={styles.inlineLabel} key={h.id}>
                <Checkbox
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
            {t.saveChallenge}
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
          } as const;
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
              {c.start} · {completed}/{c.length} {t.daysCompleted} · {t.day} {current} ·{" "}
              {c.length - current} {t.daysRemaining}
            </p>
            {c.reward && (
              <p>
                {t.reward} · {c.reward}
              </p>
            )}
            <div className={styles.challengeTiles}>
              {days.map(({ date, state }, i) => (
                <ActionButton
                  type="button"
                  className={styles.cell}
                  key={date}
                  data-status={state}
                  aria-label={date + " · " + t.statuses[state]}
                  disabled={date > today}
                  onClick={() => onOpen(date)}
                >
                  {i + 1}
                  {state === "done" ? " ✓" : state === "missed" ? " –" : ""}
                </ActionButton>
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
  onNotify,
}: {
  data: Workspace;
  today: string;
  t: HabitMessages;
  onNotify: (message: string) => void;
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
      week: t.weeklyProgress,
      month: t.monthlyConsistency,
      streak: t.bestStreak,
      milestone: t.habitMilestone,
      challenge: t.challengeProgress,
      journey: t.habitJourney,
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
      ? t.consecutiveSuccesses
      : kind === "month"
        ? t.scheduledCompletionInline
        : kind === "challenge"
          ? t.challengeDaysCompleted
          : t.successfulCheckInsInline;
  const selected = privateName && habit ? (habits[0]?.name ?? "") : "";
  const accent =
    {
      lime: BRAND_COLORS.lime,
      lilac: BRAND_COLORS.lilac,
      orange: BRAND_COLORS.orange,
      mint: BRAND_COLORS.green,
    }[palette] ?? BRAND_COLORS.lime;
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
    <Accordion
      title={t.progressCard}
      className={styles.sectionAccordion}
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      {open && (
        <>
          <p className={shared.hint}>{t.theCardContainsOnlyThe}</p>
          <div className={styles.fields}>
            <CustomSelect
              variant="basic"
              label={t.cardType}
              layout="stacked"
              value={kind}
              onChange={(value) => {
                setKind(value);
                setFrom(dayKey(ordinal(today) - (value === "month" ? 29 : 6)));
              }}
              options={[
                { value: "week", label: t.weeklyReport },
                {
                  value: "month",
                  label: t.monthlyConsistency,
                },
                { value: "streak", label: t.streak },
                { value: "milestone", label: t.milestone },
                { value: "challenge", label: t.challenge },
                { value: "journey", label: t.habitJourney },
              ]}
            />
            <CustomSelect
              variant="basic"
              label={t.size}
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
            <TextField
              variant="basic"
              maxLength={75}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              label={t.cardTitle}
              fieldClassName={shared.field}
            />
            <CustomSelect
              variant="basic"
              label={t.habitFilter}
              layout="stacked"
              value={habit}
              onChange={(value) => {
                setHabit(value);
                setPrivateName(false);
              }}
              options={[
                { value: "", label: t.allHabits },
                ...data.habits.map((h) => ({ value: h.id, label: h.name })),
              ]}
            />
            <DatePicker
              variant="basic"
              label={t.from}
              value={from}
              min={firstDay}
              max={today}
              onChange={setFrom}
            />
            <DatePicker
              variant="basic"
              label={t.through}
              value={to}
              min={from || firstDay}
              max={today}
              onChange={setTo}
            />
            <TextField
              variant="basic"
              maxLength={55}
              value={name}
              onChange={(e) => setName(e.target.value)}
              label={t.nameToShowOptional}
              fieldClassName={shared.field}
            />
            <TextField
              variant="basic"
              maxLength={80}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              label={t.cardMessageOptional}
              fieldClassName={shared.field}
            />
            <CustomSelect
              variant="basic"
              label={t.color}
              layout="stacked"
              value={palette}
              onChange={setPalette}
              options={[
                { value: "lime", label: t.lime },
                { value: "lilac", label: t.lilac },
                { value: "orange", label: t.orange },
                { value: "mint", label: "Mint" },
              ]}
            />
            <div className={styles.options}>
              <label className={styles.inlineLabel}>
                <Checkbox checked={dark} onChange={(e) => setDark(e.target.checked)} />
                {t.darkCard}
              </label>
              <label className={styles.inlineLabel}>
                <Checkbox
                  checked={credit}
                  onChange={(e) => setCredit(e.target.checked)}
                />
                {t.showRamupodCredit}
              </label>
              <label className={styles.inlineLabel}>
                <Checkbox
                  disabled={!habit}
                  checked={privateName}
                  onChange={(e) => setPrivateName(e.target.checked)}
                />
                {t.showSelectedHabitName}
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
              void exportCard()
                .then(() => onNotify(t.landing.imageDownloaded))
                .catch(() => setError(true));
            }}
          >
            {t.downloadPng}
          </ActionButton>
          {error && <Alert variant="error">{t.couldNotExportTheCard}</Alert>}
        </>
      )}
    </Accordion>
  );
}
