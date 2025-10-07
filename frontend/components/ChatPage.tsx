import React, { useState, useRef, useEffect } from 'react';
import { Message, MessageAuthor } from '../types';
import ChatMessage from './ChatMessage';
import Header from './Header';
import { PaperclipIcon } from './icons/PaperclipIcon';
import { SendIcon } from './icons/SendIcon';
import { api } from '../services/api';

const initialMessages: Message[] = [
  {
    id: '1',
    author: MessageAuthor.AI,
    text: "Welcome to Numo AI — your intelligent knowledge assistant. Upload images, documents or give me data, and I’ll extract and analyze the text to give you accurate, context-grounded answers based only on your data.",
    retrievedChunks: [
      {
        source: 'system',
        content: 'Numo AI is a retrieval-augmented generation model that can answer questions based on your documents.'
      }
    ]
  },
];

interface ChatPageProps {
  onExit: () => void;
}

const ChatPage: React.FC<ChatPageProps> = ({ onExit }) => {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [input, setInput] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // All your handler functions remain exactly the same...
  const handleSendMessage = async () => {
    if (input.trim() === '' && !image) return;
    const userMessage: Message = { id: `user-${Date.now()}`, author: MessageAuthor.USER, text: input, image: image || undefined };
    setMessages((prev: Message[]) => [...prev, userMessage]);
    setInput('');
    setImage(null);
    try {
      const loadingId = `loading-${Date.now()}-${Math.random()}`;
      const loadingMessage: Message = { id: loadingId, author: MessageAuthor.AI, text: "Thinking..." };
      setMessages((prev: Message[]) => [...prev, loadingMessage]);
      const response = await api.sendQuery(input, image);
      const aiResponse = api.formatResponseAsMessage(response);
      setMessages((prev: Message[]) => prev.map(msg => msg.id === loadingId ? { ...aiResponse, id: `ai-${Date.now()}` } : msg));
    } catch (error) {
      console.error('Error getting response:', error);
      let errorText = "Sorry, I encountered an error processing your request. Please try again.";
      if (error instanceof Error) { errorText = error.message; }
      const errorMessage: Message = { id: `error-${Date.now()}`, author: MessageAuthor.AI, text: errorText };
      setMessages((prev: Message[]) => [...prev.filter(msg => msg.text !== "Thinking..."), errorMessage]);
    }
  };
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type === 'application/pdf') {
      try {
        const uploadingMessage: Message = { id: `uploading-pdf-${Date.now()}`, author: MessageAuthor.AI, text: `Uploading ${file.name}...` };
        setMessages((prev: Message[]) => [...prev, uploadingMessage]);
        const response = await api.uploadPDF(file);
        const successMessage: Message = { id: `success-pdf-${Date.now()}`, author: MessageAuthor.AI, text: `Successfully uploaded ${file.name}. ${response.chunks_added} chunks were extracted. You can now ask questions about this document.` };
        setMessages((prev: Message[]) => [...prev.filter(msg => !msg.text.includes('Uploading')), successMessage]);
      } catch (error) {
        console.error('Error uploading file:', error);
        let errorText = "Sorry, I encountered an error uploading your PDF. Please try again.";
        if (error instanceof Error) { errorText = error.message; }
        const errorMessage: Message = { id: `error-pdf-${Date.now()}`, author: MessageAuthor.AI, text: errorText };
        setMessages((prev: Message[]) => [...prev.filter(msg => !msg.text.includes('Uploading')), errorMessage]);
      }
    } else if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onloadend = () => { setImage(reader.result as string); };
      reader.readAsDataURL(file);
      try {
        const uploadingMessage: Message = { id: `uploading-img-${Date.now()}`, author: MessageAuthor.AI, text: `Processing image ${file.name}...` };
        setMessages((prev: Message[]) => [...prev, uploadingMessage]);
        await api.uploadImage(file);
        const successMessage: Message = { id: `success-img-${Date.now()}`, author: MessageAuthor.AI, text: `Successfully processed ${file.name}. You can now ask questions about this image.` };
        setMessages((prev: Message[]) => [...prev.filter(msg => !msg.text.includes('Processing image')), successMessage]);
      } catch (error) {
        console.error('Error uploading image:', error);
        let errorText = "Sorry, an unknown error occurred while processing your image.";
        if (error instanceof Error) { errorText = `Sorry, there was an error processing your image: ${error.message}`; }
        const errorMessage: Message = { id: `error-img-${Date.now()}`, author: MessageAuthor.AI, text: errorText };
        setMessages((prev: Message[]) => [...prev.filter(msg => !msg.text.includes('Processing image')), errorMessage]);
      }
    } else {
      const unsupportedFileMessage: Message = { id: `unsupported-${Date.now()}`, author: MessageAuthor.AI, text: `Sorry, the file type "${file.type}" is not supported. Please upload a PDF or an image.` };
      setMessages((prev: Message[]) => [...prev, unsupportedFileMessage]);
    }
  };

  return (
    <div className="w-full h-screen flex flex-col items-center justify-center p-4 md:p-8 pointer-events-none">
      <Header onExit={onExit} showExitButton={true} className="pointer-events-auto" />
      <div className="w-full max-w-4xl h-full flex flex-col bg-black/20 backdrop-blur-2xl border border-white/10 rounded-2xl shadow-2xl shadow-purple-900/20 mt-20 md:mt-24 mb-4 pointer-events-none">
        <div className="flex-1 p-6 overflow-y-auto overflow-x-hidden custom-scrollbar">
          <div className="flex flex-col space-y-6">
            {messages.map((msg) => (
              <ChatMessage key={msg.id} message={msg} />
            ))}
            <div ref={messagesEndRef} />
          </div>
        </div>
        <div className="p-4 border-t border-white/10 pointer-events-auto">
          {image && (
            <div className="p-2 relative w-24 h-24 mb-2">
              <img src={image} alt="preview" className="rounded-md object-cover w-full h-full"/>
              <button onClick={() => setImage(null)} className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs">X</button>
            </div>
          )}
          <label htmlFor="chat-input" className="flex items-center space-x-4 bg-black/50 border border-white/10 rounded-full p-2 cursor-text">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="p-3 rounded-full hover:bg-white/10 transition-colors"
            >
              <PaperclipIcon />
            </button>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              className="hidden"
              accept="image/*,application/pdf"
            />
            {/* --- THE FIX IS ON THIS LINE --- */}
            <input
              id="chat-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
              placeholder="Type your message..."
              className="flex-1 bg-transparent border-none focus:outline-none text-white placeholder-gray-400"
            />
            <button
              onClick={handleSendMessage}
              className="p-3 rounded-full bg-purple-600 hover:bg-purple-500 transition-colors disabled:bg-gray-500"
              disabled={!input.trim() && !image}
            >
              <SendIcon />
            </button>
          </label>
        </div>
      </div>
    </div>
  );
};

export default ChatPage;