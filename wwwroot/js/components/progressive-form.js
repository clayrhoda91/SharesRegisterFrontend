/**
 * Share Register System - Progressive Form Component
 * Multi-step form wizard with validation and smooth transitions
 */

class ProgressiveForm {
    constructor(element, options = {}) {
        this.element = typeof element === 'string' ? document.querySelector(element) : element;

        if (!this.element) {
            console.error('ProgressiveForm: Element not found');
            return;
        }

        this.options = {
            showStepNumbers: true,
            validateOnNext: true,
            saveProgress: true,
            storageKey: 'form_progress',
            animation: 'slide', // 'slide', 'fade', 'none'
            onStepChange: null,
            onValidate: null,
            onSubmit: null,
            onComplete: null,
            ...options
        };

        this.currentStep = 0;
        this.steps = [];
        this.formData = {};
        this.isAnimating = false;

        this.init();
    }

    init() {
        // Find all steps
        this.steps = Array.from(this.element.querySelectorAll('[data-form-step]'));

        if (this.steps.length === 0) {
            console.error('ProgressiveForm: No steps found');
            return;
        }

        // Create step indicator if it doesn't exist, or capture existing one
        this.stepIndicator = this.element.querySelector('.steps-indicator');
        if (!this.stepIndicator) {
            this.createStepIndicator();
        } else {
            // Make existing step indicators clickable
            this.stepIndicator.querySelectorAll('.step-item').forEach((item, index) => {
                item.addEventListener('click', () => {
                    if (index <= this.currentStep || this.isStepCompleted(index - 1)) {
                        this.goToStep(index);
                    }
                });
            });
        }

        // Setup navigation buttons
        this.setupNavigation();

        // Initialize steps visibility
        this.steps.forEach((step, index) => {
            step.classList.toggle('active', index === 0);
            step.style.display = index === 0 ? 'block' : 'none';
        });

        // Load saved progress
        if (this.options.saveProgress) {
            this.loadProgress();
        }

        // Bind form field changes
        this.element.addEventListener('input', (e) => {
            if (e.target.matches('input, select, textarea')) {
                this.saveFieldValue(e.target);
            }
        });

        // Update indicator
        this.updateStepIndicator();
    }

    createStepIndicator() {
        const indicator = document.createElement('div');
        indicator.className = 'steps-indicator';

        indicator.innerHTML = this.steps.map((step, index) => {
            const label = step.dataset.stepLabel || `Step ${index + 1}`;
            return `
                <div class="step-item ${index === 0 ? 'active' : ''}" data-step-index="${index}">
                    <div class="step-number">
                        ${this.options.showStepNumbers ? index + 1 : ''}
                    </div>
                    <span class="step-label">${label}</span>
                </div>
            `;
        }).join('');

        // Insert at the beginning of the form
        this.element.insertBefore(indicator, this.element.firstChild);
        this.stepIndicator = indicator;

        // Make step indicators clickable
        indicator.querySelectorAll('.step-item').forEach((item, index) => {
            item.addEventListener('click', () => {
                // Only allow going to completed steps or the next available step
                if (index <= this.currentStep || this.isStepCompleted(index - 1)) {
                    this.goToStep(index);
                }
            });
        });
    }

    setupNavigation() {
        // Find or create navigation
        let nav = this.element.querySelector('.form-navigation');

        if (!nav) {
            nav = document.createElement('div');
            nav.className = 'form-navigation';
            nav.innerHTML = `
                <div class="form-navigation-left">
                    <button type="button" class="btn btn-secondary btn-prev" data-action="prev" style="display: none;">
                        Back
                    </button>
                </div>
                <div class="form-navigation-right">
                    <button type="button" class="btn btn-primary btn-next" data-action="next">
                        Continue
                    </button>
                    <button type="submit" class="btn btn-primary btn-submit" data-action="submit" style="display: none;">
                        Submit
                    </button>
                </div>
            `;
            this.element.appendChild(nav);
        }

        this.prevBtn = nav.querySelector('[data-action="prev"]');
        this.nextBtn = nav.querySelector('[data-action="next"]');
        this.submitBtn = nav.querySelector('[data-action="submit"]');

        // Bind click events
        if (this.prevBtn) {
            this.prevBtn.addEventListener('click', () => this.prev());
        }

        if (this.nextBtn) {
            this.nextBtn.addEventListener('click', () => this.next());
        }

        if (this.submitBtn) {
            this.submitBtn.addEventListener('click', (e) => {
                e.preventDefault();
                this.submit();
            });
        }

        this.updateNavigation();
    }

