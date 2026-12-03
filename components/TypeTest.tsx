"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { fetchText, scoreTest, simulate, type Results } from "@/lib/api";
import Keyboard from "@/components/Keyboard";

type Screen = "start" | "demo" | "test" | "results";

const DURATIONS = [60, 120, 180];
const LINE_HEIGHT = 44; // px, one line of the text window

function formatTime(s: number) {
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${m}:${r.toString().padStart(2, "0")}`;
}

export default function TypeTest() {
  const [screen, setScreen] = useState<Screen>("start");
  const [duration, setDuration] = useState(60);
  const [demoResults, setDemoResults] = useState<Results | null>(null);
  const [results, setResults] = useState<Results | null>(null);

  return (
    <div className="mx-auto flex min-h-screen max-w-3xl flex-col px-5 py-10">
      <header className="mb-8 flex items-center justify-between">
        <button onClick={() => setScreen("start")} className="text-xl font-bold tracking-tight">
          Type<span className="text-accent">trainer</span>
        </button>
        <span className="text-sm text-ink/60">Typetest</span>
      </header>

      <main className="flex-1">
        {screen === "start" && (
          <StartScreen
            duration={duration}
            setDuration={setDuration}
            onStart={() => {
              setDemoResults(null);
              setScreen("test");
            }}
            onDemo={() => setScreen("demo")}
          />
        )}
        {screen === "demo" && (
          <DemoConfig
            duration={duration}
            setDuration={setDuration}
            onBack={() => setScreen("start")}
            onStart={(r) => {
              setDemoResults(r);
              setScreen("test");
            }}
          />
        )}
        {screen === "test" && (
          <TestScreen
            duration={duration}
            demoResults={demoResults}
            onFinish={(r) => {
              setResults(r);
              setScreen("results");
            }}
            onQuit={() => setScreen("start")}
          />
        )}
        {screen === "results" && results && (
          <ResultsScreen
            results={results}
            onRetry={() => setScreen(results.simulated ? "demo" : "test")}
            onHome={() => setScreen("start")}
          />
        )}
      </main>

      <footer className="mt-10 text-center text-xs text-ink/50">
        Oefenproject. Resultaten worden alleen in je browser getoond en nergens opgeslagen.
      </footer>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function Card({ children }: { children: React.ReactNode }) {
  return <div className="rounded-2xl bg-white p-8 shadow-sm ring-1 ring-ink/10">{children}</div>;
}

function DurationPicker({ duration, setDuration }: { duration: number; setDuration: (d: number) => void }) {
  return (
    <div className="flex gap-2">
      {DURATIONS.map((d) => (
        <button
          key={d}
          onClick={() => setDuration(d)}
          className={`rounded-lg px-4 py-2 text-sm font-medium ring-1 transition ${
            duration === d ? "bg-accent text-white ring-accent" : "bg-white ring-ink/15 hover:ring-ink/40"
          }`}
        >
          {d / 60} min
        </button>
      ))}
    </div>
  );
}

function StartScreen(props: {
  duration: number;
  setDuration: (d: number) => void;
  onStart: () => void;
  onDemo: () => void;
}) {
  return (
    <Card>
      <h1 className="text-3xl font-bold">Hoe snel typ jij?</h1>
      <p className="mt-3 text-ink/70">
        Typ de tekst zo snel en nauwkeurig mogelijk over. De tijd begint te lopen bij je eerste
        toetsaanslag. Fouten kun je herstellen met de backspace, maar elke foute aanslag telt mee
        voor je nauwkeurigheid.
      </p>
      <div className="mt-6">
        <div className="mb-2 text-sm font-medium">Duur van de test</div>
        <DurationPicker duration={props.duration} setDuration={props.setDuration} />
      </div>
      <div className="mt-8 flex flex-wrap gap-3">
        <button onClick={props.onStart} className="rounded-lg bg-accent px-6 py-3 font-semibold text-white hover:brightness-110">
          Start test
        </button>
        <button onClick={props.onDemo} className="rounded-lg px-6 py-3 font-semibold ring-1 ring-ink/20 hover:ring-ink/40">
          Demomodus
        </button>
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ */

type DemoFields = { kpm: string; wpm: string; accuracy: string; mistakes: string; score: string };
const EMPTY_FIELDS: DemoFields = { kpm: "", wpm: "", accuracy: "", mistakes: "", score: "" };

function DemoConfig(props: {
  duration: number;
  setDuration: (d: number) => void;
  onBack: () => void;
  onStart: (r: Results) => void;
}) {
  const [fields, setFields] = useState<DemoFields>(EMPTY_FIELDS);
  const [preview, setPreview] = useState<Results | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const num = (s: string) => (s.trim() === "" ? null : Number(s.replace(",", ".")));
    const input = {
      duration_seconds: props.duration,
      kpm: num(fields.kpm),
      wpm: num(fields.wpm),
      accuracy: num(fields.accuracy),
      mistakes: num(fields.mistakes),
      score: num(fields.score),
    };
    if (Object.values(input).some((v) => typeof v === "number" && Number.isNaN(v))) {
      setPreview(null);
      setError("Gebruik alleen getallen.");
      return;
    }
    if (input.mistakes !== null) input.mistakes = Math.max(0, Math.round(input.mistakes));
    if (input.score !== null) input.score = Math.max(0, Math.round(input.score));
    const filled = [input.kpm, input.wpm, input.accuracy, input.mistakes, input.score].filter((v) => v !== null).length;
    if (filled < 2) {
      setPreview(null);
      setError("Vul minstens twee waarden in. De rest wordt berekend.");
      return;
    }
    let cancelled = false;
    const t = setTimeout(() => {
      simulate(input)
        .then((r) => {
          if (cancelled) return;
          setPreview(r);
          setError(null);
        })
        .catch((e: Error) => {
          if (cancelled) return;
          setPreview(null);
          setError(e.message);
        });
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [fields, props.duration]);

  const field = (key: keyof DemoFields, label: string, suffix?: string, hint?: string) => (
    <label className="block">
      <span className="mb-1 block text-sm font-medium">{label}</span>
      <div className="flex items-center rounded-lg bg-white ring-1 ring-ink/20 focus-within:ring-2 focus-within:ring-accent">
        <input
          inputMode="decimal"
          value={fields[key]}
          placeholder={preview && hint ? String(hint) : "auto"}
          onChange={(e) => setFields((f) => ({ ...f, [key]: e.target.value }))}
          className="w-full rounded-lg bg-transparent px-3 py-2 outline-none placeholder:text-ink/35"
        />
        {suffix && <span className="pr-3 text-sm text-ink/50">{suffix}</span>}
      </div>
    </label>
  );

  return (
    <Card>
      <div className="mb-4 inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-amber-800">
        Demomodus · gesimuleerd
      </div>
      <h1 className="text-2xl font-bold">Stel een gesimuleerde uitslag in</h1>
      <p className="mt-2 text-sm text-ink/70">
        Vul twee of meer waarden in. Lege velden worden berekend. Na de test zie je deze waarden
        in plaats van je echte resultaat, duidelijk gemarkeerd als simulatie. Gebruik aanslagen
        per minuut of WPM, niet allebei.
      </p>

      <div className="mt-6">
        <div className="mb-2 text-sm font-medium">Duur van de test</div>
        <DurationPicker duration={props.duration} setDuration={props.setDuration} />
      </div>

      <div className="mt-6 grid grid-cols-2 gap-4">
        {field("kpm", "Aanslagen per minuut", undefined, preview ? String(preview.kpm) : undefined)}
        {field("wpm", "Typesnelheid", "WPM", preview ? String(preview.wpm) : undefined)}
        {field("accuracy", "Nauwkeurigheid", "%", preview ? String(preview.accuracy) : undefined)}
        {field("mistakes", "Aantal fouten", undefined, preview ? String(preview.mistakes) : undefined)}
        {field("score", "Eindscore", undefined, preview ? String(preview.score) : undefined)}
      </div>

      <div className="mt-4 min-h-6 text-sm">
        {error ? (
          <span className="text-ink/60">{error}</span>
        ) : preview ? (
          <span className="text-ink/70">
            Berekend: {preview.kpm} aanslagen per minuut · {preview.accuracy}% · {preview.mistakes} fouten · score{" "}
            {preview.score}
          </span>
        ) : null}
      </div>

      <div className="mt-6 flex gap-3">
        <button
          disabled={!preview}
          onClick={() => preview && props.onStart(preview)}
          className="rounded-lg bg-accent px-6 py-3 font-semibold text-white enabled:hover:brightness-110 disabled:opacity-40"
        >
          Start test
        </button>
        <button onClick={props.onBack} className="rounded-lg px-6 py-3 font-semibold ring-1 ring-ink/20 hover:ring-ink/40">
          Terug
        </button>
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ */

function TestScreen(props: {
  duration: number;
  demoResults: Results | null;
  onFinish: (r: Results) => void;
  onQuit: () => void;
}) {
  const { duration, demoResults, onFinish } = props;
  const [text, setText] = useState<{ id: number; text: string } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [finishing, setFinishing] = useState(false);
  const [finishError, setFinishError] = useState<string | null>(null);
  const keystrokes = useRef(0);
  const errors = useRef(0);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const currentRef = useRef<HTMLSpanElement>(null);
  const textBoxRef = useRef<HTMLDivElement>(null);
  const [line, setLine] = useState(0);
  const lastId = useRef<number | undefined>(undefined);

  const load = useCallback(() => {
    setText(null);
    setLoadError(null);
    setTyped("");
    setStartedAt(null);
    setFinishing(false);
    setFinishError(null);
    setLine(0);
    keystrokes.current = 0;
    errors.current = 0;
    fetchText(lastId.current)
      .then((t) => {
        lastId.current = t.id;
        setText(t);
        setTimeout(() => inputRef.current?.focus(), 0);
      })
      .catch((e: Error) => setLoadError(e.message));
  }, []);

  useEffect(load, [load]);

  const elapsed = startedAt ? Math.min((now - startedAt) / 1000, duration) : 0;
  const remaining = duration - elapsed;

  const finish = useCallback(
    (finalTyped: string, elapsedSeconds: number) => {
      if (!text) return;
      setFinishing(true);
      if (demoResults) {
        onFinish(demoResults);
        return;
      }
      let correct = 0;
      for (let i = 0; i < finalTyped.length; i++) if (finalTyped[i] === text.text[i]) correct++;
      scoreTest({
        elapsed_seconds: elapsedSeconds,
        correct_chars: correct,
        typed_chars: finalTyped.length,
        keystrokes: keystrokes.current,
        errors: errors.current,
      })
        .then(onFinish)
        .catch((e: Error) => setFinishError(e.message));
    },
    [text, demoResults, onFinish],
  );

  // Timer
  useEffect(() => {
    if (!startedAt || finishing) return;
    const id = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(id);
  }, [startedAt, finishing]);

  useEffect(() => {
    if (startedAt && !finishing && remaining <= 0) finish(typed, duration);
  }, [remaining, startedAt, finishing, finish, typed, duration]);

  // Keep the line with the current letter at the top of the text window.
  useLayoutEffect(() => {
    const el = currentRef.current;
    const box = textBoxRef.current;
    if (!el || !box) return;
    const top = el.getBoundingClientRect().top - box.getBoundingClientRect().top;
    setLine(Math.max(0, Math.round(top / LINE_HEIGHT)));
  }, [typed, text]);

  const onChange = (value: string) => {
    if (!text || finishing) return;
    value = value.replace(/\r?\n/g, " ").slice(0, text.text.length);
    if (!startedAt && value.length > 0) {
      const t = Date.now();
      setStartedAt(t);
      setNow(t);
    }
    if (value.length > typed.length) {
      for (let i = typed.length; i < value.length; i++) {
        keystrokes.current++;
        if (value[i] !== text.text[i]) errors.current++;
      }
    }
    setTyped(value);
    if (value.length === text.text.length) {
      const secs = startedAt ? (Date.now() - startedAt) / 1000 : 0;
      finish(value, Math.min(secs, duration));
    }
  };

  const progress = text ? typed.length / text.text.length : 0;
  const nextChar = text ? text.text[typed.length] : undefined;

  return (
    <Card>
      <div className="mb-5 flex items-center justify-between">
        <div>
          <div className="text-xs uppercase tracking-wide text-ink/50">Resterende tijd</div>
          <div className={`font-mono text-3xl font-bold tabular-nums ${remaining <= 10 && startedAt ? "text-bad" : ""}`}>
            {formatTime(Math.ceil(remaining))}
          </div>
        </div>
        {demoResults && (
          <div className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-amber-800">
            Demomodus
          </div>
        )}
        <div className="flex gap-2">
          <button onClick={load} className="rounded-lg px-4 py-2 text-sm font-semibold ring-1 ring-ink/20 hover:ring-ink/40">
            Opnieuw
          </button>
          <button onClick={props.onQuit} className="rounded-lg px-4 py-2 text-sm font-semibold ring-1 ring-ink/20 hover:ring-ink/40">
            Stoppen
          </button>
        </div>
      </div>

      <div className="mb-1 flex justify-between text-xs text-ink/50">
        <span>Voortgang tekst</span>
        <span>{Math.round(progress * 100)}%</span>
      </div>
      <div className="mb-3 h-2 overflow-hidden rounded-full bg-ink/10">
        <div className="h-full bg-accent transition-[width] duration-150" style={{ width: `${progress * 100}%` }} />
      </div>
      <div className="mb-6 h-1 overflow-hidden rounded-full bg-ink/10">
        <div className="h-full bg-ink/40" style={{ width: `${(elapsed / duration) * 100}%` }} />
      </div>

      {loadError && (
        <div className="rounded-lg bg-red-50 p-4 text-sm text-bad">
          {loadError}{" "}
          <button onClick={load} className="underline">
            Probeer opnieuw
          </button>
        </div>
      )}

      {!text && !loadError && <div className="py-10 text-center text-ink/50">Tekst laden…</div>}

      {text && (
        <div className="relative">
          <div
            ref={textBoxRef}
            className="relative h-[132px] cursor-text overflow-hidden rounded-xl bg-paper px-5 py-2"
            onClick={() => inputRef.current?.focus()}
          >
            <p
              className="select-none font-mono text-lg tracking-[0.08em] transition-transform duration-200"
              style={{ lineHeight: `${LINE_HEIGHT}px`, transform: `translateY(-${line * LINE_HEIGHT}px)` }}
            >
              {Array.from(text.text).map((ch, i) => {
                let cls = "text-ink/40";
                if (i < typed.length) cls = typed[i] === ch ? "text-good" : "bg-bad/15 text-bad rounded-sm";
                const current = i === typed.length;
                return (
                  <span
                    key={i}
                    ref={current ? currentRef : undefined}
                    className={`${cls} ${current ? "underline decoration-accent decoration-2 underline-offset-8" : ""}`}
                  >
                    {ch}
                  </span>
                );
              })}
            </p>
            <textarea
              ref={inputRef}
              value={typed}
              onChange={(e) => onChange(e.target.value)}
              onPaste={(e) => e.preventDefault()}
              onDrop={(e) => e.preventDefault()}
              autoCapitalize="off"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              aria-label="Typ hier de tekst"
              className="absolute inset-0 h-full w-full resize-none opacity-0"
            />
            {!startedAt && (
              <div className="absolute inset-0 flex items-center justify-center bg-paper/90 p-6">
                <div className="max-w-sm rounded-xl bg-white p-5 text-center shadow-md ring-1 ring-ink/10">
                  <p className="font-semibold">Begin met typen om de tijd te starten.</p>
                  <p className="mt-2 text-sm text-ink/70">
                    Je mag fouten verbeteren met de backspace.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {text && <Keyboard next={nextChar} />}

      {finishError && (
        <div className="mt-6 rounded-lg bg-red-50 p-4 text-sm text-bad">
          {finishError}{" "}
          <button onClick={() => finish(typed, elapsed)} className="underline">
            Probeer opnieuw
          </button>
        </div>
      )}
    </Card>
  );
}

/* ------------------------------------------------------------------ */

function Stat({ label, value, big }: { label: string; value: string; big?: boolean }) {
  return (
    <div className="rounded-xl bg-paper p-4">
      <div className="text-xs uppercase tracking-wide text-ink/50">{label}</div>
      <div className={`font-bold tabular-nums ${big ? "text-4xl" : "text-2xl"}`}>{value}</div>
    </div>
  );
}

function feedback(r: Results): string {
  if (r.mistakes > 3 && r.kpm >= 100)
    return "Je tempo is goed, maar je maakt nog veel fouten. Typ iets rustiger en verbeter fouten meteen.";
  if (r.kpm < 100) return "Goed bezig. Blijf oefenen en probeer de toetsen te onthouden zonder naar je handen te kijken.";
  if (r.mistakes === 0 && r.kpm >= 200) return "Heel sterk: snel en zonder fouten.";
  return "Mooi resultaat. Oefen door, dan worden de snelheid en nauwkeurigheid steeds beter.";
}

function ResultsScreen(props: { results: Results; onRetry: () => void; onHome: () => void }) {
  const r = props.results;
  return (
    <div className="relative overflow-hidden rounded-2xl bg-white p-8 shadow-sm ring-1 ring-ink/10">
      {r.simulated && (
        <>
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center text-8xl font-black uppercase tracking-widest text-amber-500/20 -rotate-[20deg] select-none"
          >
            Simulatie
          </div>
          <div className="relative mb-6 rounded-lg border-2 border-amber-400 bg-amber-50 p-4 text-sm text-amber-900">
            <strong>Gesimuleerd resultaat.</strong> Deze waarden zijn handmatig ingevoerd in de
            demomodus en zijn niet gemeten. Dit is geen echte of geverifieerde uitslag.
          </div>
        </>
      )}
      <div className="relative">
        <h1 className="text-2xl font-bold">{r.simulated ? "Uitslag (simulatie)" : "Jouw uitslag"}</h1>

        <div className="mt-6 grid grid-cols-2 gap-4">
          <Stat big label="Aanslagen per minuut" value={String(r.kpm)} />
          <Stat big label="Fouten" value={String(r.mistakes)} />
        </div>
        <p className="mt-4 rounded-xl bg-paper p-4 text-sm text-ink/80">{feedback(r)}</p>

        <div className="mt-4 grid grid-cols-2 gap-4">
          <Stat label="Typesnelheid (WPM)" value={`${r.wpm}`} />
          <Stat label="Nauwkeurigheid" value={`${r.accuracy}%`} />
          <Stat label="Eindscore" value={String(r.score)} />
          <Stat label="Bruto snelheid" value={`${r.raw_wpm} WPM`} />
          <Stat label="Aanslagen totaal" value={String(r.keystrokes)} />
          <Stat label="Tijd" value={formatTime(r.elapsed_seconds)} />
        </div>
        <p className="mt-4 text-xs text-ink/50">
          Aanslagen per minuut = correct getypte tekens per minuut. WPM = aanslagen / 5. Score = WPM × (nauwkeurigheid)² × 10.
        </p>
        <div className="mt-8 flex gap-3">
          <button onClick={props.onRetry} className="rounded-lg bg-accent px-6 py-3 font-semibold text-white hover:brightness-110">
            Opnieuw proberen
          </button>
          <button onClick={props.onHome} className="rounded-lg px-6 py-3 font-semibold ring-1 ring-ink/20 hover:ring-ink/40">
            Naar start
          </button>
        </div>
      </div>
    </div>
  );
}
