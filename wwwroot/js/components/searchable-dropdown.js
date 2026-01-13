/**
 * Share Register System - Searchable Dropdown Component
 * Custom dropdown with search, keyboard navigation, and async loading
 */

class SearchableDropdown {
    constructor(element, options = {}) {
        this.element = typeof element === 'string' ? document.querySelector(element) : element;

        if (!this.element) {
            console.error('SearchableDropdown: Element not found');
            return;
        }

        // Prevent double initialization
        if (this.element._searchableDropdown) {
            return;
        }
        this.element._searchableDropdown = this;

        this.options = {
            placeholder: 'Select an option...',
            searchPlaceholder: 'Search...',
            noResultsText: 'No results found',
            loadingText: 'Loading...',
            clearable: true,
            searchable: true,
            multiple: false,
            minSearchLength: 0,
            maxDisplayItems: 50,
            fetchUrl: null,
            fetchMethod: 'GET',
            valueField: 'id',
            labelField: 'name',
            onChange: null,
            onSearch: null,
            ...options
        };

        this.isOpen = false;
        this.selectedValue = this.options.multiple ? [] : null;
        this.selectedLabel = this.options.multiple ? [] : '';
        this.highlightedIndex = -1;
        this.items = [];
        this.filteredItems = [];
        this.isLoading = false;

        this.init();
    }

    init() {
        this.createDropdown();
        this.bindEvents();

        // Load items from native select options if it's a select element
        if (this.element.tagName === 'SELECT') {
            const options = Array.from(this.element.options);
            this.items = options
                .filter(opt => opt.value) // Skip empty/placeholder options
                .map(opt => ({
                    [this.options.valueField]: opt.value,
                    [this.options.labelField]: opt.textContent
                }));
            this.filteredItems = [...this.items];
            this.renderItems();

            // Set initial value if select has one
            if (this.element.value) {
                this.setValue(this.element.value, false);
            }
            return;
        }

        // Load initial data if items are provided as JSON
        if (this.element.dataset.items) {
            try {
                this.items = JSON.parse(this.element.dataset.items);
                this.filteredItems = [...this.items];
                this.renderItems();
            } catch (e) {
                console.error('Invalid JSON in data-items');
            }
        }

        // Set initial value if provided
        if (this.element.dataset.value) {
            this.setValue(this.element.dataset.value, false);
        }
    }

    createDropdown() {
        // Hide original element
        this.element.style.display = 'none';

        // Create wrapper
        this.wrapper = document.createElement('div');
        this.wrapper.className = 'dropdown-wrapper';

        // Create trigger button
        this.trigger = document.createElement('button');
        this.trigger.type = 'button';
        this.trigger.className = 'dropdown-trigger';
        this.trigger.innerHTML = `
            <span class="dropdown-value">${this.options.placeholder}</span>
            <span class="dropdown-icons">
                ${this.options.clearable ? '<span class="dropdown-clear hidden" aria-label="Clear">×</span>' : ''}
                <span class="dropdown-arrow">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M6 9l6 6 6-6"/>
                    </svg>
                </span>
            </span>
        `;

        // Create dropdown menu (will be appended to body on open)
        this.menu = document.createElement('div');
        this.menu.className = 'dropdown-menu';
        this.menu.style.display = 'none';

        // Create search input
        if (this.options.searchable) {
            this.searchWrapper = document.createElement('div');
            this.searchWrapper.className = 'dropdown-search';
            this.searchWrapper.innerHTML = `
                <input type="text"
                       class="dropdown-search-input"
                       placeholder="${this.options.searchPlaceholder}"
                       autocomplete="off">
            `;
            this.searchInput = this.searchWrapper.querySelector('input');
            this.menu.appendChild(this.searchWrapper);
        }

        // Create items container
        this.itemsContainer = document.createElement('div');
        this.itemsContainer.className = 'dropdown-items';
        this.menu.appendChild(this.itemsContainer);

        // Assemble wrapper (trigger only)
        this.wrapper.appendChild(this.trigger);
        this.element.parentNode.insertBefore(this.wrapper, this.element.nextSibling);

        // Get clear button reference
        this.clearBtn = this.trigger.querySelector('.dropdown-clear');
    }

