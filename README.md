# Time Tracker

A web application for tracking work time and tasks with Craft.do integration.

## Features

- **Task Management**: Create, track, and complete tasks with timers
- **Time Tracking**: Accurate duration tracking with pause/resume functionality
- **Notes**: Auto-save notes for each task
- **Craft.do Integration**: Sync completed tasks to Craft.do documents
- **Multi-user Support**: Admin can create and manage user accounts
- **Dark Mode**: Toggle between light and dark themes
- **History**: View and edit completed tasks with date filtering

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
  twlatx/timetracker:latest
```

### Using Docker Compose

```bash
# Clone the repository
git clone https://github.com/YOUR_USERNAME/TimeTracker.git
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
- `twlatx/timetracker:v1.0.0`

## Usage

1. **First Run**: Create an admin account during initial setup
2. **Create Tasks**: Click "New Task" to start tracking time
3. **Switch Tasks**: Click on task tabs to switch between active tasks
4. **Complete Tasks**: Click "Complete Task" to finish and save to history
5. **Complete Day**: Click "Complete Day" to finish all active tasks
6. **Craft Integration**: Configure Craft.do API in Settings to sync tasks

## License

MIT
