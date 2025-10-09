import { RefObject, useLayoutEffect, useRef } from 'react';

type UseInViewFunction = (callback: () => void) => RefObject<HTMLDivElement | null>;

export const useInView: UseInViewFunction = (callback) => {
  const target = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      const entry = entries[0];
      if (entry.isIntersecting) {
        callback();
      }
    });

    if (target.current) {
      observer.observe(target.current);
    }

    return () => {
      const { current } = target;
      if (current) {
        observer.unobserve(current);
      }
    };
  }, [callback]);

  return target;
};
