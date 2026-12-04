"use client";

import { Check, Circle, CircleHelp, Lightbulb } from "lucide-react";
import { dateLabel, type Card, type Language, type Labels } from "../lib/api";
import { useCopy, useSettings } from "./providers";

export const statusIcons = { independent: Check, with_help: CircleHelp, not_assessed: Circle };

export function localized(labels: Labels, lang: Language) {
  return labels[lang] ?? labels.en ?? labels.hi ?? labels.mr ?? "";
}

export function CardView({
  card,
  bilingual = false,
  language,
}: {
  card: Card;
  bilingual?: boolean;
  language?: Language;
}) {
  const copy = useCopy();
  const { lang } = useSettings();
  const labels = (value: Labels) =>
    bilingual ? (
      card.languages.map((key) => (
        <span key={key} lang={key} className="block">
          {value[key]}
        </span>
      ))
    ) : (
      <span lang={language ?? lang}>{localized(value, language ?? lang)}</span>
    );

  return (
    <article className="panel stack card-preview">
      <div className="stack">
        <p className="muted">
          {card.from_centre}
          {card.date ? " · " + dateLabel(card.date, lang) : ""}
        </p>
        <h2>{card.first_name}</h2>
      </div>
      {card.probes.length > 0 && (
        <section className="notice stack">
          <h3 className="row">
            <Lightbulb size={18} />
            {copy("Suggested first activity", "पहली सुझाई गई गतिविधि", "सुचवलेली पहिली कृती")}
          </h3>
          {card.probes.map((probe) => (
            <p key={probe.skill_id}>{labels(probe.activity)}</p>
          ))}
        </section>
      )}
      <div className="stack">
        {card.groups.map((group) => {
          const Icon = statusIcons[group.status];
          return (
            <section key={group.status} className="stack">
              <h3 className="status-chip" data-state={group.status}>
                <Icon size={17} />
                {labels(group.label)}
              </h3>
              {group.skills.length ? (
                <ul className="list-disc pl-5">
                  {group.skills.map((skill) => (
                    <li key={skill.skill_id}>{labels(skill.label)}</li>
                  ))}
                </ul>
              ) : (
                <span className="muted">—</span>
              )}
            </section>
          );
        })}
      </div>
      <p className="muted text-sm">{labels(card.footer)}</p>
    </article>
  );
}
