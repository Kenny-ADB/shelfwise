export function initScrollReveal({ document, window } = {}) {
  if (!document || typeof document.querySelectorAll !== 'function') {
    return { enabled: false, reason: 'invalid-document' };
  }

  const elements = Array.from(document.querySelectorAll('[data-reveal]'));
  if (elements.length === 0) return { enabled: false, reason: 'no-targets' };

  const reduceMotion = typeof window?.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const Observer = window?.IntersectionObserver;

  if (reduceMotion || typeof Observer !== 'function') {
    for (const element of elements) element.classList?.add('is-revealed');
    return { enabled: false, reason: reduceMotion ? 'reduced-motion' : 'no-observer' };
  }

  document.documentElement?.classList?.add('reveal-ready');

  const observer = new Observer((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList?.add('is-revealed');
      observer.unobserve(entry.target);
    }
  }, {
    rootMargin: '0px 0px -30px 0px',
    threshold: 0.08,
  });

  for (const element of elements) observer.observe(element);
  return { enabled: true, count: elements.length };
}