    updateNavigation() {
        const isFirstStep = this.currentStep === 0;
        const isLastStep = this.currentStep === this.steps.length - 1;

        if (this.prevBtn) {
            this.prevBtn.style.display = isFirstStep ? 'none' : 'inline-flex';
        }

        if (this.nextBtn) {
            this.nextBtn.style.display = isLastStep ? 'none' : 'inline-flex';
        }

        if (this.submitBtn) {
            this.submitBtn.style.display = isLastStep ? 'inline-flex' : 'none';
        }
    }

    updateStepIndicator() {
        if (!this.stepIndicator) return;

        this.stepIndicator.querySelectorAll('.step-item').forEach((item, index) => {
            item.classList.remove('active', 'completed');

            if (index < this.currentStep) {
                item.classList.add('completed');
            } else if (index === this.currentStep) {
                item.classList.add('active');
            }
        });
    }

    async next() {
        if (this.isAnimating) return;
        if (this.currentStep >= this.steps.length - 1) return;

        // Validate current step
        if (this.options.validateOnNext) {
            const isValid = await this.validateStep(this.currentStep);
            if (!isValid) {
                this.shakeCurrentStep();
                return;
            }
        }

        this.goToStep(this.currentStep + 1);
    }

    prev() {
        if (this.isAnimating) return;
        if (this.currentStep <= 0) return;

        this.goToStep(this.currentStep - 1, 'backward');
    }

    goToStep(stepIndex, direction = 'forward') {
        if (this.isAnimating) return;
        if (stepIndex < 0 || stepIndex >= this.steps.length) return;
        if (stepIndex === this.currentStep) return;

        this.isAnimating = true;

        const currentStepEl = this.steps[this.currentStep];
        const nextStepEl = this.steps[stepIndex];

        // Save current step data
        this.saveStepData(this.currentStep);

        // Animate transition
        if (this.options.animation === 'slide') {
            this.slideTransition(currentStepEl, nextStepEl, direction);
        } else if (this.options.animation === 'fade') {
            this.fadeTransition(currentStepEl, nextStepEl);
        } else {
            currentStepEl.classList.remove('active');
            currentStepEl.style.display = 'none';
            nextStepEl.classList.add('active');
            nextStepEl.style.display = 'block';
            this.isAnimating = false;
        }

        // Update current step
        const prevStep = this.currentStep;
        this.currentStep = stepIndex;

        // Update UI
        this.updateStepIndicator();
        this.updateNavigation();

        // If this is the review step, populate summary
        if (nextStepEl.dataset.stepType === 'review') {
            this.populateReviewStep(nextStepEl);
        }

        // Callback
        if (typeof this.options.onStepChange === 'function') {
            this.options.onStepChange(this.currentStep, prevStep, this);
        }

        // Dispatch event
        this.element.dispatchEvent(new CustomEvent('form:stepchange', {
            detail: { currentStep: this.currentStep, previousStep: prevStep }
        }));
    }

    slideTransition(currentEl, nextEl, direction) {
        // Set animation classes based on direction
        const exitClass = direction === 'forward' ? 'slide-out-left' : 'slide-out-right';
        const enterClass = direction === 'forward' ? 'slideInFromRight' : 'slideInFromLeft';

        currentEl.classList.add(exitClass);

        setTimeout(() => {
            currentEl.classList.remove('active', exitClass);
            currentEl.style.display = 'none';

            nextEl.style.display = 'block';
            nextEl.classList.add('active');
            nextEl.style.animation = `${enterClass} 350ms ease forwards`;

            // Focus first input in new step
            const firstInput = nextEl.querySelector('input:not([type="hidden"]), select, textarea');
            if (firstInput) {
                setTimeout(() => firstInput.focus(), 100);
            }

            setTimeout(() => {
                nextEl.style.animation = '';
                this.isAnimating = false;
            }, 350);
        }, 300);
    }

