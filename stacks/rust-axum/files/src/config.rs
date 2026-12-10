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
            cors_origins: var_or(
                "CORS_ORIGINS",
                "http://localhost:3000,http://localhost:3001",
            )
            .split(',')
            .map(|s| s.trim().to_owned())
            .filter(|s| !s.is_empty())
            .collect(),
            request_timeout: Duration::from_secs(parse("REQUEST_TIMEOUT_SECS", "15")?),
            body_limit: parse("BODY_LIMIT_BYTES", "65536")?,
            log_format: var_or("LOG_FORMAT", "text"),
        })
    }
}

fn var_or(name: &str, default: &str) -> String {
    env::var(name).unwrap_or_else(|_| default.to_owned())
}

fn parse<T: std::str::FromStr>(name: &'static str, default: &str) -> Result<T, ConfigError> {
    let value = var_or(name, default);
    value
        .parse()
        .map_err(|_| ConfigError::Invalid { name, value })
}
