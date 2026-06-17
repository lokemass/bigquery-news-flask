import sys
import os

# Ensure local site-packages are loaded
local_site_packages = os.path.join(os.path.dirname(__file__), '.venv', 'Lib', 'site-packages')
if os.path.exists(local_site_packages):
    sys.path.insert(0, local_site_packages)

import time
import requests
import feedparser
from flask import Flask, jsonify, render_template, request
from bs4 import BeautifulSoup

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

# In-memory cache
cache = {
    "data": None,
    "last_fetched": 0
}
CACHE_DURATION = 600  # 10 minutes

def parse_entry_html(html_content):
    """
    Parses the Google Cloud RSS feed entry HTML content.
    Splits the content by <h3> headers to identify separate updates and categories.
    """
    soup = BeautifulSoup(html_content, 'html.parser')
    updates = []
    
    current_category = None
    current_content_elements = []
    
    # Iterate through children
    for child in soup.contents:
        if child.name == 'h3':
            # Save previous update if it exists
            if current_category and current_content_elements:
                content_html = "".join(str(e) for e in current_content_elements).strip()
                # Clean text version for tweet description
                text_content = BeautifulSoup(content_html, 'html.parser').get_text(separator=' ').strip()
                # Replace multiple spaces/newlines with single space
                text_content = " ".join(text_content.split())
                updates.append({
                    'category': current_category,
                    'content_html': content_html,
                    'text_content': text_content
                })
                current_content_elements = []
            current_category = child.get_text().strip()
        else:
            if child.name is not None or str(child).strip():
                current_content_elements.append(child)
                
    # Save the last update
    if current_category and current_content_elements:
        content_html = "".join(str(e) for e in current_content_elements).strip()
        text_content = BeautifulSoup(content_html, 'html.parser').get_text(separator=' ').strip()
        text_content = " ".join(text_content.split())
        updates.append({
            'category': current_category,
            'content_html': content_html,
            'text_content': text_content
        })
        
    # Fallback: if no <h3> headings found, treat whole block as one general update
    if not updates:
        text_content = soup.get_text(separator=' ').strip()
        text_content = " ".join(text_content.split())
        updates.append({
            'category': 'General',
            'content_html': str(soup),
            'text_content': text_content
        })
        
    return updates

def fetch_and_parse_feed(force=False):
    """
    Fetches the BigQuery XML feed and parses it.
    Uses in-memory cache if cache is valid and force is False.
    """
    now = time.time()
    if not force and cache["data"] is not None and (now - cache["last_fetched"]) < CACHE_DURATION:
        return cache["data"], "cache"
        
    try:
        response = requests.get(FEED_URL, timeout=15)
        response.raise_for_status()
        
        feed = feedparser.parse(response.content)
        
        parsed_entries = []
        for entry in feed.entries:
            date_str = entry.get('title', 'Unknown Date')
            link = entry.get('link', 'https://docs.cloud.google.com/bigquery/docs/release-notes')
            updated = entry.get('updated', '')
            id_val = entry.get('id', '')
            
            # Extract HTML content
            html_content = entry.get('summary') or (entry.get('content')[0].get('value') if entry.get('content') else "")
            
            # Parse individual updates from HTML
            updates = parse_entry_html(html_content)
            
            parsed_entries.append({
                'date': date_str,
                'link': link,
                'updated': updated,
                'id': id_val,
                'updates': updates
            })
            
        cache["data"] = parsed_entries
        cache["last_fetched"] = now
        return parsed_entries, "network"
    except Exception as e:
        print(f"Error fetching feed: {e}")
        # If network call fails but we have cached data, return cached data
        if cache["data"] is not None:
            return cache["data"], "fallback_cache"
        raise e

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/updates')
def get_updates():
    force_refresh = request.args.get('force', 'false').lower() == 'true'
    try:
        data, source = fetch_and_parse_feed(force=force_refresh)
        return jsonify({
            'success': True,
            'source': source,
            'last_updated': time.strftime('%Y-%m-%d %H:%M:%S', time.localtime(cache["last_fetched"])),
            'data': data
        })
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

if __name__ == '__main__':
    # Run the Flask app on localhost:5000
    app.run(debug=True, host='127.0.0.1', port=5000)
