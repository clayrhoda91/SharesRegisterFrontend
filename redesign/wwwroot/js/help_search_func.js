/**
 * Help Page Search & Filter Functionality
 * Simple inline content filtering with visual feedback
 */

class HelpPageController {
    constructor() {
        this.searchInput = document.getElementById('searchInput');
        this.allSections = [];
        this.allItems = [];
        this.noResultsEl = null;
        this.resultCountEl = null;
        this.init();
    }

    init() {
        if (!this.searchInput) return;

        // Create UI elements
        this.createUIElements();

        // Index all content
        this.indexContent();

        // Bind events
        this.bindEvents();

        // Initialize tabs if present
        this.initTabs();
    }

    createUIElements() {
        // Add result count element after search box
        this.resultCountEl = document.createElement('div');
        this.resultCountEl.className = 'search-result-count';
        this.resultCountEl.style.display = 'none';
        this.searchInput.parentNode.appendChild(this.resultCountEl);

        // Add no results message
        this.noResultsEl = document.createElement('div');
        this.noResultsEl.className = 'no-results-message';
        this.noResultsEl.innerHTML = `
            <div class="no-results-icon">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                    <circle cx="11" cy="11" r="8"/>
                    <path d="M21 21l-4.35-4.35"/>
                    <path d="M8 8l6 6M14 8l-6 6" stroke-opacity="0.5"/>
                </svg>
            </div>
            <h3>No results found</h3>
            <p>Try different keywords or clear the search to browse all topics</p>
            <button class="btn btn-secondary btn-sm" id="clearSearchBtn">Clear Search</button>
        `;
        this.noResultsEl.style.display = 'none';
        document.querySelector('.help-content-area')?.appendChild(this.noResultsEl);
    }

    indexContent() {
        // Index all searchable items
        document.querySelectorAll('.help-topic-card, .faq-item, .guide-step').forEach(item => {
            const text = item.textContent.toLowerCase();
            const section = item.closest('[data-section]');
            this.allItems.push({
                element: item,
                text: text,
                section: section
            });
        });

        // Index sections
        document.querySelectorAll('[data-section]').forEach(section => {
            this.allSections.push(section);
        });
    }

    bindEvents() {
        // Real-time search
        this.searchInput.addEventListener('input', (e) => {
            this.filter(e.target.value);
        });

        // Clear search button
        document.addEventListener('click', (e) => {
            if (e.target.id === 'clearSearchBtn' || e.target.closest('#clearSearchBtn')) {
                this.clearSearch();
            }
        });

        // Clear on Escape
        this.searchInput.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.clearSearch();
                this.searchInput.blur();
            }
        });

        // Keyboard shortcut to focus search
        document.addEventListener('keydown', (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
                e.preventDefault();
                this.searchInput.focus();
                this.searchInput.select();
            }
        });
    }

    initTabs() {
        const tabs = document.querySelectorAll('.help-tab');
        const panels = document.querySelectorAll('.help-panel');

        tabs.forEach(tab => {
            tab.addEventListener('click', () => {
                // Remove active from all
                tabs.forEach(t => t.classList.remove('active'));
                panels.forEach(p => p.classList.remove('active'));

                // Activate clicked
                tab.classList.add('active');
                const panelId = tab.dataset.tab;
                document.getElementById(panelId)?.classList.add('active');

                // Clear search when switching tabs
                this.clearSearch();
            });
        });
    }

    filter(query) {
        const trimmed = query.trim().toLowerCase();

        if (trimmed.length < 2) {
            this.showAll();
            this.resultCountEl.style.display = 'none';
            this.noResultsEl.style.display = 'none';
            return;
        }

        let matchCount = 0;
        let sectionsWithMatches = new Set();

        // Filter items
        this.allItems.forEach(item => {
            const matches = item.text.includes(trimmed);
            item.element.style.display = matches ? '' : 'none';

            if (matches) {
                matchCount++;
                if (item.section) {
                    sectionsWithMatches.add(item.section);
                }
                // Add highlight class
                item.element.classList.add('search-match');
            } else {
                item.element.classList.remove('search-match');
            }
        });

        // Show/hide sections based on matches
        this.allSections.forEach(section => {
            section.style.display = sectionsWithMatches.has(section) ? '' : 'none';
        });

        // Update UI
        if (matchCount > 0) {
            this.resultCountEl.textContent = `${matchCount} result${matchCount !== 1 ? 's' : ''} found`;
            this.resultCountEl.style.display = 'block';
            this.noResultsEl.style.display = 'none';
        } else {
            this.resultCountEl.style.display = 'none';
            this.noResultsEl.style.display = 'flex';
        }
    }

    showAll() {
        this.allItems.forEach(item => {
            item.element.style.display = '';
            item.element.classList.remove('search-match');
        });
        this.allSections.forEach(section => {
            section.style.display = '';
        });
    }

    clearSearch() {
        this.searchInput.value = '';
        this.showAll();
        this.resultCountEl.style.display = 'none';
        this.noResultsEl.style.display = 'none';
    }
}

// FAQ Toggle function
function toggleFaq(element) {
    const faqItem = element.closest('.faq-item');
    const wasOpen = faqItem.classList.contains('open');

    // Close all FAQ items in same group
    faqItem.closest('.faq-list')?.querySelectorAll('.faq-item').forEach(item => {
        item.classList.remove('open');
    });

    // Toggle clicked one
    if (!wasOpen) {
        faqItem.classList.add('open');
    }
}

// Initialize
document.addEventListener('DOMContentLoaded', function () {
    new HelpPageController();

    // Theme toggle
    document.getElementById('themeToggle')?.addEventListener('click', () => {
        if (typeof Helpers !== 'undefined') {
            Helpers.theme.toggle();
        }
    });

    // Mobile menu
    document.getElementById('mobileMenuBtn')?.addEventListener('click', () => {
        document.getElementById('sidebar')?.classList.add('open');
        document.getElementById('mobileOverlay')?.classList.add('visible');
    });
    document.getElementById('mobileOverlay')?.addEventListener('click', function () {
        document.getElementById('sidebar')?.classList.remove('open');
        this.classList.remove('visible');
    });

    // Smooth scroll for anchor links
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        });
    });
});
