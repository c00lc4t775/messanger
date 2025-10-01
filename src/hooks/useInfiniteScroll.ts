import { useEffect, useRef } from 'react';

export function useInfiniteScroll(callback: () => void, options?: IntersectionObserverInit) {
  const loaderRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!loaderRef.current) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          callback();
        }
      },
      { rootMargin: '0px', threshold: 0.1, ...options },
    );

    observer.observe(loaderRef.current);

    return () => observer.disconnect();
  }, [callback, options]);

  return loaderRef;
}
