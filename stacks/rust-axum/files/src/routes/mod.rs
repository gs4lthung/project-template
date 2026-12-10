mod health;

use axum::{Router, routing::get};

use crate::AppState;

/// All API routes. Feature routes (forms, content) are added here as they are built.
pub fn router() -> Router<AppState> {
    Router::new().route("/health", get(health::health))
}
