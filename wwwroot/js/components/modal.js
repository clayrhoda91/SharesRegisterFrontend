/**
 * Share Register System - Modal Component
 * Fluid pop-in/pop-out modal with backdrop blur
 */

class Modal {
    constructor(options = {}) {
        this.options = {
            closeOnBackdrop: true,
            closeOnEscape: true,
            onOpen: null,
            onClose: null,
            ...options
        };
        
        this.isOpen = false;
        this.activeModal = null;
        this.previousActiveElement = null;
        this.focusableElements = [];
        
        this.init();
    }
    
    init() {
        // Create modal container if it doesn't exist
        if (!document.getElementById('modal-container')) {
            const container = document.createElement('div');
            container.id = 'modal-container';
            document.body.appendChild(container);
        }
        
        // Bind event listeners
        document.addEventListener('keydown', this.handleKeyDown.bind(this));
        
        // Find all modal triggers
        document.querySelectorAll('[data-modal-trigger]').forEach(trigger => {
            trigger.addEventListener('click', (e) => {
                e.preventDefault();
                const modalId = trigger.getAttribute('data-modal-trigger');
                this.open(modalId);
            });
        });
        
        // Find all modal close buttons
        document.querySelectorAll('[data-modal-close]').forEach(closeBtn => {
            closeBtn.addEventListener('click', () => {
                this.close();
            });
        });
    }
    
    /**
     * Open a modal by ID or create a dynamic modal
     * @param {string|object} modalConfig - Modal ID or configuration object
     */
    open(modalConfig) {
        // Store currently focused element for restoration
        this.previousActiveElement = document.activeElement;
        
        let modalElement;
        
        if (typeof modalConfig === 'string') {
            // Open existing modal by ID
            modalElement = document.getElementById(modalConfig);
            if (!modalElement) {
                console.error(`Modal with ID "${modalConfig}" not found`);
                return;
            }
        } else {
            // Create dynamic modal from config
            modalElement = this.createModal(modalConfig);
        }
        
        this.activeModal = modalElement;
        
        // Create backdrop
        const backdrop = document.createElement('div');
        backdrop.className = 'modal-backdrop';
        backdrop.setAttribute('data-modal-backdrop', '');
        
        if (this.options.closeOnBackdrop) {
            backdrop.addEventListener('click', (e) => {
                if (e.target === backdrop) {
                    this.close();
                }
            });
        }
        
        // Append to container
        const container = document.getElementById('modal-container');
        container.appendChild(backdrop);
        backdrop.appendChild(modalElement);
        
        // Show modal with animation
        modalElement.classList.add('modal-content');
        modalElement.classList.remove('closing');
        modalElement.style.display = 'block';
        
        // Prevent body scroll
        document.body.style.overflow = 'hidden';
        
        // Setup focus trap
        this.setupFocusTrap(modalElement);
        
        // Focus first focusable element
        requestAnimationFrame(() => {
            const firstFocusable = this.focusableElements[0];
            if (firstFocusable) {
                firstFocusable.focus();
            }
        });
        
        this.isOpen = true;
        
        // Callback
        if (typeof this.options.onOpen === 'function') {
            this.options.onOpen(modalElement);
        }
        
        // Dispatch custom event
        modalElement.dispatchEvent(new CustomEvent('modal:open', { bubbles: true }));
    }
    
    /**
     * Close the active modal
     */
    close() {
        if (!this.activeModal || !this.isOpen) return;
        
        const backdrop = document.querySelector('[data-modal-backdrop]');
        
        // Add closing animation classes
        this.activeModal.classList.add('closing');
        if (backdrop) {
            backdrop.classList.add('closing');
        }
        
        // Wait for animation to complete
        setTimeout(() => {
            // Remove modal from DOM
            if (backdrop && backdrop.parentNode) {
                backdrop.parentNode.removeChild(backdrop);
            }
            
            // Restore body scroll
            document.body.style.overflow = '';
            
            // Restore focus
            if (this.previousActiveElement) {
                this.previousActiveElement.focus();
            }
            
            // Dispatch custom event
            this.activeModal.dispatchEvent(new CustomEvent('modal:close', { bubbles: true }));
            
            // Callback
            if (typeof this.options.onClose === 'function') {
                this.options.onClose(this.activeModal);
            }
            
            this.isOpen = false;
            this.activeModal = null;
        }, 250); // Match CSS animation duration
    }
    
    /**
     * Create a modal element from configuration
     */
    createModal(config) {
        const modal = document.createElement('div');
        modal.className = `modal ${config.size ? `modal-${config.size}` : ''}`;
        modal.id = config.id || `modal-${Date.now()}`;
        
        modal.innerHTML = `
            <div class="modal-dialog">
                ${config.title ? `
                    <div class="modal-header">
                        <h3 class="modal-title">${config.title}</h3>
                        <button type="button" class="modal-close-btn" data-modal-close aria-label="Close">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M18 6L6 18M6 6l12 12"/>
                            </svg>
                        </button>
                    </div>
                ` : ''}
                <div class="modal-body">
                    ${config.content || ''}
                </div>
                ${config.footer ? `
                    <div class="modal-footer">
                        ${config.footer}
                    </div>
                ` : ''}
            </div>
        `;
        
        // Attach close handler
        modal.querySelector('[data-modal-close]')?.addEventListener('click', () => this.close());
        
        return modal;
    }
    
