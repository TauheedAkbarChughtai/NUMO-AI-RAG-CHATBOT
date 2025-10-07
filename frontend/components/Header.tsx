import React from 'react';

interface HeaderProps {
    onExit?: () => void;
    showExitButton?: boolean;
    className?: string;
}

const Header: React.FC<HeaderProps> = ({ onExit, showExitButton = false, className = '' }) => {
  return (
    <header className={`absolute top-0 left-0 right-0 p-4 md:p-8 z-20 ${className}`}>
      <div className="container mx-auto flex justify-between items-center">
        <div className="text-lg md:text-xl font-bold tracking-wider cursor-pointer" onClick={onExit && showExitButton ? onExit : undefined}>
          Tauheed Akbar
        </div>
        {showExitButton ? (
             <button
             onClick={onExit}
             className="px-6 py-3 text-sm font-medium bg-white/10 border border-white/20 backdrop-blur-lg rounded-full hover:bg-white/20 transition-colors duration-300"
           >
             Exit Chat
           </button>
        ) : (
            <a
            href="https://tauheedakbar.com"
            target="_blank"
            rel="noopener noreferrer"
            className="px-6 py-3 text-sm font-medium bg-white/10 border border-white/20 backdrop-blur-lg rounded-full hover:bg-white/20 transition-colors duration-300"
            >
            My Portfolio
            </a>
        )}
      </div>
    </header>
  );
};

export default Header;