    bindEvents() {
        // Toggle dropdown
        this.trigger.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();

            if (e.target.closest('.dropdown-clear')) {
                this.clear();
                return;
            }

            this.isOpen ? this.close() : this.open();
        });

        // Search input
        if (this.searchInput) {
            this.searchInput.addEventListener('input', (e) => {
                this.handleSearch(e.target.value);
            });

            this.searchInput.addEventListener('keydown', (e) => {
                this.handleKeyDown(e);
            });
        }

        // Keyboard navigation on trigger
        this.trigger.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
                e.preventDefault();
                this.open();
            }
        });

        // Item clicks
        this.itemsContainer.addEventListener('click', (e) => {
            const item = e.target.closest('.dropdown-item');
            if (item && !item.classList.contains('disabled')) {
                this.selectItem(item.dataset.value);
            }
        });

        // Close on outside click
        document.addEventListener('click', (e) => {
            // Check if click is outside both wrapper AND menu (since menu is portaled)
            if (!this.wrapper.contains(e.target) && !this.menu.contains(e.target)) {
                this.close();
            }
        });

        // Close on escape
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.isOpen) {
                this.close();
                this.trigger.focus();
            }
        });
    }

    handleKeyDown(e) {
        switch (e.key) {
            case 'ArrowDown':
                e.preventDefault();
                this.highlightNext();
                break;
            case 'ArrowUp':
                e.preventDefault();
                this.highlightPrev();
                break;
            case 'Enter':
                e.preventDefault();
                if (this.highlightedIndex >= 0) {
                    const item = this.filteredItems[this.highlightedIndex];
                    if (item) {
                        this.selectItem(item[this.options.valueField]);
                    }
                }
                break;
            case 'Tab':
                this.close();
                break;
        }
    }

    handleSearch(query) {
        const searchTerm = query.toLowerCase().trim();

        // Custom search handler
        if (typeof this.options.onSearch === 'function') {
            this.options.onSearch(searchTerm, this);
            return;
        }

        // Fetch from URL if configured
        if (this.options.fetchUrl && searchTerm.length >= this.options.minSearchLength) {
            this.fetchItems(searchTerm);
            return;
        }

        // Local filtering
        if (searchTerm.length < this.options.minSearchLength) {
            this.filteredItems = [...this.items];
        } else {
            this.filteredItems = this.items.filter(item => {
                const label = item[this.options.labelField] || '';
                return label.toLowerCase().includes(searchTerm);
            });
        }

        this.highlightedIndex = -1;
        this.renderItems();
    }

    async fetchItems(query = '') {
        this.isLoading = true;
        this.renderItems();

        try {
            const url = new URL(this.options.fetchUrl, window.location.origin);
            url.searchParams.set('q', query);

            const response = await fetch(url.toString(), {
                method: this.options.fetchMethod,
                headers: {
                    'Accept': 'application/json'
                }
            });

            if (!response.ok) throw new Error('Network response was not ok');

            const data = await response.json();
            this.items = Array.isArray(data) ? data : data.items || data.results || [];
            this.filteredItems = [...this.items];
        } catch (error) {
            console.error('Error fetching dropdown items:', error);
            this.filteredItems = [];
        } finally {
            this.isLoading = false;
            this.renderItems();
        }
    }

    renderItems() {
        if (this.isLoading) {
            this.itemsContainer.innerHTML = `
                <div class="dropdown-message">
                    <span class="spinner spinner-sm"></span>
                    <span>${this.options.loadingText}</span>
                </div>
            `;
            return;
        }

        if (this.filteredItems.length === 0) {
            this.itemsContainer.innerHTML = `
                <div class="dropdown-message">${this.options.noResultsText}</div>
            `;
            return;
        }

        const itemsToRender = this.filteredItems.slice(0, this.options.maxDisplayItems);

        this.itemsContainer.innerHTML = itemsToRender.map((item, index) => {
            const value = item[this.options.valueField];
            const label = item[this.options.labelField];
            const isSelected = this.options.multiple
                ? this.selectedValue.includes(value)
                : this.selectedValue === value;
            const isHighlighted = index === this.highlightedIndex;

            return `
                <div class="dropdown-item ${isSelected ? 'selected' : ''} ${isHighlighted ? 'highlighted' : ''}"
                     data-value="${value}"
                     role="option"
                     aria-selected="${isSelected}">
                    ${this.options.multiple ? `
                        <span class="dropdown-checkbox">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                                <polyline points="20 6 9 17 4 12"/>
                            </svg>
                        </span>
                    ` : ''}
                    <span class="dropdown-item-label">${label}</span>
                    ${item.description ? `<span class="dropdown-item-desc">${item.description}</span>` : ''}
                </div>
            `;
        }).join('');

        // Show count if more items exist
        if (this.filteredItems.length > this.options.maxDisplayItems) {
            this.itemsContainer.innerHTML += `
                <div class="dropdown-message text-xs">
                    Showing ${this.options.maxDisplayItems} of ${this.filteredItems.length} results
                </div>
            `;
        }
    }

    selectItem(value) {
        const item = this.items.find(i => String(i[this.options.valueField]) === String(value));
        if (!item) return;

        if (this.options.multiple) {
            const index = this.selectedValue.indexOf(value);
            if (index > -1) {
                this.selectedValue.splice(index, 1);
                this.selectedLabel.splice(index, 1);
            } else {
                this.selectedValue.push(value);
                this.selectedLabel.push(item[this.options.labelField]);
            }
        } else {
            this.selectedValue = value;
            this.selectedLabel = item[this.options.labelField];
            this.close();
        }

        this.updateDisplay();
        this.updateOriginalElement();
        this.renderItems();

        // Callback
        if (typeof this.options.onChange === 'function') {
            this.options.onChange(this.selectedValue, item, this);
        }

        // Dispatch change event
        this.element.dispatchEvent(new CustomEvent('change', {
            detail: { value: this.selectedValue, item }
        }));
    }

    updateDisplay() {
        const valueEl = this.trigger.querySelector('.dropdown-value');

        if (this.options.multiple) {
            if (this.selectedValue.length === 0) {
                valueEl.textContent = this.options.placeholder;
                valueEl.classList.add('placeholder');
            } else {
                valueEl.textContent = this.selectedLabel.join(', ');
                valueEl.classList.remove('placeholder');
            }

            if (this.clearBtn) {
                this.clearBtn.classList.toggle('hidden', this.selectedValue.length === 0);
            }
        } else {
            if (this.selectedValue === null) {
                valueEl.textContent = this.options.placeholder;
                valueEl.classList.add('placeholder');
            } else {
                valueEl.textContent = this.selectedLabel;
                valueEl.classList.remove('placeholder');
            }

            if (this.clearBtn) {
                this.clearBtn.classList.toggle('hidden', this.selectedValue === null);
            }
        }
    }

    updateOriginalElement() {
        // Update hidden input/select
        if (this.element.tagName === 'SELECT') {
            this.element.value = this.selectedValue;
        } else {
            this.element.value = this.options.multiple
                ? JSON.stringify(this.selectedValue)
                : this.selectedValue || '';
        }
    }

    highlightNext() {
        if (this.filteredItems.length === 0) return;
        this.highlightedIndex = (this.highlightedIndex + 1) % this.filteredItems.length;
        this.renderItems();
        this.scrollToHighlighted();
    }

    highlightPrev() {
        if (this.filteredItems.length === 0) return;
        this.highlightedIndex = this.highlightedIndex <= 0
            ? this.filteredItems.length - 1
            : this.highlightedIndex - 1;
        this.renderItems();
        this.scrollToHighlighted();
    }

    scrollToHighlighted() {
        const highlighted = this.itemsContainer.querySelector('.highlighted');
        if (highlighted) {
            highlighted.scrollIntoView({ block: 'nearest' });
        }
    }

    open() {
        if (this.isOpen) return;

        this.isOpen = true;
        this.wrapper.classList.add('open');
        this.trigger.setAttribute('aria-expanded', 'true');

        // Move menu to body to avoid overflow issues
        document.body.appendChild(this.menu);
        this.menu.style.display = 'flex'; // It's a flex column

        // Reset filter and render items FIRST so we can calculate height correctly
        this.filteredItems = [...this.items];
        this.renderItems();

        // Position the menu after rendering
        this.positionMenu();

        // Focus search input
        if (this.searchInput) {
            this.searchInput.value = '';
            // Small timeout to allow render
            requestAnimationFrame(() => this.searchInput.focus());
        }

        // Add resize listener to reposition
        this.onResize = () => this.positionMenu();
        window.addEventListener('resize', this.onResize);
        window.addEventListener('scroll', this.onResize, true);
    }

    close() {
        if (!this.isOpen) return;

        this.isOpen = false;
        this.menu.classList.add('closing');
        this.wrapper.classList.remove('open');
        this.trigger.setAttribute('aria-expanded', 'false');

        // Remove listeners
        if (this.onResize) {
            window.removeEventListener('resize', this.onResize);
            window.removeEventListener('scroll', this.onResize, true);
        }

        setTimeout(() => {
            this.menu.style.display = 'none';
            this.menu.classList.remove('closing');

            // Remove from body but keep reference
            if (this.menu.parentNode === document.body) {
                document.body.removeChild(this.menu);
            }

            this.highlightedIndex = -1;
        }, 150);
    }

    positionMenu() {
        const rect = this.trigger.getBoundingClientRect();
        const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
        const scrollLeft = window.pageXOffset || document.documentElement.scrollLeft;

        // Default position (bottom)
        let top = rect.bottom + scrollTop + 4; // 4px gap
        let left = rect.left + scrollLeft;
        let width = rect.width;

        // Check availability below
        const spaceBelow = window.innerHeight - rect.bottom;
        const menuHeight = this.menu.offsetHeight || 300; // Estimate if hidden

        // Flip if not enough space below but enough above
        if (spaceBelow < menuHeight && rect.top > menuHeight) {
            top = rect.top + scrollTop - menuHeight - 4;
            this.menu.classList.add('dropdown-up');
        } else {
            this.menu.classList.remove('dropdown-up');
        }

        this.menu.style.top = `${top}px`;
        this.menu.style.left = `${left}px`;
        this.menu.style.width = `${width}px`;
    }

    setValue(value, triggerChange = true) {
        if (this.options.multiple) {
            this.selectedValue = Array.isArray(value) ? value : [value];
            this.selectedLabel = this.selectedValue.map(v => {
                const item = this.items.find(i => String(i[this.options.valueField]) === String(v));
                return item ? item[this.options.labelField] : v;
            });
        } else {
            this.selectedValue = value;
            const item = this.items.find(i => String(i[this.options.valueField]) === String(value));
            this.selectedLabel = item ? item[this.options.labelField] : value;
        }

        this.updateDisplay();
        this.updateOriginalElement();
        this.renderItems();

        if (triggerChange && typeof this.options.onChange === 'function') {
            const item = this.items.find(i => String(i[this.options.valueField]) === String(value));
            this.options.onChange(this.selectedValue, item, this);
        }
    }

    getValue() {
        return this.selectedValue;
    }

    setItems(items) {
        this.items = items;
        this.filteredItems = [...items];
        this.renderItems();
    }

    clear() {
        this.selectedValue = this.options.multiple ? [] : null;
        this.selectedLabel = this.options.multiple ? [] : '';
        this.updateDisplay();
        this.updateOriginalElement();
        this.renderItems();

        if (typeof this.options.onChange === 'function') {
            this.options.onChange(this.selectedValue, null, this);
        }

        this.element.dispatchEvent(new CustomEvent('change', {
            detail: { value: this.selectedValue, item: null }
        }));
    }

    destroy() {
        this.wrapper.remove();
        if (this.menu && this.menu.parentNode) {
            this.menu.parentNode.removeChild(this.menu);
        }
        this.element.style.display = '';

        // Remove listeners
        if (this.onResize) {
            window.removeEventListener('resize', this.onResize);
            window.removeEventListener('scroll', this.onResize, true);
        }
    }
}

