/**
 * handonweb-booking-widget
 * Simple appointment booking widget with a step-by-step wizard.
 * Steps: Pick service → Pick date → Pick time → Enter details → Confirm
 * Zero dependencies.
 *
 * @example
 * const booking = new BookingWidget({
 *   container: document.getElementById('booking'),
 *   services: [
 *     { name: 'Consultation', duration: 30, price: 0 },
 *     { name: 'Full Setup', duration: 60, price: 250 }
 *   ],
 *   availableSlots: {
 *     '2026-03-10': ['09:00', '10:00', '11:00', '14:00'],
 *     '2026-03-11': ['10:00', '13:00', '15:00']
 *   },
 *   webhookUrl: 'https://hooks.example.com/booking'
 * });
 */

class BookingWidget {
  /**
   * Create a booking widget.
   * @param {Object} options
   * @param {HTMLElement} options.container - DOM element to render into
   * @param {Array<Object>} options.services - List of services: { name, duration, price }
   * @param {Object} options.availableSlots - Slots by date: { "YYYY-MM-DD": ["HH:MM", ...] }
   * @param {string} [options.webhookUrl] - URL to POST booking data to
   * @param {Function} [options.onBook] - Callback receiving booking data
   * @param {Object} [options.theme] - Colour overrides: { primary, background, text }
   */
  constructor(options = {}) {
    if (!options.container) throw new Error('BookingWidget: container element is required');
    if (!options.services || !options.services.length) throw new Error('BookingWidget: at least one service is required');
    if (!options.availableSlots) throw new Error('BookingWidget: availableSlots is required');

    this.container = options.container;
    this.services = options.services;
    this.availableSlots = options.availableSlots;
    this.webhookUrl = options.webhookUrl || null;
    this.onBook = options.onBook || null;
    this.theme = options.theme || {};

    // State
    this._step = 1;
    this._selectedService = null;
    this._selectedDate = null;
    this._selectedTime = null;
    this._details = { name: '', email: '', phone: '' };
    this._submitting = false;

    // Calendar state
    this._calendarMonth = new Date().getMonth();
    this._calendarYear = new Date().getFullYear();

    this._render();
  }

  /**
   * Render the current step.
   * @private
   */
  _render() {
    this.container.innerHTML = '';
    this.container.classList.add('bw-container');

    if (this.theme.primary) this.container.style.setProperty('--bw-primary', this.theme.primary);

    const wrapper = document.createElement('div');
    wrapper.classList.add('bw-wrapper');

    // Progress bar
    const progress = document.createElement('div');
    progress.classList.add('bw-progress');
    const steps = ['Service', 'Date', 'Time', 'Details', 'Confirm'];
    steps.forEach((label, i) => {
      const dot = document.createElement('span');
      dot.classList.add('bw-step-dot');
      if (i + 1 <= this._step) dot.classList.add('bw-active');
      dot.textContent = label;
      progress.appendChild(dot);
    });
    wrapper.appendChild(progress);

    const content = document.createElement('div');
    content.classList.add('bw-content');

    switch (this._step) {
      case 1: this._renderServices(content); break;
      case 2: this._renderCalendar(content); break;
      case 3: this._renderTimeSlots(content); break;
      case 4: this._renderDetailsForm(content); break;
      case 5: this._renderConfirmation(content); break;
    }

    wrapper.appendChild(content);
    this.container.appendChild(wrapper);
  }

  /**
   * Step 1: Service selection.
   * @private
   */
  _renderServices(parent) {
    const heading = document.createElement('h3');
    heading.classList.add('bw-heading');
    heading.textContent = 'Pick a service';
    parent.appendChild(heading);

    this.services.forEach(service => {
      const card = document.createElement('button');
      card.type = 'button';
      card.classList.add('bw-service-card');
      card.innerHTML = `
        <span class="bw-service-name">${service.name}</span>
        <span class="bw-service-info">${service.duration} min${service.price > 0 ? ' · £' + service.price : ' · Free'}</span>
      `;
      card.addEventListener('click', () => {
        this._selectedService = service;
        this._step = 2;
        this._render();
      });
      parent.appendChild(card);
    });
  }

