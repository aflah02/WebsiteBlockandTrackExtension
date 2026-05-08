# Website Block & Track

> Disclaimer: **Built with Claude Code (powered by MiniMax M2.7)** - This extension was vibecoded.

A browser extension (Chrome/Edge) that helps you stay productive by blocking distracting websites, using a mindful **Patience Mode** countdown, or setting **permanent blocks**. Track your browsing usage and gain insights into your habits.

## Features

### Three Blocking Modes

**Block Mode**
- Hard blocks sites when daily limit is reached
- No bypass possible - must wait until next day or manually reset
- Shows clear block page with reason and reset time

**Patience Mode**
- Instead of blocking, shows a 60-second countdown
- The target website is NOT loaded in the background during countdown
- After countdown completes, you can proceed to the site
- Creates a mindful friction point before accessing distracting sites

**Always Block (Permaban)**
- Permanently blocks the site immediately on visit
- No daily limit - always blocked
- No bypass options - must remove from list to unblock

### Site Configuration
- Add any website by domain (e.g., `youtube.com`, `twitter.com`)
- Set different modes for different sites
- Customize daily time limits per site
- Enable/disable sites without removing them

### Usage Tracking
- Records all visits to configured sites
- Shows daily/weekly statistics
- Top sites by time spent
- Export data as JSON or CSV

### Clean UI
- Dark theme designed for focus
- Dashboard with charts and insights
- Quick popup for today's stats
- Full settings page for configuration

## Installation

### Chrome

1. Download or clone this repository
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable "Developer mode" (toggle in top right)
4. Click "Load unpacked"
5. Select the `WebsiteBlockandTrack` folder
6. The extension icon should appear in your toolbar

### Edge

1. Download or clone this repository
2. Open Edge and navigate to `edge://extensions/`
3. Enable "Developer mode" (toggle in bottom left)
4. Click "Load unpacked"
5. Select the `WebsiteBlockandTrack` folder
6. The extension icon should appear in your toolbar

## Usage

### Adding Sites

1. Click the extension icon in your toolbar
2. Click "Dashboard" or "Settings" button
3. Go to the "Sites" tab
4. Click "Add Site"
5. Enter the domain (e.g., `youtube.com`)
6. Optionally add a label
7. Choose mode: "Patience", "Block", or "Always Block (Permaban)"
8. Set daily limit in minutes (not applicable for Always Block)
9. Click "Save Site"

### Understanding the Modes

| Mode | Behavior | When Limit Reached |
|------|----------|-------------------|
| Patience | 60-second countdown, then access | Shows countdown page, site NOT loaded in background |
| Block | Hard block, no access | Shows block page with extend/reset options |
| Always Block | Immediately blocks, no countdown | Shows permaban message, no bypass options |

### Quick Popup

Click the extension icon to see:
- Time saved today
- Number of blocked sessions
- Top sites by usage
- Quick toggle to enable/disable

### Dashboard

The dashboard shows:
- Weekly activity chart
- Top sites this week
- Total time saved
- Session counts

### Settings

Configure:
- Default daily limit for new sites
- Patience countdown duration (default 60 seconds)
- Notification preferences
- Data export and retention

## How It Works

### Blocking Flow

1. You navigate to a URL (e.g., `youtube.com`)
2. Background script intercepts the navigation
3. Checks if site is configured and enabled
4. Looks up today's usage for that site
5. If under limit: navigation proceeds normally
6. If at/over limit:
   - **Block mode**: Redirects to block page
   - **Patience mode**: Redirects to countdown page
   - **Always Block**: Immediately blocks without checking usage

### Patience Mode Implementation

When patience mode triggers:
1. The target website URL is NEVER loaded
2. A countdown page appears showing 60 seconds
3. The countdown is animated with progress indicators
4. No communication with the target site occurs
5. After countdown, the background is notified
6. User's tab is redirected to the target site

### Daily Reset

Usage counters reset at midnight (local time). The block/patience state resets daily. Always Block mode does not reset.

### Data Storage

All data is stored locally in `chrome.storage.local`:
- Site configurations
- Daily usage records
- Settings preferences

Data is retained for 90 days, then automatically cleaned up.

## File Structure

```
website-block-track/
├── manifest.json          # Extension manifest (v3)
├── background.js          # Service worker - blocking logic
├── content.js            # Content script (minimal)
├── popup/
│   ├── popup.html        # Quick stats popup
│   ├── popup.css
│   └── popup.js
├── options/
│   ├── options.html      # Dashboard/settings page
│   ├── options.css
│   └── options.js
├── pages/
│   ├── blocked.html      # Block page
│   ├── patience.html     # Patience countdown page
│   └── styles.css        # Shared page styles
├── shared/               # (Referenced but code inlined in background.js)
├── assets/
│   ├── icon-16.png
│   ├── icon-48.png
│   └── icon-128.png
├── SPEC.md               # Design specification
└── README.md
```

## Development

### Prerequisites
- Chrome or Edge browser
- Developer mode enabled
- Basic understanding of Manifest V3 extensions

### Testing Changes

1. Make changes to source files
2. Go to `chrome://extensions/` or `edge://extensions/`
3. Click the reload button on your extension card
4. Test the changes

### Debugging

**Background Script**
- Go to `chrome://extensions/`
- Find your extension
- Click "Service Worker" link under "Inspect views"
- Use console.log for debugging

**Popup**
- Right-click the extension icon
- Choose "Inspect Popup"

**Options Page**
- Right-click extension icon
- Choose "Options"

**Block/Patience Pages**
- Open the page and right-click
- Choose "Inspect"

## Privacy

This extension stores all data locally on your device:
- No data is sent to external servers
- No analytics or tracking beyond your local usage
- No data collection whatsoever
- You can export or delete your data at any time

## Troubleshooting

### Extension not loading
- Ensure you're loading the folder containing manifest.json
- Check for errors in `chrome://extensions/`
- Make sure "Developer mode" is enabled

### Sites not being blocked
- Verify the site is added in the Sites list
- Check that the site is enabled (not disabled)
- Ensure the domain matches exactly (www.youtube.com vs youtube.com)
- For Always Block mode, limit setting doesn't matter - it's always blocked

### Countdown not appearing for patience mode
- Check browser console for errors
- Ensure content script has permission to run
- Try reloading the extension

### Want to reset usage before midnight
- Open the extension popup or dashboard
- Find the "Reset Today" button on the block page
- Or go to Sites and re-save a site to refresh

## License

MIT License - Feel free to use, modify, and distribute.

## Contributing

Contributions welcome! Feel free to submit issues and pull requests.