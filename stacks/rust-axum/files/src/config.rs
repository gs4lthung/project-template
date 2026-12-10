//! Runtime configuration, read once at startup from environment variables (and `.env` in development).

use std::{env, net::SocketAddr, time::Duration};

#[derive(Debug, thiserror::Error)]
pub enum ConfigError {
    #[error("{name} is not a valid value: {value:?}")]
    Invalid { name: &'static str, value: String },
}

#[derive(Debug, Clone)]
pub struct Config {
    /// Address the HTTP server binds to. Behind a reverse proxy keep it on 127.0.0.1.
    pub addr: SocketAddr,
    /// SQLite database, e.g. `sqlite://data/app.db`. The file is created if missing.
    pub database_url: String,
    /// Origins allowed to call the API from a browser (the website that uses this API).
    pub cors_origins: Vec<String>,
    /// Requests running longer than this are cut off with 408.
    pub request_timeout: Duration,
    /// Largest accepted request body, in bytes.
    pub body_limit: usize,
    /// `json` for one-line JSON logs (production), anything else for readable text.
    pub log_format: String,
}

impl Config {
    pub fn from_env() -> Result<Self, ConfigError> {
        Self::from_lookup(|name| env::var(name).ok())
    }

    /// Đọc cấu hình qua một hàm tra cứu thay vì env trực tiếp: test truyền giá trị cố định, không phụ thuộc biến
    /// môi trường của máy đang chạy.
    pub fn from_lookup(lookup: impl Fn(&str) -> Option<String>) -> Result<Self, ConfigError> {
        let var_or = |name: &str, default: &str| lookup(name).unwrap_or_else(|| default.to_owned());
        let host = var_or("HOST", "127.0.0.1");
        let port = var_or("PORT", "8080");
        let addr = format!("{host}:{port}")
            .parse()
            .map_err(|_| ConfigError::Invalid {
                name: "HOST/PORT",
                value: format!("{host}:{port}"),
            })?;

        Ok(Self {
            addr,
            database_url: var_or("DATABASE_URL", "sqlite://data/app.db"),
            cors_origins: split_list(&var_or(
                "CORS_ORIGINS",
                "http://localhost:3000,http://localhost:3001",
            )),
            request_timeout: Duration::from_secs(parse(
                "REQUEST_TIMEOUT_SECS",
                var_or("REQUEST_TIMEOUT_SECS", "15"),
            )?),
            body_limit: parse("BODY_LIMIT_BYTES", var_or("BODY_LIMIT_BYTES", "65536"))?,
            log_format: var_or("LOG_FORMAT", "text"),
        })
    }
}

/// "a, b,,c" → ["a", "b", "c"]: bỏ khoảng trắng và mục rỗng (dấu phẩy thừa khi sửa tay file .env).
fn split_list(value: &str) -> Vec<String> {
    value
        .split(',')
        .map(|s| s.trim().to_owned())
        .filter(|s| !s.is_empty())
        .collect()
}

fn parse<T: std::str::FromStr>(name: &'static str, value: String) -> Result<T, ConfigError> {
    value
        .parse()
        .map_err(|_| ConfigError::Invalid { name, value })
}

#[cfg(test)]
mod tests {
    #![allow(clippy::unwrap_used, clippy::expect_used)] // Test: hỏng thì panic chính là báo đỏ.

    use super::*;

    fn config_with(pairs: &[(&str, &str)]) -> Result<Config, ConfigError> {
        let owned: Vec<(String, String)> = pairs
            .iter()
            .map(|(k, v)| ((*k).to_owned(), (*v).to_owned()))
            .collect();
        Config::from_lookup(move |name| {
            owned
                .iter()
                .find(|(k, _)| k == name)
                .map(|(_, v)| v.clone())
        })
    }

    #[test]
    fn defaults_when_nothing_is_set() {
        let config = config_with(&[]).unwrap();
        assert_eq!(config.addr.to_string(), "127.0.0.1:8080");
        assert_eq!(config.request_timeout, Duration::from_secs(15));
        assert_eq!(config.body_limit, 65536);
        assert_eq!(config.cors_origins.len(), 2);
    }

    #[test]
    fn cors_origins_are_trimmed_and_empty_entries_dropped() {
        let config = config_with(&[("CORS_ORIGINS", " https://a.vn , ,https://b.vn,")]).unwrap();
        assert_eq!(config.cors_origins, ["https://a.vn", "https://b.vn"]);
    }

    #[test]
    fn invalid_port_is_rejected() {
        let error = config_with(&[("PORT", "tám nghìn")]).unwrap_err();
        assert!(matches!(
            error,
            ConfigError::Invalid {
                name: "HOST/PORT",
                ..
            }
        ));
    }

    #[test]
    fn invalid_number_names_the_variable() {
        let error = config_with(&[("BODY_LIMIT_BYTES", "64kb")]).unwrap_err();
        assert!(matches!(
            error,
            ConfigError::Invalid {
                name: "BODY_LIMIT_BYTES",
                ..
            }
        ));
    }
}
