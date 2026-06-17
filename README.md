# BigQuery Release Notes Explorer

A modern, glassmorphic web application built with **Python Flask** and **plain vanilla HTML, CSS, and JavaScript** that parses the official Google Cloud BigQuery Release Notes feed, structures them into individual, filterable cards, and allows you to tweet about specific updates.

## 🚀 Quick Start

1. **Start the Flask Application**:
   Run the following command in the workspace directory (which will activate the local virtual environment dependencies):
   ```powershell
   python app.py
   ```
2. **Open the Dashboard**:
   Access the dashboard in your web browser:
   👉 **[http://127.0.0.1:5000](http://127.0.0.1:5000)**

---

## 🛠️ Features

* **Smart Feed Parsing**: Automatically fetches the official RSS/Atom feed from Google Cloud. Since daily updates are lumped together, the backend splits them by `<h3>` tags into granular, individual cards (Features, Announcements, Issues, Deprecations).
* **Live Text Search & Filtering**: Filter updates by category pills or search for terms instantly in real-time.
* **Refresh Button with Spinner**: Click "Refresh Notes" to trigger an uncached API pull to fetch the newest release notes.
* **One-Click X/Twitter Share**: Click the share icon on any card or select a card to open the **Tweet Composer**.
* **Character Counter with Visual Ring**: The Tweet Composer estimates character counts based on X/Twitter's 280-character limit (accounting for links being shortened to 23 characters). A circular progress ring changes color from blue to yellow to red depending on the remaining character limit.

---

## 📂 Project Structure

* `app.py` — Flask app, caching layer, and XML parser.
* `templates/index.html` — HTML layout for the dashboard.
* `static/css/style.css` — High-fidelity responsive glassmorphic styles.
* `static/js/app.js` — Client-side search, filtering, and Twitter Composer logic.
* `.gitignore` — Ignore file configured for Python and IDEs.
* `.venv/` — Virtual environment containing dependencies (`flask`, `feedparser`, `beautifulsoup4`, `requests`).

---

## 🔌 API Reference

### `GET /api/updates`
Fetches and returns the structured release notes.
* **Query Parameters**:
  * `force=true` (optional): Clears the backend cache and fetches fresh data from Google's servers.
* **Response Format**:
  ```json
  {
    "success": true,
    "source": "network", // or "cache", "fallback_cache"
    "last_updated": "2026-06-17 08:00:00",
    "data": [
      {
        "date": "June 16, 2026",
        "link": "https://docs.cloud.google.com/bigquery/docs/release-notes#June_16_2026",
        "updated": "2026-06-16T00:00:00-07:00",
        "updates": [
          {
            "category": "Announcement",
            "content_html": "<p>Table Explorer behavior is moving...</p>",
            "text_content": "Table Explorer behavior is moving to the Reference panel..."
          }
        ]
      }
    ]
  }
  ```