    fadeTransition(currentEl, nextEl) {
        currentEl.classList.add('fade-out');

        setTimeout(() => {
            currentEl.classList.remove('active', 'fade-out');
            currentEl.style.display = 'none';

            nextEl.style.display = 'block';
            nextEl.classList.add('active', 'fade-in');

            setTimeout(() => {
                nextEl.classList.remove('fade-in');
                this.isAnimating = false;
            }, 300);
        }, 300);
    }

    shakeCurrentStep() {
        const currentStep = this.steps[this.currentStep];
        currentStep.classList.add('shake');
        setTimeout(() => {
            currentStep.classList.remove('shake');
        }, 500);

        // Focus first invalid field
        const invalidField = currentStep.querySelector('.form-input.error, .has-error .form-input');
        if (invalidField) {
            invalidField.focus();
        }
    }

    async validateStep(stepIndex) {
        const step = this.steps[stepIndex];
        const fields = step.querySelectorAll('[required], [data-validate]');
        let isValid = true;

        // Clear previous errors
        step.querySelectorAll('.form-group').forEach(group => {
            group.classList.remove('has-error', 'has-success');
        });
        step.querySelectorAll('.validation-message').forEach(msg => msg.remove());

        for (const field of fields) {
            const fieldValid = await this.validateField(field);
            if (!fieldValid) {
                isValid = false;
            }
        }

        // Custom validation callback
        if (typeof this.options.onValidate === 'function') {
            const customValid = await this.options.onValidate(stepIndex, step, this);
            if (customValid === false) {
                isValid = false;
            }
        }

        return isValid;
    }

    async validateField(field) {
        const value = field.value.trim();
        const group = field.closest('.form-group');
        let isValid = true;
        let errorMessage = '';

        // Required validation
        if (field.hasAttribute('required') && !value) {
            isValid = false;
            errorMessage = 'This field is required';
        }

        // Email validation
        if (isValid && field.type === 'email' && value) {
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(value)) {
                isValid = false;
                errorMessage = 'Please enter a valid email address';
            }
        }

        // Phone validation
        if (isValid && field.dataset.validate === 'phone' && value) {
            const phoneRegex = /^[\d\s\-+()]{10,}$/;
            if (!phoneRegex.test(value)) {
                isValid = false;
                errorMessage = 'Please enter a valid phone number';
            }
        }

        // Min length
        if (isValid && field.minLength && value.length < field.minLength) {
            isValid = false;
            errorMessage = `Minimum ${field.minLength} characters required`;
        }

        // Pattern validation
        if (isValid && field.pattern && value) {
            const pattern = new RegExp(field.pattern);
            if (!pattern.test(value)) {
                isValid = false;
                errorMessage = field.dataset.patternError || 'Invalid format';
            }
        }

        // Update UI
        if (group) {
            group.classList.toggle('has-error', !isValid);
            group.classList.toggle('has-success', isValid && value);

            field.classList.toggle('error', !isValid);

            // Remove existing message
            const existingMsg = group.querySelector('.validation-message');
            if (existingMsg) existingMsg.remove();

            // Add error message
            if (!isValid && errorMessage) {
                const msgEl = document.createElement('div');
                msgEl.className = 'validation-message error';
                msgEl.textContent = errorMessage;
                field.parentNode.appendChild(msgEl);
            }
        }

