"use client";

type Key = { id: string; base?: string; shift?: string; label?: string; w?: number; left?: boolean };

const k = (base: string, shift: string, left: boolean): Key => ({ id: base, base, shift, left });
const letter = (c: string, left: boolean): Key => ({ id: c, base: c, shift: c.toUpperCase(), left });

const ROWS: Key[][] = [
  [
    k("`", "~", true), k("1", "!", true), k("2", "@", true), k("3", "#", true), k("4", "$", true),
    k("5", "%", true), k("6", "^", false), k("7", "&", false), k("8", "*", false), k("9", "(", false),
    k("0", ")", false), k("-", "_", false), k("=", "+", false), { id: "backspace", label: "⌫", w: 2 },
  ],
  [
    { id: "tab", label: "Tab", w: 1.5 },
    ..."qwert".split("").map((c) => letter(c, true)),
    ..."yuiop".split("").map((c) => letter(c, false)),
    k("[", "{", false), k("]", "}", false), { ...k("\\", "|", false), w: 1.5 },
  ],
  [
    { id: "caps", label: "Caps", w: 1.75 },
    ..."asdfg".split("").map((c) => letter(c, true)),
    ..."hjkl".split("").map((c) => letter(c, false)),
    k(";", ":", false), k("'", '"', false), { id: "enter", label: "Enter", w: 2.25 },
  ],
  [
    { id: "shiftL", label: "Shift", w: 2.25 },
    ..."zxcvb".split("").map((c) => letter(c, true)),
    ..."nm".split("").map((c) => letter(c, false)),
    k(",", "<", false), k(".", ">", false), k("/", "?", false),
    { id: "shiftR", label: "Shift", w: 2.75 },
  ],
  [{ id: "space", base: " ", label: "", w: 6.25 }],
];

const LOOKUP = new Map<string, { id: string; shift: boolean; left: boolean }>();
for (const row of ROWS)
  for (const key of row) {
    if (key.base !== undefined) LOOKUP.set(key.base, { id: key.id, shift: false, left: !!key.left });
    if (key.shift !== undefined) LOOKUP.set(key.shift, { id: key.id, shift: true, left: !!key.left });
  }

/** On-screen keyboard that highlights the key (and Shift) needed for `next`. */
export default function Keyboard({ next }: { next: string | undefined }) {
  const hit = next === undefined ? undefined : LOOKUP.get(next);
  // Shift is pressed with the hand that is not typing the key.
  const shiftId = hit?.shift ? (hit.left ? "shiftR" : "shiftL") : undefined;

  return (
    <div className="mx-auto mt-6 w-full max-w-[640px] select-none" aria-hidden>
      {ROWS.map((row, r) => (
        <div key={r} className="mb-1 flex justify-center gap-1">
          {row.map((key) => {
            const active = key.id === hit?.id || key.id === shiftId;
            const isLetter = key.base && /^[a-z]$/.test(key.base);
            return (
              <div
                key={key.id}
                style={{ flexGrow: key.w ?? 1, flexBasis: 0 }}
                className={`relative flex h-10 min-w-0 flex-col items-center justify-center rounded-md text-[11px] leading-tight transition-colors duration-100 ${
                  active
                    ? "bg-accent text-white shadow-[0_2px_0_0_#1d4fa3]"
                    : "bg-white text-ink/60 shadow-[0_2px_0_0_rgba(29,36,51,0.15)] ring-1 ring-ink/10"
                }`}
              >
                {key.label !== undefined ? (
                  <span>{key.label}</span>
                ) : isLetter ? (
                  <span className="text-xs font-medium">{key.base!.toUpperCase()}</span>
                ) : (
                  <>
                    <span>{key.shift}</span>
                    <span>{key.base}</span>
                  </>
                )}
                {(key.id === "f" || key.id === "j") && (
                  <span className={`absolute bottom-1 h-0.5 w-2 rounded ${active ? "bg-white" : "bg-ink/30"}`} />
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
