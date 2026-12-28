import { useEffect } from 'react';

// Menambahkan class `.is-revealed` saat elemen `[data-reveal]` masuk viewport.
// Menghormati prefers-reduced-motion: semua elemen langsung tampil tanpa transisi.
export function useRevealOnScroll(dependencyKey?: string) {
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const canObserve = !reduced && 'IntersectionObserver' in window;

    const revealNow = (node: HTMLElement) => {
      node.classList.add('is-revealed');
    };

    const observer = canObserve
      ? new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              if (entry.isIntersecting) {
                revealNow(entry.target as HTMLElement);
                observer?.unobserve(entry.target);
              }
            });
          },
          { threshold: 0.08, rootMargin: '0px 0px -4% 0px' }
        )
      : null;

    const registerNode = (node: HTMLElement) => {
      if (node.classList.contains('is-revealed')) return;
      if (!observer) {
        revealNow(node);
        return;
      }
      observer.observe(node);
    };

    const scanAll = () => {
      document.querySelectorAll<HTMLElement>('[data-reveal]').forEach(registerNode);
    };

    scanAll();

    // Pantau elemen dinamis (mis. hasil fetch API) agar tidak tertahan di opacity: 0.
    const mutationObserver =
      'MutationObserver' in window
        ? new MutationObserver(() => scanAll())
        : null;
    mutationObserver?.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer?.disconnect();
      mutationObserver?.disconnect();
    };
  }, [dependencyKey]);
}
