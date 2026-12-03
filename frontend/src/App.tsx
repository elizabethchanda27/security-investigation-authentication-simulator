import { useEffect, useState } from "react";
import { Briefing } from "./Briefing";
import { Compare } from "./Compare";
import { Lab } from "./Lab";
import { History } from "./History";
import { DEFAULT_SETTINGS, type Settings } from "./types";

type View = "briefing" | "lab" | "compare" | "history";

const VIEWS: { id: View; label: string }[] = [
  { id: "briefing", label: "Briefing" },
  { id: "lab", label: "Attack lab" },
  { id: "compare", label: "Comparison" },
  { id: "history", label: "History" }
];

export function App() {
  const [view, setView] = useState<View>("briefing");
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);

  useEffect(() => {
    const titles: Record<View, string> = {
      briefing: "Briefing · Login Defense Lab",
      lab: "Attack lab · Login Defense Lab",
      compare: "Comparison · Login Defense Lab",
      history: "History · Login Defense Lab"
    };
    document.title = titles[view];
  }, [view]);

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="mark" aria-hidden="true" />
          <div>
            <p className="eyebrow">COMP 435</p>
            <strong>Login Defense Lab</strong>
          </div>
        </div>
        <nav aria-label="Sections">
          {VIEWS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-current={view === item.id ? "page" : undefined}
              onClick={() => setView(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      <main>
        {view === "briefing" ? <Briefing onOpenLab={() => setView("lab")} /> : null}
        {view === "lab" ? <Lab settings={settings} onChange={setSettings} /> : null}
        {view === "compare" ? (
          <Compare settings={settings} onChange={setSettings} />
        ) : null}
        {view === "history" ? <History /> : null}
      </main>

      <footer>
        <span>Elizabeth Chanda · Jenny Nguyen</span>
      </footer>
    </div>
  );
}
