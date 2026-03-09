const assert = require('assert');

// Minimal DOM mock
function createElement(tag) {
  const el = {
    tag, children: [], attrs: {}, style: { setProperty() {}, display: '' },
    innerHTML: '', textContent: '', type: '', value: '', disabled: false, rows: 0, placeholder: '',
    classList: { _c: [], add(c) { this._c.push(c); }, remove(c) { this._c = this._c.filter(x => x !== c); }, contains(c) { return this._c.includes(c); } },
    appendChild(child) { this.children.push(child); },
    setAttribute(k, v) { this.attrs[k] = v; },
    addEventListener() {}
  };
  return el;
}
global.document = { createElement };

const BookingWidget = require('../index');

const services = [
  { name: 'Consultation', duration: 30, price: 0 },
  { name: 'Full Setup', duration: 60, price: 250 }
];

const availableSlots = {
  '2026-03-10': ['09:00', '10:00', '11:00'],
  '2026-03-11': ['14:00', '15:00']
};

// Test 1: Throws without container
try {
  new BookingWidget({});
  assert.fail('Should throw');
} catch (e) {
  assert.ok(e.message.includes('container'));
}
console.log('✓ Test 1: Throws without container');

// Test 2: Throws without services
try {
  new BookingWidget({ container: createElement('div'), services: [], availableSlots });
  assert.fail('Should throw');
} catch (e) {
  assert.ok(e.message.includes('service'));
}
console.log('✓ Test 2: Throws without services');

// Test 3: Throws without availableSlots
try {
  new BookingWidget({ container: createElement('div'), services });
  assert.fail('Should throw');
} catch (e) {
  assert.ok(e.message.includes('availableSlots'));
}
console.log('✓ Test 3: Throws without availableSlots');

// Test 4: Renders successfully
const c1 = createElement('div');
const bw = new BookingWidget({ container: c1, services, availableSlots });
assert.ok(c1.children.length > 0, 'Content rendered');
console.log('✓ Test 4: Widget renders');

// Test 5: Starts at step 1
assert.strictEqual(bw._step, 1);
console.log('✓ Test 5: Starts at step 1');

// Test 6: Reset goes back to step 1
bw._step = 3;
bw._selectedService = services[0];
bw._selectedDate = '2026-03-10';
bw.reset();
assert.strictEqual(bw._step, 1);
assert.strictEqual(bw._selectedService, null);
assert.strictEqual(bw._selectedDate, null);
console.log('✓ Test 6: Reset works');

// Test 7: Destroy clears container
bw.destroy();
assert.strictEqual(c1.innerHTML, '');
console.log('✓ Test 7: Destroy clears container');

// Test 8: Custom theme stored
const c2 = createElement('div');
const bw2 = new BookingWidget({
  container: c2,
  services,
  availableSlots,
  theme: { primary: '#ff6600' }
});
assert.strictEqual(bw2.theme.primary, '#ff6600');
console.log('✓ Test 8: Custom theme stored');

// Test 9: Webhook URL stored
const c3 = createElement('div');
const bw3 = new BookingWidget({
  container: c3,
  services,
  availableSlots,
  webhookUrl: 'https://test.com/hook'
});
assert.strictEqual(bw3.webhookUrl, 'https://test.com/hook');
console.log('✓ Test 9: Webhook URL stored');

console.log('\nAll 9 tests passed ✅');
