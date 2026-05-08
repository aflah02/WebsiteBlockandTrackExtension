# Website Block & Track - Browser Extension

## Concept & Vision

A productivity-focused browser extension that helps users manage their time on distracting websites through intelligent blocking mechanisms. The extension features a unique **Patience Mode** that replaces hard blocks with a mindful countdown, creating a friction point that encourages deliberate browsing. Clean, minimal interface with data visualization to understand and improve browsing habits.

## Design Language

### Aesthetic Direction
Inspired by modern productivity apps like Linear and Notion - clean, spacious, with subtle depth through shadows and rounded corners. Dark mode primary with optional light mode.

### Color Palette
- **Background**: `#0D1117` (deep dark)
- **Surface**: `#161B22` (card background)
- **Surface Elevated**: `#21262D` (hover states, modals)
- **Border**: `#30363D` (subtle borders)
- **Primary**: `#58A6FF` (blue accent - actions, links)
- **Warning**: `#D29922` (patience mode)
- **Danger**: `#F85149` (blocked sites, delete)
- **Success**: `#3FB950` (allowed, completed)
- **Text Primary**: `#F0F6FC`
- **Text Secondary**: `#8B949E`

### Typography
- **Font Family**: Inter (Google Fonts), system-ui fallback
- **Headings**: 600 weight, 1.2 line-height
- **Body**: 400 weight, 1.5 line-height
- **Monospace** (for timers): JetBrains Mono

### Spatial System
- Base unit: 4px
- Spacing scale: 4, 8, 12, 16, 24, 32, 48px
- Border radius: 6px (small), 12px (medium), 16px (large)
- Max content width: 800px

### Motion Philosophy
- Transitions: 150ms ease-out for interactions, 300ms for state changes
- Countdown: Smooth 1-second tick animation
- No jarring movements - everything should feel calm and intentional

## Features & Interactions

### Core Features

#### 1. Site Configuration
- Add sites via URL or domain pattern
- Configure each site as **Block Mode** or **Patience Mode**
- Set daily time limits (e.g., 30 minutes on YouTube)
- Custom labels and icons per site

#### 2. Block Mode
- When daily limit exhausted, show block page immediately
- Cannot bypass - must wait until next day or manually reset
- Block page shows: reason, time remaining, usage stats

#### 3. Patience Mode
- When daily limit exhausted, show 60-second countdown page
- Website URL is NOT loaded during countdown (prevents background loading)
- User must actively wait - no way to skip
- After countdown completes, site is accessible for remaining time that day

#### 4. Usage Tracking
- Record each visit: timestamp, duration, site
- Daily/weekly/monthly aggregations
- Visual charts (bar chart for daily, line for trends)
- Export data as JSON/CSV

#### 5. Dashboard
- Today's top sites by time
- Weekly trend chart
- Sites approaching limit
- Quick actions to extend limits

### Site States
| State | Icon | Description |
|-------|------|-------------|
| Allowed | Green dot | Under daily limit |
| Warning | Yellow dot | Approaching limit (>80%) |
| Exhausted (Patience) | Yellow clock | Show countdown |
| Exhausted (Block) | Red lock | Hard blocked |
| Disabled | Gray | Extension disabled for site |

### Interactions

#### Adding a Site
1. Click "Add Site" button in popup or settings
2. Enter domain (auto-normalizes: youtube.com, www.youtube.com → youtube.com)
3. Select mode: Block or Patience
4. Set daily limit (default: 30 minutes)
5. Save

#### During Block
- User sees block page with: site name, blocked reason, reset time
- Option to "Extend Limit" (adds 15 minutes)
- Option to "Reset Today" (clears usage, starts fresh)
- Usage stats visible

#### During Patience Countdown
- Full-screen countdown overlay
- Large timer display (60s → 0s)
- Site name and "Take a breath" message
- Progress ring animation
- No way to close or bypass
- Website URL is never loaded during countdown

#### Viewing Stats
- Dashboard shows charts
- Click any site for detailed breakdown
- Date range selector
- Sort by: time spent, visit count, most blocked

### Edge Cases
- Subdomain handling: blog.example.com inherits from example.com unless overridden
- www handling: www.youtube.com and youtube.com treated as same
- Protocol handling: http:// and https:// normalized
- Port handling: example.com:8080 normalized to example.com
- Newly added sites: Start fresh each day at midnight

