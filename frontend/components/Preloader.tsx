import React, { useEffect, useRef } from 'react';
import { gsap } from 'gsap';

interface PreloaderProps {
  onFinished: () => void;
}

const Preloader: React.FC<PreloaderProps> = ({ onFinished }) => {
  const preloaderRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLHeadingElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const progressBarContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const tl = gsap.timeline();

    // Animate in the text and progress bar container
    tl.fromTo(
      [textRef.current, progressBarContainerRef.current],
      { opacity: 0, y: 10 },
      { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out', stagger: 0.1 }
    );
    
    // Animate the progress bar width, starting at the same time as the fade-in
    tl.to(
      progressBarRef.current,
      { width: '100%', duration: 2.0, ease: 'power1.inOut' },
      "<" 
    );
    
    // Animate everything out after a short delay
    tl.to(
      preloaderRef.current,
      { 
        opacity: 0, 
        duration: 0.5, 
        ease: 'power3.in',
        onComplete: onFinished, // Call onFinished when the fade-out is complete
      },
      "+=0.3" // Delay after progress bar is full
    );

  }, [onFinished]);

  return (
    <div ref={preloaderRef} className="fixed inset-0 bg-black flex flex-col justify-center items-center z-50 p-4">
      <h1 ref={textRef} className="text-5xl sm:text-7xl md:text-9xl font-black tracking-tighter bg-clip-text text-transparent bg-gradient-to-br from-purple-400 to-white text-center opacity-0">
        NUMO AI
      </h1>
      <div ref={progressBarContainerRef} className="w-full max-w-xs md:max-w-sm h-1.5 bg-purple-500/20 rounded-full overflow-hidden mt-8 opacity-0">
            <div ref={progressBarRef} className="h-full bg-white rounded-full" style={{
                width: '0%',
                boxShadow: '0 0 8px #fff, 0 0 16px #c084fc, 0 0 24px #c084fc'
            }}></div>
        </div>
    </div>
  );
};

export default Preloader;
