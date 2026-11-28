"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { homeSearch, searchQuery } from "../lib/account-path";
import { suggestionShortcuts } from "../lib/profile";
import { usePreferences } from "./preferences";
import OpportunityForm from "./opportunity-form";
import DiscoveryResults from "./sonuclar/results";

export default function HomeSearch() {
  const query = searchQuery(useSearchParams().get("q"));
  const requested = useRef("");
  const heading = useRef<HTMLHeadingElement>(null);
  const { signedIn, preferences, profile } = usePreferences();
  const shortcuts = signedIn && preferences.suggestions ? suggestionShortcuts(profile) : [];

  function moveToResults() {
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({
      block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }

  function submit(value: string) {
    if (value === query) { moveToResults(); return; }
    requested.current = value;
    window.history.pushState(null, "", homeSearch(value));
  }

  useEffect(() => {
    if (query && requested.current === query) {
      requested.current = "";
      moveToResults();
    }
  }, [query]);

  return <main id="icerik" className="home">
    <section className={"hero " + (query ? "hero-results" : "")} aria-labelledby="hero-title">
      <div className="light-fabric" aria-hidden="true" />
      <div className="shell hero-inner">
        <div className="hero-copy">
          <h1 id="hero-title">Başvurmadan önce <span>kaynağına bak.</span></h1>
          <p>Burs, staj ve yarışmaları keşfet. Başvuru tarihini, ücretleri ve koşulları resmî kaynaklarla karşılaştır.</p>
          <OpportunityForm key={query} initialValue={query} onSearch={submit} />
          {shortcuts.length > 0 && <nav className="profile-shortcuts" aria-label="Profiline göre öneriler">
            <span>Profiline göre:</span>
            {shortcuts.map(({ query: target, label }) => <a key={target} className="shortcut" href={homeSearch(target)}
              aria-current={target === query ? "true" : undefined}
              onClick={(event) => { event.preventDefault(); submit(target); }}>{label} <span aria-hidden="true">→</span></a>)}
          </nav>}
        </div>
        {!query && <div className="hero-character" aria-hidden="true">
          <img src="/firsatpusula-karakter.webp" width={871} height={900} alt="" fetchPriority="high" />
        </div>}
      </div>
    </section>
    {query && <section className="shell home-results" aria-labelledby="results-title">
      <h2 id="results-title" ref={heading} tabIndex={-1}>“{query}” için fırsatlar</h2>
      <DiscoveryResults key={query} query={query} />
    </section>}
  </main>;
}
