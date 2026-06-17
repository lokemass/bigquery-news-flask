// Application State
let appState = {
    entries: [],       // Raw entries from API
    filteredUpdates: [], // Flat list of updates after search/filter
    selectedUpdate: null, // Currently selected update for tweeting
    activeCategory: 'ALL',
    searchQuery: ''
};

// SVG Icons (defined as template strings)
const ICONS = {
    check: `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`,
    share: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"></path><polyline points="16 6 12 2 8 6"></polyline><line x1="12" y1="2" x2="12" y2="15"></line></svg>`,
    externalLink: `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>`
};

// DOM Elements
const dom = {
    syncStatus: document.getElementById('sync-status'),
    btnRefresh: document.getElementById('btn-refresh'),
    searchInput: document.getElementById('search-input'),
    categoryFilters: document.getElementById('category-filters'),
    feedContainer: document.getElementById('feed-container'),
    loadingState: document.getElementById('loading-state'),
    emptyState: document.getElementById('empty-state'),
    errorState: document.getElementById('error-state'),
    errorMessage: document.getElementById('error-message'),
    btnRetry: document.getElementById('btn-retry'),
    btnDeselectAll: document.getElementById('btn-deselect-all'),
    resultsCount: document.getElementById('results-count'),
    
    // Stats
    statTotal: document.getElementById('stat-total'),
    statFeatures: document.getElementById('stat-features'),
    
    // Composer
    composerCard: document.getElementById('composer-card'),
    composerPlaceholder: document.getElementById('composer-placeholder'),
    composerContent: document.getElementById('composer-content'),
    composerSelectionBadge: document.getElementById('composer-selection-badge'),
    tweetTextarea: document.getElementById('tweet-textarea'),
    charProgressBar: document.getElementById('char-progress-bar'),
    charCount: document.getElementById('char-count'),
    charWarning: document.getElementById('char-warning'),
    btnTweet: document.getElementById('btn-tweet')
};

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    fetchUpdates();
    setupEventListeners();
});

// Setup Event Listeners
function setupEventListeners() {
    // Refresh buttons
    dom.btnRefresh.addEventListener('click', () => fetchUpdates(true));
    dom.btnRetry.addEventListener('click', () => fetchUpdates(true));
    
    // Search input (debounce for performance)
    let searchTimeout;
    dom.searchInput.addEventListener('input', (e) => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
            appState.searchQuery = e.target.value.trim().toLowerCase();
            applyFilters();
        }, 200);
    });

    // Category filter pills
    dom.categoryFilters.addEventListener('click', (e) => {
        const pill = e.target.closest('.filter-pill');
        if (!pill) return;
        
        // Remove active class from all
        dom.categoryFilters.querySelectorAll('.filter-pill').forEach(btn => btn.classList.remove('active'));
        // Add active to clicked
        pill.classList.add('active');
        
        appState.activeCategory = pill.getAttribute('data-category');
        applyFilters();
    });

    // Deselect active item
    dom.btnDeselectAll.addEventListener('click', deselectUpdate);

    // Composer textarea change handlers
    dom.tweetTextarea.addEventListener('input', updateCharCounter);

    // Tweet Button click
    dom.btnTweet.addEventListener('click', executeTweet);
}

// Fetch Release Notes from API
async function fetchUpdates(force = false) {
    showLoading();
    setSyncingStatus(true);
    
    try {
        const url = `/api/updates${force ? '?force=true' : ''}`;
        const response = await fetch(url);
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const result = await response.json();
        
        if (result.success) {
            appState.entries = result.data;
            
            // Format status text
            let sourceLabel = "Network";
            if (result.source === "cache") sourceLabel = "Cache";
            if (result.source === "fallback_cache") sourceLabel = "Cache (Offline)";
            
            updateStatusText(`Synced from ${sourceLabel} at ${result.last_updated}`);
            
            // Apply filtering and render
            applyFilters();
            updateStats();
        } else {
            throw new Error(result.error || "Failed to fetch release notes");
        }
    } catch (error) {
        console.error("Fetch error:", error);
        showError(error.message);
        updateStatusText("Sync failed", true);
    } finally {
        setSyncingStatus(false);
    }
}

