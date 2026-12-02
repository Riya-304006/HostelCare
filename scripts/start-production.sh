#!/bin/sh
set -e

echo "=================================================="
echo "  HostelCare Production Startup"
echo "=================================================="

DATA_DIR="/data"
DB_SOURCE="prisma/dev.db"
DB_TARGET="${DATA_DIR}/dev.db"
UPLOADS_SOURCE="private_uploads"
UPLOADS_TARGET="${DATA_DIR}/private_uploads"
PORT="${PORT:-3000}"
export PORT
export HOSTNAME="0.0.0.0"
export UPLOADS_DIR="${UPLOADS_DIR:-${UPLOADS_TARGET}}"
export DATABASE_URL="${DATABASE_URL:-file:${DB_TARGET}}"

# 1. Confirm that /data exists and is writable
if [ ! -d "$DATA_DIR" ]; then
  echo "Error: Persistent volume directory $DATA_DIR does not exist." >&2
  echo "Please ensure a persistent volume is mounted at $DATA_DIR." >&2
  exit 1
fi

if [ ! -w "$DATA_DIR" ]; then
  echo "Error: Persistent volume directory $DATA_DIR is not writable." >&2
  exit 1
fi

echo "✓ Verified persistent volume at $DATA_DIR is available and writable."

# 2. Ensure /data/private_uploads directory exists
mkdir -p "$UPLOADS_TARGET"
echo "✓ Ensured uploads directory exists at $UPLOADS_TARGET."

# 3. Check and initialize the SQLite database
if [ -f "$DB_TARGET" ]; then
  echo "✓ Existing production database found at $DB_TARGET (left untouched)."
else
  echo "Persistent database $DB_TARGET not found. Initializing from seed repository..."
  if [ ! -f "$DB_SOURCE" ]; then
    echo "Error: Initial database source $DB_SOURCE is missing! Cannot initialize." >&2
    exit 1
  fi
  cp "$DB_SOURCE" "$DB_TARGET"
  chmod 644 "$DB_TARGET"
  echo "✓ Successfully initialized $DB_TARGET from $DB_SOURCE."
fi

# 4. Copy initial attachment files without overwriting existing files
if [ -d "$UPLOADS_SOURCE" ]; then
  copied_count=0
  for file in "$UPLOADS_SOURCE"/*; do
    if [ -f "$file" ]; then
      filename="$(basename "$file")"
      dest_file="${UPLOADS_TARGET}/${filename}"
      if [ ! -f "$dest_file" ]; then
        cp -p "$file" "$dest_file"
        chmod 644 "$dest_file"
        copied_count=$((copied_count + 1))
      fi
    fi
  done
  echo "✓ Synced initial attachments (copied $copied_count new files, existing files untouched)."
fi

# 5. Start Next.js production server
echo "Starting Next.js production server on 0.0.0.0:${PORT}..."
if [ -f "server.js" ]; then
  exec node server.js
elif [ -f ".next/standalone/server.js" ]; then
  exec node .next/standalone/server.js
elif [ -x "./node_modules/.bin/next" ]; then
  exec ./node_modules/.bin/next start -H 0.0.0.0 -p "$PORT"
else
  exec npx next start -H 0.0.0.0 -p "$PORT"
fi
