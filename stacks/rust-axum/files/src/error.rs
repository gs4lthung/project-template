//! One error type for handlers: logs the cause, answers with a short JSON body.

use axum::{
    Json,
    http::StatusCode,
    response::{IntoResponse, Response},
};
use serde_json::json;

#[derive(Debug, thiserror::Error)]
pub enum AppError {
    #[error("not found")]
    NotFound,
    #[error("{0}")]
    BadRequest(String),
    #[error(transparent)]
    Database(#[from] sqlx::Error),
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        let (status, message) = match &self {
            AppError::NotFound => (StatusCode::NOT_FOUND, self.to_string()),
            AppError::BadRequest(msg) => (StatusCode::BAD_REQUEST, msg.clone()),
            AppError::Database(err) => {
                // The cause goes to the log only; clients get a generic message.
                tracing::error!(error = %err, "database error");
                (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    "internal error".to_owned(),
                )
            }
        };
        (status, Json(json!({ "error": message }))).into_response()
    }
}

#[cfg(test)]
mod tests {
    #![allow(clippy::unwrap_used, clippy::expect_used)] // Test: hỏng thì panic chính là báo đỏ.

    use super::*;
    use http_body_util::BodyExt;

    async fn respond(error: AppError) -> (StatusCode, serde_json::Value) {
        let response = error.into_response();
        let status = response.status();
        let bytes = response.into_body().collect().await.unwrap().to_bytes();
        (status, serde_json::from_slice(&bytes).unwrap())
    }

    #[tokio::test]
    async fn not_found_is_404() {
        assert_eq!(
            respond(AppError::NotFound).await,
            (StatusCode::NOT_FOUND, json!({ "error": "not found" }))
        );
    }

    #[tokio::test]
    async fn bad_request_shows_its_message() {
        let error = AppError::BadRequest("thiếu số điện thoại".to_owned());
        assert_eq!(
            respond(error).await,
            (
                StatusCode::BAD_REQUEST,
                json!({ "error": "thiếu số điện thoại" })
            )
        );
    }

    // Chi tiết lỗi DB (tên bảng, câu SQL) chỉ vào log, không bao giờ trả cho client.
    #[tokio::test]
    async fn database_error_hides_the_cause() {
        let error = AppError::Database(sqlx::Error::Protocol("bảng users bị khóa".to_owned()));
        let (status, body) = respond(error).await;
        assert_eq!(status, StatusCode::INTERNAL_SERVER_ERROR);
        assert_eq!(body, json!({ "error": "internal error" }));
    }
}
