"use client";

import { useState } from "react";
import { Bookmark, Check, Plus, Star } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { TextAreaField, TextField } from "@/components/ui/text-field";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { makeStudioId } from "../store/storage";
import type { CompanyResearch, InterviewProject } from "../types";
import styles from "../styles.module.css";

type StudioDict = Dictionary["interviewStudio"];

export function ResearchTab({
  project,
  t,
  onUpdateProject,
}: {
  project: InterviewProject;
  t: StudioDict;
  onUpdateProject: (updater: (prev: InterviewProject) => InterviewProject) => void;
}) {
  const [subTab, setSubTab] = useState<"company" | "interviewer_q">("company");
  const [customQ, setCustomQ] = useState("");
  const lang = project.language;

  const updateResearch = <K extends keyof CompanyResearch>(
    key: K,
    value: CompanyResearch[K]
  ) => {
    onUpdateProject((prev) => ({
      ...prev,
      research: { ...prev.research, [key]: value },
    }));
  };

  const addInterviewerQuestion = () => {
    const trimmed = customQ.trim();
    if (!trimmed) return;
    onUpdateProject((prev) => ({
      ...prev,
      interviewerQuestions: [
        {
          id: makeStudioId("iq"),
          category: "role_expectations",
          stage: prev.interviewType,
          text: { en: trimmed, id: trimmed },
          bookmarked: true,
          shortlisted: true,
          answered: false,
          interviewerResponse: "",
          isCustom: true,
        },
        ...prev.interviewerQuestions,
      ],
    }));
    setCustomQ("");
  };

  return (
    <div className={styles.sectionStack}>
      <SegmentedTabs<"company" | "interviewer_q">
        ariaLabel={t.tabs.research}
        value={subTab}
        onChange={setSubTab}
        size="sm"
        options={[
          { value: "company", label: t.research.tabCompany },
          {
            value: "interviewer_q",
            label: `${t.research.tabInterviewerQ} (${
              project.interviewerQuestions.filter((q) => q.shortlisted).length
            })`,
          },
        ]}
      />

      {subTab === "company" ? (
        <div className={styles.twoColGrid}>
          <section className={styles.panelCard}>
            <h3 className={styles.cardTitle}>{t.research.companyOverview}</h3>
            <div className={styles.fieldGrid}>
              <TextField
                label={t.research.fields.website}
                placeholder="https://..."
                value={project.research.website}
                onChange={(e) => updateResearch("website", e.target.value)}
              />
              <TextField
                label={t.research.fields.industry}
                value={project.research.industry}
                onChange={(e) => updateResearch("industry", e.target.value)}
              />
            </div>
            <TextAreaField
              label={t.research.fields.products}
              rows={2}
              value={project.research.products}
              onChange={(e) => updateResearch("products", e.target.value)}
            />
            <TextAreaField
              label={t.research.fields.mission}
              rows={2}
              value={project.research.mission}
              onChange={(e) => updateResearch("mission", e.target.value)}
            />
            <TextAreaField
              label={t.research.fields.customers}
              rows={2}
              value={project.research.customers}
              onChange={(e) => updateResearch("customers", e.target.value)}
            />
            <TextAreaField
              label={t.research.fields.recentNews}
              rows={2}
              value={project.research.recentNews}
              onChange={(e) => updateResearch("recentNews", e.target.value)}
            />
          </section>

          <section className={styles.sectionStack}>
            <div className={styles.panelCard}>
              <h3 className={styles.cardTitle}>{t.research.whyCompany}</h3>
              <TextAreaField
                label={t.research.fields.whyInterest}
                rows={2}
                value={project.research.whyInterest}
                onChange={(e) => updateResearch("whyInterest", e.target.value)}
              />
              <TextAreaField
                label={t.research.fields.whyAlignment}
                rows={2}
                value={project.research.whyAlignment}
                onChange={(e) => updateResearch("whyAlignment", e.target.value)}
              />
              <TextAreaField
                label={t.research.fields.whyContribution}
                rows={2}
                value={project.research.whyContribution}
                onChange={(e) => updateResearch("whyContribution", e.target.value)}
              />
            </div>

            <div className={styles.panelCard}>
              <h3 className={styles.cardTitle}>{t.research.interviewerResearch}</h3>
              <div className={styles.fieldGrid}>
                <TextField
                  label={t.research.fields.interviewerName}
                  value={project.research.interviewerName}
                  onChange={(e) => updateResearch("interviewerName", e.target.value)}
                />
                <TextField
                  label={t.research.fields.interviewerRole}
                  value={project.research.interviewerRole}
                  onChange={(e) => updateResearch("interviewerRole", e.target.value)}
                />
              </div>
              <TextAreaField
                label={t.research.fields.interviewerTopics}
                rows={2}
                value={project.research.interviewerTopics}
                onChange={(e) => updateResearch("interviewerTopics", e.target.value)}
              />
            </div>
          </section>
        </div>
      ) : (
        <div className={styles.sectionStack}>
          <div className={styles.inlineForm}>
            <TextField
              variant="compact"
              placeholder={t.research.addCustomQ}
              aria-label={t.research.addCustomQ}
              value={customQ}
              onChange={(e) => setCustomQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addInterviewerQuestion();
                }
              }}
              fieldClassName={styles.flexField}
            />
            <ActionButton variant="primary" size="sm" onClick={addInterviewerQuestion}>
              <Plus size={14} aria-hidden="true" />
              {t.actions.add}
            </ActionButton>
          </div>

          <div className={styles.storyGrid}>
            {project.interviewerQuestions.map((iq) => (
              <article key={iq.id} className={styles.panelCard}>
                <div className={styles.cardHeader}>
                  <span className={styles.badge}>{iq.category.replace("_", " ")}</span>
                  <div className={styles.actions}>
                    <ActionButton
                      size="sm"
                      iconOnly
                      active={iq.shortlisted}
                      aria-label={t.research.shortlist}
                      onClick={() =>
                        onUpdateProject((prev) => ({
                          ...prev,
                          interviewerQuestions: prev.interviewerQuestions.map((item) =>
                            item.id === iq.id
                              ? { ...item, shortlisted: !item.shortlisted }
                              : item
                          ),
                        }))
                      }
                    >
                      <Star size={14} aria-hidden="true" />
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      iconOnly
                      active={iq.bookmarked}
                      aria-label={t.questions.bookmarkedOnly}
                      onClick={() =>
                        onUpdateProject((prev) => ({
                          ...prev,
                          interviewerQuestions: prev.interviewerQuestions.map((item) =>
                            item.id === iq.id
                              ? { ...item, bookmarked: !item.bookmarked }
                              : item
                          ),
                        }))
                      }
                    >
                      <Bookmark size={14} aria-hidden="true" />
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      iconOnly
                      active={iq.answered}
                      aria-label={t.research.answered}
                      onClick={() =>
                        onUpdateProject((prev) => ({
                          ...prev,
                          interviewerQuestions: prev.interviewerQuestions.map((item) =>
                            item.id === iq.id
                              ? { ...item, answered: !item.answered }
                              : item
                          ),
                        }))
                      }
                    >
                      <Check size={14} aria-hidden="true" />
                    </ActionButton>
                  </div>
                </div>
                <strong className={styles.interviewerQText}>{iq.text[lang]}</strong>
                <TextAreaField
                  label={t.research.fields.interviewerNotes}
                  rows={2}
                  value={iq.interviewerResponse}
                  onChange={(e) =>
                    onUpdateProject((prev) => ({
                      ...prev,
                      interviewerQuestions: prev.interviewerQuestions.map((item) =>
                        item.id === iq.id
                          ? { ...item, interviewerResponse: e.target.value }
                          : item
                      ),
                    }))
                  }
                />
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
