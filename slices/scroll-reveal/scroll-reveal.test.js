import test from 'node:test';
import assert from 'node:assert/strict';
import { initScrollReveal } from './scroll-reveal.js';

const createElement = () => {
  const classes = new Set();
  return {
    classes,
    classList: {
      add(value) {
        classes.add(value);
      },
    },
  };
};

const createDocument = (elements = [createElement(), createElement()]) => {
  const rootClasses = new Set();
  return {
    elements,
    rootClasses,
    documentElement: {
      classList: {
        add(value) {
          rootClasses.add(value);
        },
      },
    },
    querySelectorAll(selector) {
      assert.equal(selector, '[data-reveal]');
      return elements;
    },
  };
};

test('initScrollReveal reveals everything once when IntersectionObserver is unavailable', () => {
  const document = createDocument();
  assert.deepEqual(initScrollReveal({ document, window: {} }), { enabled: false, reason: 'no-observer' });
  assert.ok(document.elements.every((element) => element.classes.has('is-revealed')));
  assert.equal(document.rootClasses.has('reveal-ready'), false);
});

test('initScrollReveal respects prefers-reduced-motion and stays static', () => {
  const document = createDocument();
  const window = {
    matchMedia(query) {
      assert.equal(query, '(prefers-reduced-motion: reduce)');
      return { matches: true };
    },
    IntersectionObserver: class {
      observe() {
        throw new Error('must not observe when reduced motion is requested');
      }
    },
  };
  assert.deepEqual(initScrollReveal({ document, window }), { enabled: false, reason: 'reduced-motion' });
  assert.ok(document.elements.every((element) => element.classes.has('is-revealed')));
});

test('initScrollReveal reveals each element once on intersection and unobserves it', () => {
  const document = createDocument();
  const observed = [];
  const unobserved = [];
  let callback;
  const window = {
    matchMedia() {
      return { matches: false };
    },
    IntersectionObserver: class {
      constructor(handler, options) {
        callback = handler;
        this.options = options;
      }

      observe(element) {
        observed.push(element);
      }

      unobserve(element) {
        unobserved.push(element);
      }
    },
  };

  assert.deepEqual(initScrollReveal({ document, window }), { enabled: true, count: 2 });
  assert.equal(document.rootClasses.has('reveal-ready'), true);
  assert.deepEqual(observed, document.elements);

  const [first, second] = document.elements;
  callback([{ target: first, isIntersecting: false }]);
  assert.equal(first.classes.has('is-revealed'), false);

  callback([{ target: first, isIntersecting: true }, { target: second, isIntersecting: true }]);
  assert.equal(first.classes.has('is-revealed'), true);
  assert.equal(second.classes.has('is-revealed'), true);
  assert.deepEqual(unobserved, [first, second]);
});

test('initScrollReveal fails closed without breaking the page on invalid input', () => {
  assert.deepEqual(initScrollReveal(), { enabled: false, reason: 'invalid-document' });
  const document = createDocument([]);
  assert.deepEqual(initScrollReveal({ document, window: {} }), { enabled: false, reason: 'no-targets' });
});