// Update Header Sync Status
function updateStatusText(message, isError = false) {
    const indicator = dom.syncStatus.querySelector('.status-indicator');
    const textEl = dom.syncStatus.querySelector('.status-text');
    
    textEl.textContent = message;
    indicator.className = 'status-indicator';
    
    if (isError) {
        indicator.style.backgroundColor = 'var(--color-deprecation)';
    } else {
        indicator.style.backgroundColor = 'var(--color-feature)';
    }
}

function setSyncingStatus(isSyncing) {
    const indicator = dom.syncStatus.querySelector('.status-indicator');
    if (isSyncing) {
        dom.btnRefresh.classList.add('refreshing');
        indicator.classList.add('syncing');
    } else {
        dom.btnRefresh.classList.remove('refreshing');
        indicator.classList.remove('syncing');
    }
}

// Show Loading state
function showLoading() {
    dom.loadingState.classList.remove('hidden');
    dom.feedContainer.classList.add('hidden');
    dom.emptyState.classList.add('hidden');
    dom.errorState.classList.add('hidden');
}

// Show Error state
function showError(msg) {
    dom.errorMessage.textContent = msg;
    dom.loadingState.classList.add('hidden');
    dom.feedContainer.classList.add('hidden');
    dom.emptyState.classList.add('hidden');
    dom.errorState.classList.remove('hidden');
}

// Update Global Stats
function updateStats() {
    let totalNotes = 0;
    let totalFeatures = 0;
    
    appState.entries.forEach(entry => {
        entry.updates.forEach(upd => {
            totalNotes++;
            if (upd.category.toLowerCase() === 'feature') {
                totalFeatures++;
            }
        });
    });
    
    dom.statTotal.textContent = totalNotes;
    dom.statFeatures.textContent = totalFeatures;
}

// Apply Filters (Search and Category)
function applyFilters() {
    const query = appState.searchQuery;
    const cat = appState.activeCategory;
    let filteredCount = 0;
    
    // Clear feed container
    dom.feedContainer.innerHTML = '';
    
    // Process entries
    appState.entries.forEach((entry, entryIdx) => {
        // Filter updates in this entry
        const matchedUpdates = entry.updates.filter(upd => {
            const matchesCat = (cat === 'ALL' || upd.category.toLowerCase() === cat.toLowerCase());
            const matchesSearch = !query || 
                upd.category.toLowerCase().includes(query) || 
                upd.text_content.toLowerCase().includes(query) ||
                entry.date.toLowerCase().includes(query);
            return matchesCat && matchesSearch;
        });
        
        if (matchedUpdates.length > 0) {
            filteredCount += matchedUpdates.length;
            
            // Create a date group
            const dateGroup = document.createElement('div');
            dateGroup.className = 'date-group';
            dateGroup.setAttribute('data-date', entry.date);
            
            // Date header
            const dateHeader = document.createElement('div');
            dateHeader.className = 'date-header';
            dateHeader.innerHTML = `
                <span>${entry.date}</span>
                <a href="${entry.link}" target="_blank" rel="noopener noreferrer" title="View official release notes for this day">
                    Official Notes ${ICONS.externalLink}
                </a>
            `;
            dateGroup.appendChild(dateHeader);
            
            // Updates container
            const updatesContainer = document.createElement('div');
            updatesContainer.className = 'date-group-updates';
            
            matchedUpdates.forEach((upd, updIdx) => {
                const uniqueId = `upd-${entryIdx}-${updIdx}`;
                const card = createUpdateCard(upd, entry, uniqueId);
                updatesContainer.appendChild(card);
            });
            
            dateGroup.appendChild(updatesContainer);
            dom.feedContainer.appendChild(dateGroup);
        }
    });
    
    // Update count labels
    dom.resultsCount.textContent = `Showing ${filteredCount} update${filteredCount !== 1 ? 's' : ''}`;
    
    // Handle empty state
    dom.loadingState.classList.add('hidden');
    dom.errorState.classList.add('hidden');
    
    if (filteredCount === 0) {
        dom.feedContainer.classList.add('hidden');
        dom.emptyState.classList.remove('hidden');
    } else {
        dom.feedContainer.classList.remove('hidden');
        dom.emptyState.classList.add('hidden');
    }
    
    // Restore selection highlight if the selected item is still in the DOM
    if (appState.selectedUpdate) {
        const selectedCard = document.getElementById(appState.selectedUpdate.domId);
        if (selectedCard) {
            selectedCard.classList.add('selected');
        }
    }
}

