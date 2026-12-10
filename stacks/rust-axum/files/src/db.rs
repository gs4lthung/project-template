//! SQLite connection pool, tuned for a small VPS, and schema migrations.

use std::{str::FromStr, time::Duration};

use sqlx::sqlite::{
    SqliteConnectOptions, SqliteJournalMode, SqlitePool, SqlitePoolOptions, SqliteSynchronous,
};

/// Opens (creating if needed) the database and applies pending migrations from `migrations/`.
pub async fn connect(database_url: &str) -> Result<SqlitePool, sqlx::Error> {
    let options = SqliteConnectOptions::from_str(database_url)?
        .create_if_missing(true)
        // WAL lets readers work while one writer commits; NORMAL sync is safe with WAL and much faster.
        .journal_mode(SqliteJournalMode::Wal)
        .synchronous(SqliteSynchronous::Normal)
        .foreign_keys(true)
        // Wait for a busy writer instead of failing straight away.
        .busy_timeout(Duration::from_secs(5));

    // SQLite creates the file but not its folder (e.g. `data/` on a fresh VPS).
    if let Some(dir) = options.get_filename().parent()
        && !dir.as_os_str().is_empty()
    {
        std::fs::create_dir_all(dir).map_err(sqlx::Error::Io)?;
    }

    let pool = SqlitePoolOptions::new()
        // SQLite has a single writer; a handful of connections is plenty and keeps memory low.
        .max_connections(5)
        .acquire_timeout(Duration::from_secs(5))
        .connect_with(options)
        .await?;

    sqlx::migrate!("./migrations").run(&pool).await?;
    Ok(pool)
}
