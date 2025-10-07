import React, { useState, useRef, useEffect } from 'react';
import Spline from '@splinetool/react-spline';
import { gsap } from 'gsap';
import LandingPage from './components/LandingPage';
import ChatPage from './components/ChatPage';
import Preloader from './components/Preloader';
import CustomCursor from './components/CustomCursor';

type Page = 'landing' | 'chat';

const App: React.FC = () => {
  const [page, setPage] = useState<Page>('landing');
  const [isLoading, setIsLoading] = useState(true);
  const landingPageRef = useRef<HTMLDivElement>(null);
  const chatPageRef = useRef<HTMLDivElement>(null);
  const splineContainerRef = useRef<HTMLDivElement>(null);
  const contentWrapperRef = useRef<HTMLDivElement>(null);

  const handleEnterChat = () => {
    if (landingPageRef.current) {
      const tl = gsap.timeline({
        onComplete: () => {
          setPage('chat');
        }
      });
      tl.to(landingPageRef.current, {
        opacity: 0,
        y: -50,
        duration: 0.8,
        ease: 'power3.inOut'
      }).to(splineContainerRef.current, {
        opacity: 0,
        duration: 0.8,
        ease: 'power3.inOut'
      }, "<");
    }
  };
  
  const handleExitChat = () => {
    if (chatPageRef.current) {
        const tl = gsap.timeline({
            onComplete: () => {
                setPage('landing');
            }
        });
        tl.to(chatPageRef.current, {
            opacity: 0,
            y: 50,
            duration: 0.8,
            ease: 'power3.inOut'
        }).to(splineContainerRef.current, {
            opacity: 0,
            duration: 0.8,
            ease: 'power3.inOut'
        }, "<");
    }
  };

  useEffect(() => {
    if(isLoading) return;

    gsap.to(contentWrapperRef.current, { opacity: 1, duration: 0.5 });

    if (page === 'landing' && landingPageRef.current) {
      gsap.fromTo(landingPageRef.current, { opacity: 0, y: 50 }, { opacity: 1, y: 0, duration: 1, ease: 'power3.out', delay: 0.5 });
      gsap.fromTo(splineContainerRef.current, { opacity: 0 }, { opacity: 1, duration: 1.5, ease: 'power3.out', delay: 0.2 });
    } else if (page === 'chat' && chatPageRef.current) {
      gsap.fromTo(chatPageRef.current, { opacity: 0, y: 50 }, { opacity: 1, y: 0, duration: 1, ease: 'power3.out', delay: 0.5 });
      gsap.fromTo(splineContainerRef.current, { opacity: 0 }, { opacity: 1, duration: 1.5, ease: 'power3.out', delay: 0.2 });
    }
  }, [page, isLoading]);

  return (
    <>
      <CustomCursor />
      
      {isLoading && <Preloader onFinished={() => setIsLoading(false)} />}

      <div ref={contentWrapperRef} className="relative w-screen h-screen bg-black overflow-hidden text-white opacity-0">
        <div ref={splineContainerRef} className="absolute inset-0 z-0">
          {page === 'landing' && (
            <Spline scene="https://prod.spline.design/ZTXwu-tf8uzIKBHn/scene.splinecode" />
          )}
          {page === 'chat' && (
            <Spline scene="https://prod.spline.design/sjtRZy4ccYdPa06j/scene.splinecode" />
          )}
        </div>
        
        <div className="relative z-10 w-full h-full pointer-events-none">
          {page === 'landing' ? (
            <div ref={landingPageRef}>
              <LandingPage onEnterChat={handleEnterChat} />
            </div>
          ) : (
            <div ref={chatPageRef}>
              <ChatPage onExit={handleExitChat}/>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default App;