  /**
   * Step 2: Calendar date picker.
   * @private
   */
  _renderCalendar(parent) {
    const heading = document.createElement('h3');
    heading.classList.add('bw-heading');
    heading.textContent = 'Pick a date';
    parent.appendChild(heading);

    const nav = document.createElement('div');
    nav.classList.add('bw-cal-nav');

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.textContent = '←';
    prevBtn.classList.add('bw-cal-arrow');
    prevBtn.addEventListener('click', () => {
      this._calendarMonth--;
      if (this._calendarMonth < 0) { this._calendarMonth = 11; this._calendarYear--; }
      this._render();
    });

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.textContent = '→';
    nextBtn.classList.add('bw-cal-arrow');
    nextBtn.addEventListener('click', () => {
      this._calendarMonth++;
      if (this._calendarMonth > 11) { this._calendarMonth = 0; this._calendarYear++; }
      this._render();
    });

    const monthLabel = document.createElement('span');
    monthLabel.classList.add('bw-cal-month');
    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    monthLabel.textContent = `${monthNames[this._calendarMonth]} ${this._calendarYear}`;

    nav.appendChild(prevBtn);
    nav.appendChild(monthLabel);
    nav.appendChild(nextBtn);
    parent.appendChild(nav);

    // Day headers
    const grid = document.createElement('div');
    grid.classList.add('bw-cal-grid');
    ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].forEach(d => {
      const hdr = document.createElement('div');
      hdr.classList.add('bw-cal-header');
      hdr.textContent = d;
      grid.appendChild(hdr);
    });

    // Calendar days
    const firstDay = new Date(this._calendarYear, this._calendarMonth, 1);
    let startDay = firstDay.getDay(); // 0=Sun
    startDay = startDay === 0 ? 6 : startDay - 1; // Convert to Mon=0

    const daysInMonth = new Date(this._calendarYear, this._calendarMonth + 1, 0).getDate();
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Empty cells before first day
    for (let i = 0; i < startDay; i++) {
      const empty = document.createElement('div');
      empty.classList.add('bw-cal-empty');
      grid.appendChild(empty);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${this._calendarYear}-${String(this._calendarMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const dateObj = new Date(this._calendarYear, this._calendarMonth, day);
      const hasSlots = this.availableSlots[dateStr] && this.availableSlots[dateStr].length > 0;
      const isPast = dateObj < today;

      const cell = document.createElement('button');
      cell.type = 'button';
      cell.classList.add('bw-cal-day');
      cell.textContent = day;

      if (isPast || !hasSlots) {
        cell.disabled = true;
        cell.classList.add('bw-cal-disabled');
      } else {
        cell.classList.add('bw-cal-available');
        cell.addEventListener('click', () => {
          this._selectedDate = dateStr;
          this._step = 3;
          this._render();
        });
      }

      grid.appendChild(cell);
    }

    parent.appendChild(grid);
    this._addBackButton(parent);
  }

  /**
   * Step 3: Time slot selection.
   * @private
   */
  _renderTimeSlots(parent) {
    const heading = document.createElement('h3');
    heading.classList.add('bw-heading');
    heading.textContent = `Pick a time on ${this._selectedDate}`;
    parent.appendChild(heading);

    const slots = this.availableSlots[this._selectedDate] || [];
    const grid = document.createElement('div');
    grid.classList.add('bw-time-grid');

    slots.forEach(time => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.classList.add('bw-time-slot');
      btn.textContent = time;
      btn.addEventListener('click', () => {
        this._selectedTime = time;
        this._step = 4;
        this._render();
      });
      grid.appendChild(btn);
    });

    parent.appendChild(grid);
    this._addBackButton(parent);
  }

