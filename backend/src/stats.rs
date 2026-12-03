//! Scoring rules shared by real and simulated results.
//!
//! - Aanslagen per minuut = correct getypte tekens / minuten
//! - WPM (netto)  = correct getypte tekens / 5 / minuten
//! - Bruto WPM    = alle getypte tekens / 5 / minuten
//! - Nauwkeurigheid = (aanslagen - fouten) / aanslagen * 100
//! - Score        = WPM * (nauwkeurigheid / 100)^2 * 10, afgerond

use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Clone, PartialEq)]
pub struct Results {
    /// Aanslagen per minuut (correct getypte tekens per minuut).
    pub kpm: u32,
    pub wpm: f64,
    pub raw_wpm: f64,
    pub accuracy: f64,
    pub mistakes: u32,
    pub score: u32,
    pub correct_chars: u32,
    pub keystrokes: u32,
    pub elapsed_seconds: f64,
    /// True when the numbers were entered by hand in demo mode
    /// rather than measured from real typing.
    pub simulated: bool,
}

#[derive(Debug, Deserialize)]
pub struct ScoreRequest {
    pub elapsed_seconds: f64,
    pub correct_chars: u32,
    pub typed_chars: u32,
    pub keystrokes: u32,
    pub errors: u32,
}

#[derive(Debug, Deserialize)]
pub struct SimulateRequest {
    pub duration_seconds: f64,
    pub kpm: Option<f64>,
    pub wpm: Option<f64>,
    pub accuracy: Option<f64>,
    pub mistakes: Option<u32>,
    pub score: Option<u32>,
}

fn round1(x: f64) -> f64 {
    (x * 10.0).round() / 10.0
}

pub fn score_formula(wpm: f64, accuracy: f64) -> u32 {
    let a = (accuracy / 100.0).clamp(0.0, 1.0);
    (wpm * a * a * 10.0).round().max(0.0) as u32
}

pub fn score(req: &ScoreRequest) -> Result<Results, String> {
    if !req.elapsed_seconds.is_finite() || req.elapsed_seconds < 0.0 {
        return Err("Ongeldige tijdsduur.".into());
    }
    if req.errors > req.keystrokes || req.correct_chars > req.typed_chars {
        return Err("Ongeldige telling van tekens.".into());
    }
    let minutes = req.elapsed_seconds.max(1.0) / 60.0;
    let wpm = req.correct_chars as f64 / 5.0 / minutes;
    let raw_wpm = req.typed_chars as f64 / 5.0 / minutes;
    let accuracy = if req.keystrokes == 0 {
        100.0
    } else {
        (req.keystrokes - req.errors) as f64 / req.keystrokes as f64 * 100.0
    };
    Ok(Results {
        kpm: (wpm * 5.0).round() as u32,
        wpm: round1(wpm),
        raw_wpm: round1(raw_wpm),
        accuracy: round1(accuracy),
        mistakes: req.errors,
        score: score_formula(wpm, accuracy),
        correct_chars: req.correct_chars,
        keystrokes: req.keystrokes,
        elapsed_seconds: round1(req.elapsed_seconds),
        simulated: false,
    })
}