// Dropdown styles
const dropdownStyles = `
    .dropdown-wrapper {
        position: relative;
        width: 100%;
        z-index: 100;
    }
    
    .dropdown-trigger {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: var(--space-3) var(--space-4);
        background: var(--bg-primary);
        border: 1px solid var(--border-light);
        border-radius: var(--radius-lg);
        font-size: var(--text-base);
        color: var(--text-primary);
        cursor: pointer;
        transition: all var(--transition-fast);
        text-align: left;
    }
    
    .dropdown-trigger:hover {
        border-color: var(--border-medium);
    }
    
    .dropdown-trigger:focus {
        outline: none;
        border-color: var(--color-primary);
        box-shadow: 0 0 0 3px var(--color-primary-100);
    }
    
    .dropdown-wrapper.open .dropdown-trigger {
        border-color: var(--color-primary);
        box-shadow: 0 0 0 3px var(--color-primary-100);
    }
    
    .dropdown-value {
        flex: 1;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
    
    .dropdown-value.placeholder {
        color: var(--text-tertiary);
    }
    
    .dropdown-icons {
        display: flex;
        align-items: center;
        gap: var(--space-2);
        color: var(--text-tertiary);
    }
    
    .dropdown-clear {
        width: 20px;
        height: 20px;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: var(--radius-full);
        font-size: 16px;
        line-height: 1;
    }
    
    .dropdown-clear:hover {
        background: var(--color-gray-200);
        color: var(--text-primary);
    }
    
    .dropdown-clear.hidden {
        display: none;
    }
    
    .dropdown-arrow {
        transition: transform var(--transition-fast);
    }
    
    .dropdown-wrapper.open .dropdown-arrow {
        transform: rotate(180deg);
    }
    
    .dropdown-menu {
        position: absolute;
        top: 100%;
        left: 0;
        right: 0;
        margin-top: var(--space-1);
        background: var(--bg-primary);
        border: 1px solid var(--border-light);
        border-radius: var(--radius-lg);
        box-shadow: var(--shadow-lg);
        z-index: 9999;
        max-height: 300px;
        overflow: hidden;
        display: flex;
        flex-direction: column;
    }
    
    .dropdown-menu.dropdown-up {
        /* top/bottom managed by JS for Portal positioning */
        margin-top: 0;
        margin-bottom: var(--space-1);
        border-bottom: 1px solid var(--border-light);
        border-top: none;
        border-radius: var(--radius-lg) var(--radius-lg) 0 0;
        box-shadow: 0 -4px 6px -1px rgba(0, 0, 0, 0.1), 0 -2px 4px -1px rgba(0, 0, 0, 0.06);
    }
    
    .dropdown-search {
        padding: var(--space-2);
        border-bottom: 1px solid var(--border-light);
    }
    
    .dropdown-search-input {
        width: 100%;
        padding: var(--space-2) var(--space-3);
        border: 1px solid var(--border-light);
        border-radius: var(--radius-md);
        font-size: var(--text-sm);
    }
    
    .dropdown-search-input:focus {
        outline: none;
        border-color: var(--color-primary);
    }
    
    .dropdown-items {
        overflow-y: auto;
        flex: 1;
    }
    
    .dropdown-item {
        display: flex;
        align-items: center;
        gap: var(--space-2);
        padding: var(--space-3) var(--space-4);
        cursor: pointer;
        transition: background var(--transition-fast);
    }
    
    .dropdown-item:hover,
    .dropdown-item.highlighted {
        background: var(--color-gray-50);
    }
    
    .dropdown-item.selected {
        background: var(--color-primary-50);
        color: var(--color-primary);
    }
    
    .dropdown-item.disabled {
        opacity: 0.5;
        cursor: not-allowed;
    }
    
    .dropdown-checkbox {
        width: 18px;
        height: 18px;
        display: flex;
        align-items: center;
        justify-content: center;
        border: 2px solid var(--border-medium);
        border-radius: var(--radius-sm);
        color: transparent;
    }
    
    .dropdown-item.selected .dropdown-checkbox {
        background: var(--color-primary);
        border-color: var(--color-primary);
        color: white;
    }
    
    .dropdown-item-label {
        flex: 1;
    }
    
    .dropdown-item-desc {
        font-size: var(--text-xs);
        color: var(--text-tertiary);
    }
    
    .dropdown-message {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: var(--space-2);
        padding: var(--space-4);
        color: var(--text-tertiary);
        font-size: var(--text-sm);
    }
`;