        return isValid;
    }

    isStepCompleted(stepIndex) {
        if (stepIndex < 0) return true;

        const step = this.steps[stepIndex];
        const requiredFields = step.querySelectorAll('[required]');

        for (const field of requiredFields) {
            if (!field.value.trim()) {
                return false;
            }
        }

        return true;
    }

    saveFieldValue(field) {
        const name = field.name || field.id;
        if (!name) return;

        this.formData[name] = field.type === 'checkbox' ? field.checked : field.value;

        // Save to storage
        if (this.options.saveProgress) {
            this.saveProgress();
        }
    }

    saveStepData(stepIndex) {
        const step = this.steps[stepIndex];
        const fields = step.querySelectorAll('input, select, textarea');

        fields.forEach(field => {
            const name = field.name || field.id;
            if (name) {
                this.formData[name] = field.type === 'checkbox' ? field.checked : field.value;
            }
        });

        if (this.options.saveProgress) {
            this.saveProgress();
        }
    }

    saveProgress() {
        const data = {
            currentStep: this.currentStep,
            formData: this.formData,
            timestamp: Date.now()
        };

        try {
            localStorage.setItem(this.options.storageKey, JSON.stringify(data));
        } catch (e) {
            console.warn('Could not save form progress:', e);
        }
    }

    loadProgress() {
        try {
            const saved = localStorage.getItem(this.options.storageKey);
            if (saved) {
                const data = JSON.parse(saved);

                // Check if data is not too old (24 hours)
                if (Date.now() - data.timestamp < 24 * 60 * 60 * 1000) {
                    this.formData = data.formData || {};

                    // Populate fields
                    Object.entries(this.formData).forEach(([name, value]) => {
                        const field = this.element.querySelector(`[name="${name}"], #${name}`);
                        if (field) {
                            if (field.type === 'checkbox') {
                                field.checked = value;
                            } else {
                                field.value = value;
                            }
                        }
                    });

                    // Go to saved step
                    if (data.currentStep > 0) {
                        this.currentStep = data.currentStep;
                        this.steps.forEach((step, index) => {
                            step.classList.toggle('active', index === this.currentStep);
                            step.style.display = index === this.currentStep ? 'block' : 'none';
                        });
                        this.updateStepIndicator();
                        this.updateNavigation();
                    }
                }
            }
        } catch (e) {
            console.warn('Could not load form progress:', e);
        }
    }

    clearProgress() {
        localStorage.removeItem(this.options.storageKey);
        this.formData = {};
    }

    populateReviewStep(reviewStep) {
        // Get all review items
        const reviewItems = reviewStep.querySelectorAll('[data-review-field]');

        reviewItems.forEach(item => {
            const fieldName = item.dataset.reviewField;
            const value = this.formData[fieldName];
            const valueEl = item.querySelector('.review-value') || item;

            if (value) {
                valueEl.textContent = value;
                valueEl.classList.remove('empty');
            } else {
                valueEl.textContent = 'Not provided';
                valueEl.classList.add('empty');
            }
        });

        // Handle edit buttons
        reviewStep.querySelectorAll('[data-edit-step]').forEach(btn => {
            btn.addEventListener('click', () => {
                const stepIndex = parseInt(btn.dataset.editStep);
                this.goToStep(stepIndex, 'backward');
            });
        });
    }

    async submit() {
        // Validate all steps
        for (let i = 0; i < this.steps.length; i++) {
            const isValid = await this.validateStep(i);
            if (!isValid) {
                this.goToStep(i);
                return;
            }
        }

        // Collect all form data
        const formData = new FormData(this.element);
        const data = Object.fromEntries(formData);

        // Merge with saved data
        Object.assign(data, this.formData);

        // Callback
        if (typeof this.options.onSubmit === 'function') {
            await this.options.onSubmit(data, this);
        }

        // Dispatch event
        this.element.dispatchEvent(new CustomEvent('form:submit', {
            detail: { data }
        }));

        // Clear saved progress
        this.clearProgress();

        // Complete callback
        if (typeof this.options.onComplete === 'function') {
            this.options.onComplete(data, this);
        }
    }

    getData() {
        return { ...this.formData };
    }

    setData(data) {
        this.formData = { ...data };

        // Populate fields
        Object.entries(data).forEach(([name, value]) => {
            const field = this.element.querySelector(`[name="${name}"], #${name}`);
            if (field) {
                if (field.type === 'checkbox') {
                    field.checked = value;
                } else {
                    field.value = value;
                }
            }
        });
    }

    reset() {
        this.formData = {};
        this.currentStep = 0;
        this.element.reset();
        this.clearProgress();

        this.steps.forEach((step, index) => {
            step.classList.toggle('active', index === 0);
            step.style.display = index === 0 ? 'block' : 'none';
        });

        this.updateStepIndicator();
        this.updateNavigation();
    }

    destroy() {
        this.clearProgress();
    }
}

// Auto-initialize forms with data attribute
document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-progressive-form]').forEach(form => {
        new ProgressiveForm(form, {
            ...JSON.parse(form.dataset.formOptions || '{}')
        });
    });
});

// Export
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ProgressiveForm;
}

window.ProgressiveForm = ProgressiveForm;
