#!/bin/sh
set -e

# Determine which database is configured.
if [ -n "${TURSO_DATABASE_URL:-}" ]; then
    echo "LibSQL / Turso database configured: ${TURSO_DATABASE_URL}"
    if [ -z "${TURSO_AUTH_TOKEN:-}" ]; then
        echo "ERROR: TURSO_DATABASE_URL is set but TURSO_AUTH_TOKEN is missing."
        echo "Provide TURSO_AUTH_TOKEN, or remove TURSO_DATABASE_URL to use the local SQLite database."
        exit 1
    fi
else
    # Fix permissions on data directory if running as non-root
    # This ensures the database is writable even if the host mount has wrong permissions
    if [ "$(id -u)" != "0" ]; then
        echo "Running as UID $(id -u), checking data directory permissions..."

        # Check if we can write to the data directory
        if [ ! -w "/app/data" ]; then
            echo "WARNING: /app/data is not writable by current user (UID $(id -u))"
            echo "The database may fail to initialize."
            echo ""
            echo "To fix this on your host, run:"
            echo "  sudo chown -R $(id -u):$(id -g) ./data"
            echo ""
        fi

        # Check if database file exists and is writable
        if [ -f "/app/data/dev.db" ] && [ ! -w "/app/data/dev.db" ]; then
            echo "WARNING: Database file exists but is not writable!"
            echo "The application will fail when trying to write to the database."
            echo ""
            echo "To fix this on your host, run:"
            echo "  sudo chown -R $(id -u):$(id -g) ./data"
            echo "  sudo chmod -R u+rwx ./data"
            echo ""
            exit 1
        fi
    fi
fi

# Run database migrations
echo "Running database migrations..."

if [ -n "${TURSO_DATABASE_URL:-}" ]; then
    echo "Running migrations against LibSQL / Turso..."
    node /app/scripts/migrate-libsql.js
else
    ./node_modules/.bin/prisma migrate deploy
fi

# Start the application
echo "Starting application..."
exec node server.js
