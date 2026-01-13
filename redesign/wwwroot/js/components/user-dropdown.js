/**
 * User Dropdown Component
 * Handles the sidebar user dropdown menu toggle and close behavior
 */

(function () {
    'use strict';

    function initUserDropdown() {
        const sidebarUser = document.getElementById('sidebarUser');
        const userDropdown = document.getElementById('userDropdown');

        if (!sidebarUser || !userDropdown) return;

        // Toggle dropdown on click
        sidebarUser.addEventListener('click', function (e) {
            e.stopPropagation();
            this.classList.toggle('open');
            userDropdown.classList.toggle('open');
        });

        // Close dropdown when clicking outside
        document.addEventListener('click', function (e) {
            if (!sidebarUser.contains(e.target)) {
                sidebarUser.classList.remove('open');
                userDropdown.classList.remove('open');
            }
        });

        // Close dropdown on Escape key
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape') {
                sidebarUser.classList.remove('open');
                userDropdown.classList.remove('open');
            }
        });
    }

    // Initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initUserDropdown);
    } else {
        initUserDropdown();
    }
})();
