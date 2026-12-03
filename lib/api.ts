export type Results = {
  kpm: number;
  wpm: number;
  raw_wpm: number;
  accuracy: number;
  mistakes: number;
  score: number;
  correct_chars: number;
  keystrokes: number;
  elapsed_seconds: number;
  simulated: boolean;
};

export type SimulateInput = {
  duration_seconds: number;
  kpm: number | null;
  wpm: number | null;
  accuracy: number | null;
  mistakes: number | null;
  score: number | null;
};

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      ...init,
      headers: { "Content-Type": "application/json", ...init?.headers },
    });
  } catch {
    throw new Error("De server is niet bereikbaar. Draait de Rust-backend?");
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(body?.error ?? "De server is niet bereikbaar. Draait de Rust-backend?");
  }
  return body as T;
}

export const fetchText = (exclude?: number) =>
  call<{ id: number; text: string }>(`/api/text${exclude === undefined ? "" : `?exclude=${exclude}`}`);

export const scoreTest = (body: {
  elapsed_seconds: number;
  correct_chars: number;
  typed_chars: number;
  keystrokes: number;
  errors: number;
}) => call<Results>("/api/score", { method: "POST", body: JSON.stringify(body) });

export const simulate = (body: SimulateInput) =>
  call<Results>("/api/simulate", { method: "POST", body: JSON.stringify(body) });