    /**
     * Handle keyboard events
     */
    handleKeyDown(e) {
        if (!this.isOpen) return;
        
        // Close on Escape
        if (e.key === 'Escape' && this.options.closeOnEscape) {
            e.preventDefault();
            this.close();
            return;
        }
        
        // Tab trap
        if (e.key === 'Tab') {
            this.handleTabKey(e);
        }
    }
    
    /**
     * Setup focus trap within modal
     */
    setupFocusTrap(modal) {
        const focusableSelector = [
            'a[href]',
            'button:not([disabled])',
            'textarea:not([disabled])',
            'input:not([disabled])',
            'select:not([disabled])',
            '[tabindex]:not([tabindex="-1"])'
        ].join(', ');
        
        this.focusableElements = Array.from(modal.querySelectorAll(focusableSelector));
    }
    
    /**
     * Handle tab key for focus trap
     */
    handleTabKey(e) {
        if (this.focusableElements.length === 0) return;
        
        const firstElement = this.focusableElements[0];
        const lastElement = this.focusableElements[this.focusableElements.length - 1];
        
        if (e.shiftKey && document.activeElement === firstElement) {
            e.preventDefault();
            lastElement.focus();
        } else if (!e.shiftKey && document.activeElement === lastElement) {
            e.preventDefault();
            firstElement.focus();
        }
    }
    
    /**
     * Confirm dialog helper
     */
    static confirm(options) {
        return new Promise((resolve) => {
            const modal = new Modal({
                closeOnBackdrop: false,
                closeOnEscape: false,
                onClose: () => resolve(false)
            });
            
            const config = {
                id: 'confirm-modal',
                title: options.title || 'Confirm',
                content: `
                    <p class="text-secondary">${options.message || 'Are you sure?'}</p>
                `,
                footer: `
                    <button type="button" class="btn btn-secondary" data-action="cancel">
                        ${options.cancelText || 'Cancel'}
                    </button>
                    <button type="button" class="btn btn-primary" data-action="confirm">
                        ${options.confirmText || 'Confirm'}
                    </button>
                `
            };
            
            modal.open(config);
            
            // Handle button clicks
            document.querySelector('#confirm-modal [data-action="cancel"]').addEventListener('click', () => {
                modal.close();
                resolve(false);
            });
            
            document.querySelector('#confirm-modal [data-action="confirm"]').addEventListener('click', () => {
                modal.close();
                resolve(true);
            });
        });
    }
    
    /**
     * Alert dialog helper
     */
    static alert(options) {
        return new Promise((resolve) => {
            const modal = new Modal({
                onClose: () => resolve()
            });
            
            const config = {
                id: 'alert-modal',
                title: options.title || 'Alert',
                content: `
                    <p class="text-secondary">${options.message || ''}</p>
                `,
                footer: `
                    <button type="button" class="btn btn-primary" data-action="ok">
                        ${options.okText || 'OK'}
                    </button>
                `
            };
            
            modal.open(config);
            
            document.querySelector('#alert-modal [data-action="ok"]').addEventListener('click', () => {
                modal.close();
                resolve();
            });
        });
    }
}

// Additional modal styles (add to components.css if not present)
const modalStyles = `
    .modal-backdrop {
        position: fixed;
        inset: 0;
        background: var(--bg-modal-backdrop);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: var(--space-4);
        z-index: var(--z-modal-backdrop);
    }
    
    .modal {
        background: var(--bg-primary);
        border-radius: var(--radius-xl);
        box-shadow: var(--shadow-2xl);
        max-width: 500px;
        width: 100%;
        max-height: 90vh;
        overflow: hidden;
        display: flex;
        flex-direction: column;
    }
    
    .modal-sm { max-width: 400px; }
    .modal-lg { max-width: 700px; }
    .modal-xl { max-width: 900px; }
    .modal-full { max-width: 95vw; }
    
    .modal-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: var(--space-4) var(--space-5);
        border-bottom: 1px solid var(--border-light);
    }
    
    .modal-title {
        font-size: var(--text-lg);
        font-weight: var(--font-semibold);
        color: var(--text-primary);
        margin: 0;
    }
    
    .modal-close-btn {
        width: 32px;
        height: 32px;
        display: flex;
        align-items: center;
        justify-content: center;
        background: transparent;
        border: none;
        border-radius: var(--radius-md);
        color: var(--text-tertiary);
        cursor: pointer;
        transition: all var(--transition-fast);
    }
    
    .modal-close-btn:hover {
        background: var(--color-gray-100);
        color: var(--text-primary);
    }
    
    .modal-body {
        padding: var(--space-5);
        overflow-y: auto;
        flex: 1;
    }
    
    .modal-footer {
        display: flex;
        justify-content: flex-end;
        gap: var(--space-3);
        padding: var(--space-4) var(--space-5);
        border-top: 1px solid var(--border-light);
        background: var(--color-gray-50);
    }
`;

// Inject modal styles if not already present
if (!document.getElementById('modal-styles')) {
    const styleSheet = document.createElement('style');
    styleSheet.id = 'modal-styles';
    styleSheet.textContent = modalStyles;
    document.head.appendChild(styleSheet);
}

// Export for module usage
if (typeof module !== 'undefined' && module.exports) {
    module.exports = Modal;
}

// Make available globally
window.Modal = Modal;