// Inject styles
if (!document.getElementById('dropdown-styles')) {
    const styleSheet = document.createElement('style');
    styleSheet.id = 'dropdown-styles';
    styleSheet.textContent = dropdownStyles;
    document.head.appendChild(styleSheet);
}

// Auto-initialize dropdowns with data attribute
document.addEventListener('DOMContentLoaded', () => {
    // Initialize elements marked with data-searchable-dropdown attribute
    document.querySelectorAll('[data-searchable-dropdown]').forEach(el => {
        new SearchableDropdown(el, {
            ...JSON.parse(el.dataset.dropdownOptions || '{}')
        });
    });

    // Also auto-initialize all select elements with .form-select class
    // This ensures all dropdowns have search functionality
    document.querySelectorAll('select.form-select').forEach(el => {
        // Skip if already initialized with data-searchable-dropdown
        if (el.hasAttribute('data-searchable-dropdown')) return;
        // Skip if already has a SearchableDropdown wrapper
        if (el.style.display === 'none' && el.nextElementSibling?.classList?.contains('dropdown-wrapper')) return;

        new SearchableDropdown(el, { searchable: true });
    });
});

// Export
if (typeof module !== 'undefined' && module.exports) {
    module.exports = SearchableDropdown;
}

window.SearchableDropdown = SearchableDropdown;
