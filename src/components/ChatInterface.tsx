import React, { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Send, User, Sparkles } from 'lucide-react'; // Using icons for a better UI

// Define the shape of a message for type safety
interface Message {
  id: string;
  type: 'user' | 'assistant';
  content: string;
}

// Define the props for the ChatInterface component
interface ChatInterfaceProps {
  messages: Message[];
  onSendMessage: (message: string) => void;
  isLoading: boolean;
}

// A simple avatar component
const Avatar = ({ type }: { type: 'user' | 'assistant' }) => {
  const icon = type === 'user' 
    ? <User className="w-5 h-5" /> 
    : <Sparkles className="w-5 h-5 text-primary" />;
  
  return (
    <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
      {icon}
    </div>
  );
};

// A component for a single message bubble
const MessageBubble = ({ message }: { message: Message }) => {
  const isUser = message.type === 'user';
  return (
    <div className={`flex items-start gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}>
      {!isUser && <Avatar type="assistant" />}
      <div 
        className={`max-w-xl p-3 rounded-lg ${isUser ? 'bg-primary text-primary-foreground' : 'bg-secondary'}`}
      >
        <div className="prose prose-sm dark:prose-invert max-w-none prose-p:my-0 prose-headings:my-2 prose-hr:my-2">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>
            {message.content}
          </ReactMarkdown>
        </div>
      </div>
      {isUser && <Avatar type="user" />}
    </div>
  );
};


export const ChatInterface: React.FC<ChatInterfaceProps> = ({ messages, onSendMessage, isLoading }) => {
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<null | HTMLDivElement>(null);

  // Automatically scroll to the bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = () => {
    if (input.trim() && !isLoading) {
      onSendMessage(input);
      setInput('');
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault(); // Prevents newline on Enter
      handleSend();
    }
  };

  return (
    <div className="flex flex-col h-full bg-background text-foreground">
      {/* Header */}
      <header className="p-4 border-b border-border text-center">
        <h1 className="text-xl font-bold">Divine Insight Weave</h1>
        <p className="text-sm text-muted-foreground">Your personal guide to the cosmos</p>
      </header>

      {/* Message display area */}
      <div className="flex-grow overflow-y-auto p-4 space-y-6">
        {messages.map((message) => (
          <MessageBubble key={message.id} message={message} />
        ))}
        {isLoading && (
            <div className="flex items-start gap-3 justify-start">
                <Avatar type="assistant" />
                <div className="max-w-xl p-3 rounded-lg bg-secondary flex items-center">
                    <div className="w-2 h-2 bg-primary rounded-full animate-pulse mr-2" />
                    <div className="w-2 h-2 bg-primary rounded-full animate-pulse mr-2 delay-150" />
                    <div className="w-2 h-2 bg-primary rounded-full animate-pulse delay-300" />
                </div>
            </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Message input form */}
      <div className="p-4 border-t border-border bg-background">
        <div className="relative">
          <Input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Ask a follow-up question..."
            disabled={isLoading}
            className="pr-12 h-12 text-base"
            autoComplete="off"
          />
          <Button 
            onClick={handleSend} 
            disabled={isLoading || !input.trim()}
            className="absolute right-2 top-1/2 -translate-y-1/2 h-9 w-9"
            size="icon"
            aria-label="Send message"
          >
            {isLoading ? (
              <div className="w-4 h-4 border-2 border-t-transparent border-current rounded-full animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </Button>
        </div>
      </div>
    </div>
  );
};