## Technical Architecture

### Manifest V3 Extension Structure
```
website-block-track/
├── manifest.json
├── background.js          # Service worker - handles blocking logic
├── content.js             # Content script - countdown UI
├── popup/
│   ├── popup.html
│   ├── popup.js
│   └── popup.css
├── options/
│   ├── options.html
│   ├── options.js
│   └── options.css
├── shared/
│   ├── storage.js         # Storage abstraction
│   ├── sites.js           # Site management logic
│   ├── analytics.js       # Usage tracking
│   └── utils.js           # Helpers
├── pages/
│   ├── blocked.html       # Block page
│   ├── patience.html      # Patience countdown page
│   └── styles.css         # Shared page styles
├── assets/
│   ├── icon-16.png
│   ├── icon-48.png
│   └── icon-128.png
└── README.md
```

### Data Model

#### Site Configuration (stored in chrome.storage.local)
```javascript
{
  sites: {
    "youtube.com": {
      id: "youtube.com",
      label: "YouTube",
      mode: "patience", // "block" | "patience"
      dailyLimitMinutes: 30,
      enabled: true,
      createdAt: "2024-01-15T10:00:00Z"
    }
  }
}
```

#### Daily Usage (stored in chrome.storage.local)
```javascript
{
  usage: {
    "2024-01-15": {
      "youtube.com": {
        totalSeconds: 1800,
        visitCount: 5,
        visits: [
          { start: "2024-01-15T09:00:00Z", end: "2024-01-15T09:25:00Z" },
          { start: "2024-01-15T14:00:00Z", end: "2024-01-15T14:05:00Z" }
        ]
      }
    }
  }
}
```

#### Settings
```javascript
{
  settings: {
    defaultDailyLimitMinutes: 30,
    patienceCountdownSeconds: 60,
    showNotifications: true,
    theme: "dark", // "dark" | "light" | "system"
    startOfDay: "00:00" // midnight
  }
}
```

### Blocking Flow

1. User navigates to URL
2. Background script intercepts via `webNavigation.onBeforeNavigate`
3. Extract domain, check if site is configured
4. Calculate today's usage for that site
5. If under limit → allow
6. If at/over limit:
   - Block mode → redirect to blocked.html
   - Patience mode → redirect to patience.html (NOT the target site)
7. Patience countdown completes → add tab URL to allowed list, navigate

### Key Implementation Details

#### Content Script Isolation
- Countdown page uses content script for animation
- No communication with original site during countdown
- Uses `chrome.runtime.sendMessage` for completion signal

#### Storage Operations
- Use `chrome.storage.local` (not sync - extension data doesn't need to travel)
- Batch reads on startup, write on changes
- Usage data pruned after 90 days

#### Daily Reset
- Check date on each navigation
- If date changed, reset today's counters
- Previous days' data retained for stats

## Component Inventory

### Popup (Quick View)
- **Header**: Extension name, today's date
- **Stats Card**: Time saved today, sites blocked
- **Top Sites**: Top 3 sites by usage today with progress bars
- **Quick Toggle**: Enable/disable extension
- **Actions**: "Open Dashboard", "Settings"

### Options Page (Full Dashboard)
- **Navigation Sidebar**: Dashboard, Sites, Stats, Settings
- **Dashboard View**: Charts, stats, recent activity
- **Sites List**: All configured sites with edit/delete
- **Stats View**: Date range picker, charts, export
- **Settings**: Defaults, notifications, theme

### Block Page
- Red accent, lock icon
- Site name and "Blocked" heading
- Reason: "You've reached your daily limit"
- Time until reset
- "Extend 15 min" and "Reset Today" buttons
- Usage stats for today

### Patience Page
- Yellow/warning accent, clock icon
- Site name and "Take a breath" heading
- Large circular countdown (60s)
- "Your session will begin shortly"
- No buttons - must wait

## Documentation

### README.md Contents
1. Overview and features
2. Installation (Chrome/Edge)
3. Configuration guide
4. How blocking works
5. Data privacy notes
6. Troubleshooting
7. Development setup

### User Guide
- Quick start
- Understanding modes
- Reading stats
- Best practices