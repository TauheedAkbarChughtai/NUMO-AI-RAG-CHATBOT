import React, { useState } from 'react';
import { Message, MessageAuthor } from '../types';

interface ChatMessageProps {
  message: Message;
}

const ChatMessage: React.FC<ChatMessageProps> = ({ message }) => {
  const [chunksVisible, setChunksVisible] = useState(false);
  const isUser = message.author === MessageAuthor.USER;

  return (
    <div className={`flex items-start gap-4 ${isUser ? 'justify-end' : 'justify-start'} pointer-events-auto`}>
      {!isUser && (
        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-600 to-blue-500 flex-shrink-0 flex items-center justify-center font-bold">
          AI
        </div>
      )}
      <div className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
        <div
          className={`max-w-lg p-4 rounded-2xl ${
            isUser
              ? 'bg-purple-700/80 rounded-br-none'
              : 'bg-gray-800/80 rounded-bl-none border border-white/10'
          }`}
        >
          {message.image && (
            <img src={message.image} alt="uploaded content" className="rounded-lg mb-2 max-w-xs" />
          )}
          {/* --- THE FIX IS ON THIS LINE --- */}
          <p className="text-white whitespace-pre-wrap break-words">{message.text}</p>
        </div>
        {!isUser && message.retrievedChunks && message.retrievedChunks.length > 0 && (
          <div className="mt-2">
            <button
              onClick={() => setChunksVisible(!chunksVisible)}
              className="text-xs text-purple-400 hover:text-purple-300 transition"
            >
              {chunksVisible ? 'Hide' : 'Show'} Retrieved Chunks ({message.retrievedChunks.length})
            </button>
            {chunksVisible && (
              <div className="mt-2 space-y-2 max-w-lg">
                {message.retrievedChunks && message.retrievedChunks.map((chunk, index) => (
                  <div key={`chunk-${index}`} className="p-3 bg-black/30 border border-white/10 rounded-lg text-xs">
                    <p className="font-bold text-purple-300 truncate">{chunk.source}</p>
                    {/* Added break-words here too for safety */}
                    <p className="text-gray-300 mt-1 line-clamp-2 break-words">{chunk.content}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ChatMessage;