mod stats;
mod texts;

use axum::{
    Json, Router,
    extract::Query,
    http::StatusCode,
    response::{IntoResponse, Response},
    routing::{get, post},
};
use rand::Rng;
use serde::{Deserialize, Serialize};
use serde_json::json;

#[derive(Serialize)]
struct TextResponse {
    id: usize,
    text: &'static str,
}

#[derive(Deserialize)]
struct TextQuery {
    exclude: Option<usize>,
}

async fn health() -> &'static str {
    "ok"
}

async fn text(Query(q): Query<TextQuery>) -> Json<TextResponse> {
    let n = texts::TEXTS.len();
    let mut rng = rand::rng();
    let mut id = rng.random_range(0..n);
    if n > 1 && Some(id) == q.exclude {
        id = (id + 1 + rng.random_range(0..n - 1)) % n;
    }
    Json(TextResponse { id, text: texts::TEXTS[id] })
}

fn respond(r: Result<stats::Results, String>) -> Response {
    match r {
        Ok(res) => Json(res).into_response(),
        Err(msg) => (StatusCode::BAD_REQUEST, Json(json!({ "error": msg }))).into_response(),
    }
}

async fn score(Json(req): Json<stats::ScoreRequest>) -> Response {
    respond(stats::score(&req))
}

async fn simulate(Json(req): Json<stats::SimulateRequest>) -> Response {
    respond(stats::simulate(&req))
}

#[tokio::main]
async fn main() {
    let app = Router::new()
        .route("/api/health", get(health))
        .route("/api/text", get(text))
        .route("/api/score", post(score))
        .route("/api/simulate", post(simulate));

    let port = std::env::var("BACKEND_PORT").unwrap_or_else(|_| "8787".into());
    let addr = format!("127.0.0.1:{port}");
    let listener = tokio::net::TcpListener::bind(&addr).await.expect("kan poort niet openen");
    println!("Backend luistert op http://{addr}");
    axum::serve(listener, app).await.unwrap();
}
