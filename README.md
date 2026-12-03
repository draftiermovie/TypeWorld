# Typetrainer – Typetest

A Dutch typing test with its own original design. The frontend is Next.js (TypeScript, Tailwind CSS) and the backend is Rust (axum).

## Requirements

- Node.js 20+ and pnpm
- Rust (cargo) 1.85+

## Run

```bash
pnpm install
pnpm dev
```

`pnpm dev` starts both:

- the Rust backend on http://127.0.0.1:8787 (port can be changed with `BACKEND_PORT`)
- Next.js on http://localhost:3000, which forwards `/api/*` to the backend (target can be changed with `BACKEND_URL`)

Other scripts: `pnpm build`, `pnpm start` and `pnpm test:api` (Rust unit tests).

## Features

- **Normal test**: 1, 2 or 3 minutes. The timer starts at your first keystroke. Correct characters turn green, mistakes are shown in red, and a blinking cursor marks your position. There are progress bars for text and time, and a restart button.
- **Demo mode**: enter two or more of WPM, accuracy, mistakes and final score, and the backend works out the rest. After the test, the results screen shows these values with a clear "Gesimuleerd resultaat" banner and a SIMULATIE watermark. Nothing is stored or sent anywhere else.

## Calculations (`backend/src/stats.rs`)

| Statistic | Formula |
|---|---|
| WPM (net) | correct characters / 5 / minutes |
| Raw WPM | typed characters / 5 / minutes |
| Accuracy | (keystrokes − wrong keystrokes) / keystrokes × 100 |
| Score | WPM × (accuracy/100)² × 10 |

## API

| Route | Description |
|---|---|
| `GET /api/text?exclude=<id>` | random practice text |
| `POST /api/score` | real result from keystroke counts |
| `POST /api/simulate` | completes a simulated result (`simulated: true`) |
