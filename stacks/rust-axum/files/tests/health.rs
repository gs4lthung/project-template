// Test được phép unwrap/expect: hỏng thì panic chính là báo test đỏ (docs/stack/rust-standards.md).
#![allow(clippy::unwrap_used, clippy::expect_used)]

use std::sync::atomic::{AtomicUsize, Ordering};

use axum::{
    body::Body,
    http::{Request, StatusCode},
};
use http_body_util::BodyExt;
use tower::ServiceExt;
use {{SLUG_SNAKE}}::{AppState, app, config::Config, db};

async fn test_app() -> axum::Router {
    // A fresh, migrated database file per test (an in-memory URL would give each pooled connection its own empty DB).
    static N: AtomicUsize = AtomicUsize::new(0);
    let path = std::env::temp_dir().join(format!(
        "{{SLUG}}-test-{}-{}.db",
        std::process::id(),
        N.fetch_add(1, Ordering::Relaxed)
    ));
    let _ = std::fs::remove_file(&path);
    let pool = db::connect(&format!("sqlite://{}", path.display()))
        .await
        .expect("database");
    // Cấu hình mặc định cố định: không phụ thuộc biến môi trường của máy chạy test.
    let config = Config::from_lookup(|_| None).expect("config");
    app(AppState { db: pool }, &config)
}

#[tokio::test]
async fn health_is_ok() {
    let res = test_app()
        .await
        .oneshot(Request::get("/health").body(Body::empty()).unwrap())
        .await
        .unwrap();

    assert_eq!(res.status(), StatusCode::OK);
    assert!(res.headers().contains_key("x-request-id"));
    let body: serde_json::Value =
        serde_json::from_slice(&res.into_body().collect().await.unwrap().to_bytes()).unwrap();
    assert_eq!(body["status"], "ok");
}

async fn json_body(res: axum::response::Response) -> serde_json::Value {
    serde_json::from_slice(&res.into_body().collect().await.unwrap().to_bytes()).unwrap()
}

#[tokio::test]
async fn unknown_route_is_404_json() {
    let res = test_app()
        .await
        .oneshot(Request::get("/khong-co").body(Body::empty()).unwrap())
        .await
        .unwrap();
    assert_eq!(res.status(), StatusCode::NOT_FOUND);
    assert_eq!(res.headers()["content-type"], "application/json");
    assert_eq!(json_body(res).await["error"], "not found");
}

#[tokio::test]
async fn wrong_method_is_405_json() {
    let res = test_app()
        .await
        .oneshot(Request::delete("/health").body(Body::empty()).unwrap())
        .await
        .unwrap();
    assert_eq!(res.status(), StatusCode::METHOD_NOT_ALLOWED);
    assert_eq!(json_body(res).await["error"], "method not allowed");
}

#[tokio::test]
async fn oversized_body_is_413_json() {
    let too_big = vec![b'x'; 65_537];
    let res = test_app()
        .await
        .oneshot(
            Request::post("/health")
                .header("content-length", too_big.len())
                .body(Body::from(too_big))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(res.status(), StatusCode::PAYLOAD_TOO_LARGE);
    assert_eq!(json_body(res).await["error"], "payload too large");
}

#[tokio::test]
async fn security_headers_are_set() {
    let res = test_app()
        .await
        .oneshot(Request::get("/health").body(Body::empty()).unwrap())
        .await
        .unwrap();
    let headers = res.headers();
    assert_eq!(headers["x-content-type-options"], "nosniff");
    assert_eq!(headers["referrer-policy"], "no-referrer");
    assert_eq!(headers["cache-control"], "no-store");
}

#[tokio::test]
async fn client_request_id_is_echoed() {
    let res = test_app()
        .await
        .oneshot(
            Request::get("/health")
                .header("x-request-id", "abc-123")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(res.headers()["x-request-id"], "abc-123");
}

#[tokio::test]
async fn cors_allows_the_website() {
    let res = test_app()
        .await
        .oneshot(
            Request::get("/health")
                .header("origin", "http://localhost:3001")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(
        res.headers()["access-control-allow-origin"],
        "http://localhost:3001"
    );
}

#[tokio::test]
async fn cors_rejects_other_sites() {
    let res = test_app()
        .await
        .oneshot(
            Request::get("/health")
                .header("origin", "https://trang-la.example")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert!(!res.headers().contains_key("access-control-allow-origin"));
}