// Create Update Card Element
function createUpdateCard(update, entry, domId) {
    const card = document.createElement('div');
    card.className = 'update-card';
    card.id = domId;
    
    // Set custom property for border color indicator
    const catLower = update.category.toLowerCase();
    let catClass = 'badge-general';
    let borderHex = 'var(--text-muted)';
    
    if (catLower.includes('feature')) {
        catClass = 'badge-feature';
        borderHex = 'var(--color-feature)';
    } else if (catLower.includes('announcement')) {
        catClass = 'badge-announcement';
        borderHex = 'var(--color-announcement)';
    } else if (catLower.includes('issue') || catLower.includes('fix')) {
        catClass = 'badge-issue';
        borderHex = 'var(--color-issue)';
    } else if (catLower.includes('deprecated') || catLower.includes('removal')) {
        catClass = 'badge-deprecation';
        borderHex = 'var(--color-deprecation)';
    }
    
    card.style.setProperty('--badge-color', borderHex);
    
    // Card Inner HTML
    card.innerHTML = `
        <div class="card-checkbox-container">
            <div class="custom-checkbox" aria-label="Select update to tweet">
                ${ICONS.check}
            </div>
        </div>
        <div class="card-details">
            <div class="card-top">
                <span class="badge ${catClass}">${update.category}</span>
                <button class="card-share-btn" title="Tweet this specific update" aria-label="Tweet this specific update">
                    ${ICONS.share}
                </button>
            </div>
            <div class="card-body">
                ${update.content_html}
            </div>
        </div>
    `;
    
    // Add Click listener to the whole card to toggle selection
    card.addEventListener('click', (e) => {
        // Prevent click if clicking inside links to avoid interrupting navigation
        if (e.target.tagName === 'A') return;
        
        // Prevent triggering twice if clicking share icon, we handle share separately
        if (e.target.closest('.card-share-btn')) {
            e.stopPropagation();
            selectUpdateForTweeting(update, entry, domId);
            executeTweet();
            return;
        }
        
        toggleSelection(update, entry, domId);
    });
    
    return card;
}

// Toggle Selection
function toggleSelection(update, entry, domId) {
    const card = document.getElementById(domId);
    
    // If clicking the currently selected card, deselect it
    if (appState.selectedUpdate && appState.selectedUpdate.domId === domId) {
        deselectUpdate();
    } else {
        // Deselect previous
        if (appState.selectedUpdate) {
            const prevCard = document.getElementById(appState.selectedUpdate.domId);
            if (prevCard) prevCard.classList.remove('selected');
        }
        
        selectUpdateForTweeting(update, entry, domId);
        card.classList.add('selected');
    }
}

