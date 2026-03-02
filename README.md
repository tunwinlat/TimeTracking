# Time Tracker

A web application for tracking work time and tasks with Craft.do integration.

## Features

- **Task Management**: Create, track, and complete tasks with timers
- **Time Tracking**: Accurate duration tracking with pause/resume functionality
- **Notes**: Auto-save notes for each task
- **Craft.do Integration**: Sync completed tasks to Craft.do documents with timezone support
- **Multi-user Support**: Admin can create and manage user accounts
- **Dark Mode**: Toggle between light and dark themes
- **History**: View and edit completed tasks with date filtering
- **Local Timezone**: All timestamps saved with user's local timezone

## Tech Stack

- **Frontend**: Next.js 16, React, TypeScript, Tailwind CSS, shadcn/ui
- **Backend**: Next.js API Routes
- **Database**: SQLite with Prisma ORM
- **Authentication**: Session-based with bcrypt
- **External API**: Craft.do API integration

## Quick Start

### Using Docker

```bash
# Pull and run from Docker Hub
docker run -d \
  -p 3000:3000 \
  -e NEXTAUTH_SECRET="your-secret-key" \
  -v ./data:/app/data \
  --name time-tracker \
  twlatx/timetracker:latest
```

### Using Docker Compose

```bash
# Clone the repository
git clone https://github.com/tunwinlat/TimeTracker.git
cd TimeTracker

# Start with Docker Compose
docker-compose up -d
```

### Manual Setup

```bash
# Install dependencies
cd my-app
npm install

# Setup database
npx prisma migrate dev

# Run development server
npm run dev
```

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `DATABASE_URL` | SQLite database path | `file:./dev.db` |
| `NEXTAUTH_SECRET` | Secret for session encryption | Required |
| `NEXTAUTH_URL` | Application URL | `http://localhost:3000` |

## Docker Images

Available on Docker Hub:
- `twlatx/timetracker:latest`
- `twlatx/timetracker:v1.0.9`

## Usage

1. **First Run**: Create an admin account during initial setup
2. **Create Tasks**: Click "New Task" to start tracking time
3. **Switch Tasks**: Click on task tabs to switch between active tasks
4. **Complete Tasks**: Click "Complete Task" to finish and save to history
5. **Complete Day**: Click "Complete Day" to finish all active tasks
6. **Craft Integration**: Configure Craft.do API in Settings to sync tasks
7. **History**: View and edit past tasks with full date/time editing

## Craft.do Integration

1. Go to Settings → Craft.do Integration
2. Enter your Craft.do API URL and API Key (starts with `pdk_`)
3. Click "Test Connection" to verify
4. Select a folder (optional) to organize your time tracking documents
5. Enable the integration

Tasks will be synced to Craft.do as documents organized by date. Each document includes:
- Task title
- Date and timezone information
- Start/end times in your local timezone
- Duration
- Notes

## Version History

### v1.1.0
- Fixed Craft sync: delete and recreate document on update to prevent duplicates

### v1.0.9
- Fixed time editing in history (start/end times now save correctly)
- Fixed Craft sync to properly replace content on updates
- Improved timezone handling for Craft documents

### v1.0.8
- Made Craft sync async on history updates (no more waiting)
- Added update mode to prevent duplicate entries in Craft

### v1.0.7
- Fixed cookie settings for HTTPS/proxy deployments

### v1.0.6
- Added local timezone support for all timestamps
- Fixed duplicate folder creation in Craft

### v1.0.5
- Fixed session cookies for HTTP deployments

### v1.0.4
- Fixed Prisma version compatibility

### v1.0.3
- Fixed Docker startup script

## License

MIT
