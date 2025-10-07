import React, { useRef, useEffect, useState } from 'react';
import { gsap } from 'gsap';
import Header from './Header';

// --- CONFIGURATION ---
const verticalOffsets = {
  mobile: -20,  // For screens smaller than 768px
  tablet: -60,  // For screens 768px and wider
  desktop: -90, // For screens 1024px and wider
};

// --- FIX #1: Define a specific type for our breakpoints ---
// This tells TypeScript that a Breakpoint can only be 'mobile', 'tablet', or 'desktop'.
type Breakpoint = keyof typeof verticalOffsets;

// --- Custom Hook to get the current breakpoint ---
const useBreakpoint = (): Breakpoint => { // <-- FIX #2: Specify the hook's return type
  const getBreakpoint = (width: number): Breakpoint => { // <-- FIX #3: Specify this function's return type
    if (width >= 1024) return 'desktop';
    if (width >= 768) return 'tablet';
    return 'mobile';
  };

  // --- FIX #4: Tell useState what kind of state it's holding ---
  const [breakpoint, setBreakpoint] = useState<Breakpoint>(() => getBreakpoint(window.innerWidth));

  useEffect(() => {
    const handleResize = () => {
      setBreakpoint(getBreakpoint(window.innerWidth));
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return breakpoint;
};


interface LandingPageProps {
  onEnterChat: () => void;
}

const LandingPage: React.FC<LandingPageProps> = ({ onEnterChat }) => {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const subtitleRef = useRef<HTMLParagraphElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  
  const breakpoint = useBreakpoint();
  
  // This line now works without errors because TypeScript knows 'breakpoint' is a valid key.
  const currentOffset = verticalOffsets[breakpoint];

  useEffect(() => {
    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    tl.fromTo(titleRef.current, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 1 }, 0.5)
      .fromTo(subtitleRef.current, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 1 }, "-=0.7")
      .fromTo(buttonRef.current, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 1 }, "-=0.7");
  }, []);

  return (
    <div className="w-full h-screen flex flex-col justify-between items-center p-4 md:p-8 pointer-events-none">
      <Header className="pointer-events-auto" />

      <div style={{ transform: `translateY(${currentOffset}px)` }}>
        <div className="text-center mt-24 md:mt-32 pointer-events-auto">
          <h1 ref={titleRef} className="text-6xl sm:text-7xl md:text-9xl font-black tracking-tighter bg-clip-text text-transparent bg-gradient-to-br from-purple-400 to-white">
            NUMO AI
          </h1>
          <p ref={subtitleRef} className="max-w-md md:max-w-3xl mx-auto mt-6 text-xs sm:text-sm md:text-lg lg:text-xl text-gray-300 leading-relaxed">
            A multimodal RAG chatbot that retrieves, reasons, and responds
            <br />
            across text, images, and data.
          </p>
        </div>
      </div>

      <div className="mb-12 md:mb-16 pointer-events-auto">
        <button
          ref={buttonRef}
          onClick={onEnterChat}
          className="px-12 py-5 text-lg md:px-16 md:py-6 md:text-xl font-bold bg-white/10 border-2 border-white/20 backdrop-blur-xl rounded-full hover:bg-white/20 hover:border-white/30 transition-all duration-300 shadow-lg shadow-purple-500/10 hover:shadow-purple-500/20 transform hover:scale-105"
        >
          Enter Chat
        </button>
      </div>
    </div>
  );
};

export default LandingPage;