// Select Update and Prepare Composer
function selectUpdateForTweeting(update, entry, domId) {
    appState.selectedUpdate = {
        update: update,
        entry: entry,
        domId: domId
    };
    
    // Show composer details
    dom.composerPlaceholder.classList.add('hidden');
    dom.composerContent.classList.remove('hidden');
    dom.composerSelectionBadge.textContent = '1 selected';
    dom.btnDeselectAll.classList.remove('hidden');
    
    // Scroll composer into view on mobile
    if (window.innerWidth <= 1100) {
        dom.composerCard.scrollIntoView({ behavior: 'smooth' });
    }
    
    // Compose Default Tweet text
    // Format: BigQuery [Category] (Date) - Text... URL
    const dateStr = entry.date;
    const prefix = `BigQuery ${update.category} (${dateStr}): `;
    const suffix = `\n\nRelease notes: ${entry.link}`;
    
    // Calculate character allocation
    // Twitter handles URLs as 23 characters, but we write it as is and let the browser intent handle it.
    // However, to keep it within 280 characters in the UI composer, we will format it.
    // Twitter intent uses the raw text, counting links as 23.
    // Let's compute actual available length for the main text body.
    const urlLengthForTwitter = 23; 
    const staticTextLength = prefix.length + 2 + urlLengthForTwitter; // prefix + newlines + url
    const allowedBodyLength = 280 - staticTextLength;
    
    let bodyText = update.text_content;
    if (bodyText.length > allowedBodyLength) {
        bodyText = bodyText.substring(0, allowedBodyLength - 3) + '...';
    }
    
    dom.tweetTextarea.value = `${prefix}${bodyText}${suffix}`;
    updateCharCounter();
}

// Deselect active update
function deselectUpdate() {
    if (appState.selectedUpdate) {
        const card = document.getElementById(appState.selectedUpdate.domId);
        if (card) card.classList.remove('selected');
    }
    
    appState.selectedUpdate = null;
    
    // Reset composer to placeholder
    dom.composerPlaceholder.classList.remove('hidden');
    dom.composerContent.classList.add('hidden');
    dom.composerSelectionBadge.textContent = '0 selected';
    dom.btnDeselectAll.classList.add('hidden');
}

// Update Character Counter circular progress
function updateCharCounter() {
    const text = dom.tweetTextarea.value;
    
    // Twitter URL shortening logic for character counting:
    // Any URL starting with http/https is counted as 23 characters.
    // Let's write a parser to count characters in the same way Twitter does, or a close approximation.
    const urlRegex = /https?:\/\/[^\s]+/g;
    let parsedLength = text.length;
    
    const matches = text.match(urlRegex);
    if (matches) {
        matches.forEach(url => {
            parsedLength = parsedLength - url.length + 23;
        });
    }
    
    const maxChars = 280;
    const remaining = maxChars - parsedLength;
    
    dom.charCount.textContent = remaining;
    
    // Circle progress calculation (circumference is 2 * pi * r = 2 * 3.14159 * 14 = 88)
    const circumference = 88;
    const progress = Math.max(0, Math.min(parsedLength / maxChars, 1));
    const offset = circumference - (progress * circumference);
    
    dom.charProgressBar.style.strokeDashoffset = offset;
    
    // Color states based on character count
    if (remaining < 0) {
        dom.charProgressBar.style.stroke = 'var(--color-deprecation)';
        dom.charCount.style.color = 'var(--color-deprecation)';
        dom.btnTweet.disabled = true;
        dom.btnTweet.style.opacity = '0.5';
        dom.btnTweet.style.pointerEvents = 'none';
        dom.charWarning.textContent = 'Over character limit!';
        dom.charWarning.classList.add('visible');
    } else if (remaining <= 40) {
        dom.charProgressBar.style.stroke = 'var(--color-issue)';
        dom.charCount.style.color = 'var(--color-issue)';
        dom.btnTweet.disabled = false;
        dom.btnTweet.style.opacity = '1';
        dom.btnTweet.style.pointerEvents = 'auto';
        dom.charWarning.textContent = `${remaining} characters remaining`;
        dom.charWarning.classList.add('visible');
    } else {
        dom.charProgressBar.style.stroke = 'var(--accent-blue)';
        dom.charCount.style.color = 'var(--text-secondary)';
        dom.btnTweet.disabled = false;
        dom.btnTweet.style.opacity = '1';
        dom.btnTweet.style.pointerEvents = 'auto';
        dom.charWarning.classList.remove('visible');
    }
    
    if (parsedLength === 0) {
        dom.btnTweet.disabled = true;
        dom.btnTweet.style.opacity = '0.5';
    }
}

// Open Twitter Web Intent
function executeTweet() {
    const text = dom.tweetTextarea.value;
    if (!text || text.trim() === '') return;
    
    const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(twitterUrl, '_blank', 'noopener,noreferrer');
}
