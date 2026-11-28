"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { isPastCalendarDay } from "../lib/deadline";
import { cardDeadlineDay } from "../lib/report-summary";
import { categoryLabels, fieldLabels, type OpportunityCard } from "../lib/report";
import { beginInspection } from "./inspection-flow";
import { SaveButton } from "./favorites";

export default function OpportunityCards({ cards }: { cards: OpportunityCard[] }) {
  const router = useRouter();
  const [pending, transition] = useTransition();
  function inspect(url: string) {
    const destination = beginInspection(url);
    transition(() => router.push(destination));
  }
  return (
    <div className="opportunity-grid">
      {cards.map((card) => {
        const day = cardDeadlineDay(card);
        return (
        <article className="panel opportunity-card" key={card.source.url}>
          <header>
            <p className="card-type">{categoryLabels[card.category]}{card.programInfo && " · Program sayfası"}
              {!card.programInfo && card.official && " · Kayıtlı kurum kaynağı"}</p>
            <h2>
              <button className="card-open" type="button" disabled={pending} onClick={() => inspect(card.source.url)}>
                {card.title}<span className="card-arrow" aria-hidden="true">→</span>
              </button>
            </h2>
            {card.publisher && <p className="card-meta">{card.publisher}</p>}
          </header>
          {card.image && (
            <img className="opportunity-image" src={card.image.url} alt={card.image.alt} loading="lazy" referrerPolicy="no-referrer" />
          )}
          {card.summary && <p className="card-description">{card.summary.quote}</p>}
          {card.fields.deadline && <p className="card-meta"><strong>
            {card.category === "game_jam" ? "Son teslim" : fieldLabels.deadline}
          </strong> {card.fields.deadline.value}</p>}
          {day && isPastCalendarDay(day) && <p className="card-meta">Başvuru süresi geçti.</p>}
          <p className="card-meta">{new URL(card.source.url).hostname}{card.discovery === "web" && " · Canlı web araması"}</p>
          <div className="card-links">
            <a href={card.source.url} target="_blank" rel="noreferrer">Kaynağı aç <span aria-hidden="true">↗</span></a>
            {card.applicationUrl && <a href={card.applicationUrl} target="_blank" rel="noreferrer">Başvuru bağlantısı</a>}
            <SaveButton item={{ url: card.source.url, title: card.title.slice(0, 520), category: card.category,
              publisher: card.publisher?.slice(0, 240), deadline: day ?? undefined }} />
          </div>
        </article>
        );
      })}
    </div>
  );
}