/// Fill in whatever the user left empty in demo mode.
/// Values the user did enter are kept exactly as entered.
pub fn simulate(req: &SimulateRequest) -> Result<Results, String> {
    if !(req.duration_seconds > 0.0 && req.duration_seconds <= 3600.0) {
        return Err("Ongeldige testduur.".into());
    }
    if req.kpm.is_some() && req.wpm.is_some() {
        return Err("Vul aanslagen per minuut óf WPM in, niet allebei.".into());
    }
    if let Some(k) = req.kpm {
        if !(0.0..=2000.0).contains(&k) {
            return Err("Aanslagen per minuut moet tussen 0 en 2000 liggen.".into());
        }
    }
    if let Some(w) = req.wpm {
        if !(0.0..=400.0).contains(&w) {
            return Err("WPM moet tussen 0 en 400 liggen.".into());
        }
    }
    if let Some(a) = req.accuracy {
        if !(0.0..=100.0).contains(&a) {
            return Err("Nauwkeurigheid moet tussen 0 en 100 liggen.".into());
        }
    }
    let minutes = req.duration_seconds / 60.0;
    let mut wpm = req.wpm.or(req.kpm.map(|k| k / 5.0));
    let mut acc = req.accuracy;
    let mut mistakes = req.mistakes.map(|m| m as f64);

    // Two passes are enough to resolve any solvable combination.
    for _ in 0..2 {
        if wpm.is_none() {
            if let (Some(s), Some(a)) = (req.score, acc) {
                if a > 0.0 {
                    wpm = Some(s as f64 / (10.0 * (a / 100.0).powi(2)));
                }
            } else if let (Some(m), Some(a)) = (mistakes, acc) {
                if a < 100.0 {
                    let keystrokes = m / (1.0 - a / 100.0);
                    wpm = Some((keystrokes - m) / 5.0 / minutes);
                }
            }
        }
        if acc.is_none() {
            if let (Some(s), Some(w)) = (req.score, wpm) {
                if w > 0.0 {
                    acc = Some(((s as f64 / (10.0 * w)).sqrt() * 100.0).min(100.0));
                }
            } else if let (Some(m), Some(w)) = (mistakes, wpm) {
                let correct = w * 5.0 * minutes;
                acc = Some(if correct + m == 0.0 { 100.0 } else { correct / (correct + m) * 100.0 });
            }
        }
        if mistakes.is_none() {
            if let (Some(w), Some(a)) = (wpm, acc) {
                let correct = w * 5.0 * minutes;
                mistakes = Some(if a <= 0.0 { 0.0 } else { (correct * (100.0 - a) / a).round() });
            }
        }
    }

    let (Some(wpm), Some(acc)) = (wpm, acc) else {
        return Err("Vul meer waarden in: met deze combinatie kan niet alles berekend worden.".into());
    };
    let mistakes = mistakes.unwrap_or(0.0).max(0.0).round() as u32;
    let correct = (wpm * 5.0 * minutes).round() as u32;
    Ok(Results {
        kpm: req.kpm.map(|k| k.round() as u32).unwrap_or((wpm * 5.0).round() as u32),
        wpm: round1(wpm),
        raw_wpm: round1((correct + mistakes) as f64 / 5.0 / minutes),
        accuracy: round1(acc),
        mistakes,
        score: req.score.unwrap_or_else(|| score_formula(wpm, acc)),
        correct_chars: correct,
        keystrokes: correct + mistakes,
        elapsed_seconds: round1(req.duration_seconds),
        simulated: true,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn real_score() {
        let r = score(&ScoreRequest { elapsed_seconds: 60.0, correct_chars: 200, typed_chars: 210, keystrokes: 220, errors: 11 }).unwrap();
        assert_eq!(r.wpm, 40.0);
        assert_eq!(r.kpm, 200);
        assert_eq!(r.accuracy, 95.0);
        assert_eq!(r.score, 361);
        assert!(!r.simulated);
    }

    #[test]
    fn simulate_from_wpm_and_accuracy() {
        let r = simulate(&SimulateRequest { duration_seconds: 60.0, kpm: None, wpm: Some(50.0), accuracy: Some(96.0), mistakes: None, score: None }).unwrap();
        assert_eq!(r.mistakes, 10);
        assert_eq!(r.score, 461);
        assert!(r.simulated);
    }

    #[test]
    fn simulate_from_score_and_accuracy() {
        let r = simulate(&SimulateRequest { duration_seconds: 60.0, kpm: None, wpm: None, accuracy: Some(100.0), mistakes: None, score: Some(600) }).unwrap();
        assert_eq!(r.wpm, 60.0);
        assert_eq!(r.mistakes, 0);
    }

    #[test]
    fn simulate_from_wpm_and_mistakes() {
        let r = simulate(&SimulateRequest { duration_seconds: 60.0, kpm: None, wpm: Some(40.0), accuracy: None, mistakes: Some(0), score: None }).unwrap();
        assert_eq!(r.accuracy, 100.0);
        assert_eq!(r.score, 400);
    }

    #[test]
    fn simulate_from_kpm_and_mistakes() {
        let r = simulate(&SimulateRequest { duration_seconds: 60.0, kpm: Some(150.0), wpm: None, accuracy: None, mistakes: Some(2), score: None }).unwrap();
        assert_eq!(r.kpm, 150);
        assert_eq!(r.wpm, 30.0);
        assert_eq!(r.accuracy, 98.7);
    }

    #[test]
    fn simulate_needs_two_values() {
        assert!(simulate(&SimulateRequest { duration_seconds: 60.0, kpm: None, wpm: Some(40.0), accuracy: None, mistakes: None, score: None }).is_err());
    }
}