  /**
   * Step 4: Contact details form.
   * @private
   */
  _renderDetailsForm(parent) {
    const heading = document.createElement('h3');
    heading.classList.add('bw-heading');
    heading.textContent = 'Your details';
    parent.appendChild(heading);

    const fields = [
      { name: 'name', type: 'text', label: 'Name', placeholder: 'Your full name', required: true },
      { name: 'email', type: 'email', label: 'Email', placeholder: 'you@example.com', required: true },
      { name: 'phone', type: 'tel', label: 'Phone', placeholder: '+44 7700 900000', required: false }
    ];

    const form = document.createElement('div');
    form.classList.add('bw-details-form');

    fields.forEach(field => {
      const group = document.createElement('div');
      group.classList.add('bw-field');

      const label = document.createElement('label');
      label.textContent = field.label + (field.required ? ' *' : '');
      group.appendChild(label);

      const input = document.createElement('input');
      input.type = field.type;
      input.placeholder = field.placeholder;
      input.value = this._details[field.name] || '';
      input.classList.add('bw-input');
      input.addEventListener('input', (e) => { this._details[field.name] = e.target.value; });
      group.appendChild(input);

      form.appendChild(group);
    });

    parent.appendChild(form);

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.classList.add('bw-btn', 'bw-btn-primary');
    nextBtn.textContent = 'Review Booking';
    nextBtn.addEventListener('click', () => {
      if (!this._details.name || !this._details.email) {
        alert('Please fill in your name and email.');
        return;
      }
      this._step = 5;
      this._render();
    });
    parent.appendChild(nextBtn);
    this._addBackButton(parent);
  }

  /**
   * Step 5: Confirmation and submit.
   * @private
   */
  _renderConfirmation(parent) {
    const heading = document.createElement('h3');
    heading.classList.add('bw-heading');
    heading.textContent = 'Confirm your booking';
    parent.appendChild(heading);

    const summary = document.createElement('div');
    summary.classList.add('bw-summary');
    summary.innerHTML = `
      <p><strong>Service:</strong> ${this._selectedService.name} (${this._selectedService.duration} min)</p>
      <p><strong>Date:</strong> ${this._selectedDate}</p>
      <p><strong>Time:</strong> ${this._selectedTime}</p>
      <p><strong>Name:</strong> ${this._details.name}</p>
      <p><strong>Email:</strong> ${this._details.email}</p>
      ${this._details.phone ? '<p><strong>Phone:</strong> ' + this._details.phone + '</p>' : ''}
      ${this._selectedService.price > 0 ? '<p><strong>Price:</strong> £' + this._selectedService.price + '</p>' : ''}
    `;
    parent.appendChild(summary);

    const status = document.createElement('div');
    status.classList.add('bw-status');
    parent.appendChild(status);

    const confirmBtn = document.createElement('button');
    confirmBtn.type = 'button';
    confirmBtn.classList.add('bw-btn', 'bw-btn-primary');
    confirmBtn.textContent = 'Confirm Booking';
    confirmBtn.addEventListener('click', () => this._submit(confirmBtn, status));
    parent.appendChild(confirmBtn);
    this._addBackButton(parent);
  }

  /**
   * Submit the booking.
   * @private
   */
  async _submit(btn, statusEl) {
    if (this._submitting) return;
    this._submitting = true;
    btn.disabled = true;
    btn.textContent = 'Booking...';

    const data = {
      service: this._selectedService.name,
      duration: this._selectedService.duration,
      price: this._selectedService.price,
      date: this._selectedDate,
      time: this._selectedTime,
      name: this._details.name,
      email: this._details.email,
      phone: this._details.phone || '',
      bookedAt: new Date().toISOString()
    };

    try {
      if (typeof this.onBook === 'function') {
        await this.onBook(data);
      }
      if (this.webhookUrl) {
        const res = await fetch(this.webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data)
        });
        if (!res.ok) throw new Error('Server error: ' + res.status);
      }

      statusEl.textContent = 'Booking confirmed! Check your email for details.';
      statusEl.classList.add('bw-status-success');
      btn.style.display = 'none';
    } catch (err) {
      statusEl.textContent = 'Something went wrong. Please try again.';
      statusEl.classList.add('bw-status-error');
      btn.disabled = false;
      btn.textContent = 'Confirm Booking';
    } finally {
      this._submitting = false;
    }
  }

  /**
   * Add a back button.
   * @private
   */
  _addBackButton(parent) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.classList.add('bw-btn', 'bw-btn-back');
    btn.textContent = '← Back';
    btn.addEventListener('click', () => {
      this._step--;
      this._render();
    });
    parent.appendChild(btn);
  }

  /**
   * Reset the widget to step 1.
   */
  reset() {
    this._step = 1;
    this._selectedService = null;
    this._selectedDate = null;
    this._selectedTime = null;
    this._details = { name: '', email: '', phone: '' };
    this._render();
  }

  /**
   * Remove the widget from the DOM.
   */
  destroy() {
    this.container.innerHTML = '';
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = BookingWidget;
}
