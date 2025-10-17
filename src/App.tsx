'use client';

import { Loader2, LogOut, Play, Send } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from './components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './components/ui/card';
import { Input } from './components/ui/input';
import { Label } from './components/ui/label';
import { ScrollArea } from './components/ui/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './components/ui/select';

type Message = {
  id: string;
  text: string;
  isUser: boolean;
  audioUrl?: string;
};

type RegistrationData = {
  nativeLanguage: string;
  targetLanguage: string;
  topic: string;
  personality: string;
};

const LANGUAGES = [
  'Arabic',
  'Bengali',
  'English',
  'French',
  'German',
  'Hindi',
  'Italian',
  'Japanese',
  'Korean',
  'Mandarin Chinese',
  'Portuguese',
  'Russian',
  'Spanish'
];
const PERSONALITIES = ['friendly', 'formal', 'humorous', 'patient'];

const REGISTRATION_WEBHOOK = 'https://hritikraj1234.app.n8n.cloud/webhook/6c6b4928-6fdf-4915-aa21-b8ce42398a2c';
const CHAT_WEBHOOK = 'https://hritikraj1234.app.n8n.cloud/webhook/8e0380aa-286f-4f58-97a4-6d7ad4b8fe2a';

export default function App() {
  const [userId, setUserId] = useState<string | null>(null);
  const [isRegistered, setIsRegistered] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isChatLoading, setIsChatLoading] = useState(false);
  
  // Registration form state
  const [registrationData, setRegistrationData] = useState<RegistrationData>({
    nativeLanguage: '',
    targetLanguage: '',
    topic: '',
    personality: '',
  });
  
  // Chat state
  const [messages, setMessages] = useState<Message[]>([]);
  const [currentMessage, setCurrentMessage] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  // Check localStorage on mount
  useEffect(() => {
    const storedUserId = localStorage.getItem('user_id');
    if (storedUserId) {
      setUserId(storedUserId);
      setIsRegistered(true);
    }
  }, []);
  
  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);
  
  const handleRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate form
    if (!registrationData.nativeLanguage || !registrationData.targetLanguage || 
        !registrationData.topic || !registrationData.personality) {
      alert('Please fill in all fields');
      return;
    }
    
    setIsLoading(true);
    
    try {
      // Generate unique user ID
      const newUserId = crypto.randomUUID();
      
      // Make registration API call
      const response = await fetch(REGISTRATION_WEBHOOK, {
        method: 'POST',
        mode: 'cors',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          user_id: newUserId,
          native_language: registrationData.nativeLanguage,
          target_language: registrationData.targetLanguage,
          topic: registrationData.topic,
          personality: registrationData.personality,
        }),
      });
      
      if (!response.ok) {
        throw new Error(`Registration failed: ${response.status}`);
      }
      
      // Save user ID to localStorage
      localStorage.setItem('user_id', newUserId);
      setUserId(newUserId);
      setIsRegistered(true);
    } catch (error) {
      console.error('Registration error:', error);
      alert('Registration failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };
  
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!currentMessage.trim() || !userId) return;
    
    // Add user message to chat
    const userMessage: Message = {
      id: crypto.randomUUID(),
      text: currentMessage,
      isUser: true,
    };
    
    setMessages(prev => [...prev, userMessage]);
    setCurrentMessage('');
    setIsChatLoading(true);
    
    try {
      // Make chat API call
      const response = await fetch(CHAT_WEBHOOK, {
        method: 'POST',
        mode: 'cors',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          user_id: userId,
          message: currentMessage,
        }),
      });
      
      if (!response.ok) {
        throw new Error(`Chat request failed: ${response.status}`);
      }
      
      // Check content type to determine how to parse response
      const contentType = response.headers.get('content-type') || '';
      console.log('Response content-type:', contentType);
      
      let aiMessage: Message;
      
      if (contentType.includes('application/json') || contentType.includes('text/')) {
        try {
          // Try to parse as JSON
          const data = await response.json();
          console.log('Parsed JSON response:', data);
          
          aiMessage = {
            id: crypto.randomUUID(),
            text: data.text || data.message || data.response || 'I received your message!',
            isUser: false,
          };
          
          // Handle audio if present (base64 or URL)
          if (data.audio) {
            if (typeof data.audio === 'string' && data.audio.startsWith('http')) {
              aiMessage.audioUrl = data.audio;
            } else if (typeof data.audio === 'string') {
              // Base64 encoded audio
              try {
                const binaryString = atob(data.audio);
                const bytes = new Uint8Array(binaryString.length);
                for (let i = 0; i < binaryString.length; i++) {
                  bytes[i] = binaryString.charCodeAt(i);
                }
                const audioBlob = new Blob([bytes], { type: 'audio/mpeg' });
                aiMessage.audioUrl = URL.createObjectURL(audioBlob);
              } catch (e) {
                console.error('Error decoding base64 audio:', e);
              }
            }
          }
          
          // Handle audioUrl if present
          if (data.audioUrl && typeof data.audioUrl === 'string') {
            aiMessage.audioUrl = data.audioUrl;
          }
        } catch (jsonError) {
          console.error('JSON parse error:', jsonError);
          // If JSON parsing fails, try as text
          const text = await response.text();
          aiMessage = {
            id: crypto.randomUUID(),
            text: text || 'Received response',
            isUser: false,
          };
        }
      } else {
        // Response is likely binary audio
        console.log('Handling as binary response');
        const audioBlob = await response.blob();
        
        aiMessage = {
          id: crypto.randomUUID(),
          text: 'Received audio message',
          isUser: false,
          audioUrl: URL.createObjectURL(audioBlob),
        };
      }
      
      setMessages(prev => [...prev, aiMessage]);
    } catch (error) {
      console.error('Chat error:', error);
      
      // Add error message
      const errorMessage: Message = {
        id: crypto.randomUUID(),
        text: 'Sorry, I encountered an error. Please try again.',
        isUser: false,
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsChatLoading(false);
    }
  };
  
  const playAudio = (audioUrl: string) => {
    const audio = new Audio(audioUrl);
    audio.play();
  };
  
  const handleLogout = () => {
    // Clear localStorage
    localStorage.removeItem('user_id');
    
    // Reset all state
    setUserId(null);
    setIsRegistered(false);
    setMessages([]);
    setCurrentMessage('');
    setRegistrationData({
      nativeLanguage: '',
      targetLanguage: '',
      topic: '',
      personality: '',
    });
  };
  
  // Registration View
  if (!isRegistered) {
    return (
      <div className="min-h-screen w-full bg-gradient-to-br from-blue-50 via-white to-indigo-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-md shadow-xl border-0 bg-white/80 backdrop-blur-sm">
          <CardHeader className="space-y-1 text-center">
            <CardTitle className="text-3xl bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
              Welcome to LanguageAI
            </CardTitle>
            <CardDescription>
              Start your personalized language learning journey
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleRegistration} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="native-language">Your Native Language</Label>
                <Select
                  value={registrationData.nativeLanguage}
                  onValueChange={(value) =>
                    setRegistrationData(prev => ({ ...prev, nativeLanguage: value }))
                  }
                >
                  <SelectTrigger id="native-language" className="bg-white">
                    <SelectValue placeholder="Select your native language" />
                  </SelectTrigger>
                  <SelectContent>
                    {LANGUAGES.map(lang => (
                      <SelectItem key={lang} value={lang}>
                        {lang}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="target-language">Language to Learn</Label>
                <Select
                  value={registrationData.targetLanguage}
                  onValueChange={(value) =>
                    setRegistrationData(prev => ({ ...prev, targetLanguage: value }))
                  }
                >
                  <SelectTrigger id="target-language" className="bg-white">
                    <SelectValue placeholder="Select language to learn" />
                  </SelectTrigger>
                  <SelectContent>
                    {LANGUAGES.map(lang => (
                      <SelectItem key={lang} value={lang}>
                        {lang}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="topic">Learning Topic</Label>
                <Input
                  id="topic"
                  type="text"
                  placeholder="e.g., travel, business, food"
                  value={registrationData.topic}
                  onChange={(e) =>
                    setRegistrationData(prev => ({ ...prev, topic: e.target.value }))
                  }
                  className="bg-white"
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="personality">Tutor Personality</Label>
                <Select
                  value={registrationData.personality}
                  onValueChange={(value) =>
                    setRegistrationData(prev => ({ ...prev, personality: value }))
                  }
                >
                  <SelectTrigger id="personality" className="bg-white">
                    <SelectValue placeholder="Select tutor personality" />
                  </SelectTrigger>
                  <SelectContent>
                    {PERSONALITIES.map(personality => (
                      <SelectItem key={personality} value={personality}>
                        {personality.charAt(0).toUpperCase() + personality.slice(1)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <Button
                type="submit"
                className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 transition-all duration-300"
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Setting up...
                  </>
                ) : (
                  'Start Learning'
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }
  
  // Chat View
  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-blue-50 via-white to-indigo-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-3xl h-[600px] md:h-[700px] shadow-xl border-0 bg-white/80 backdrop-blur-sm flex flex-col">
        <CardHeader className="border-b bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-t-xl">
          <div className="flex items-start justify-between">
            <div>
              <CardTitle>Your Language Tutor</CardTitle>
              <CardDescription className="text-blue-100">
                Practice and improve your language skills
              </CardDescription>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleLogout}
              className="text-white hover:bg-white/20 transition-colors"
              title="Logout"
            >
              <LogOut className="h-5 w-5" />
            </Button>
          </div>
        </CardHeader>
        
        <CardContent className="flex-1 p-0 flex flex-col overflow-hidden">
          {/* Messages Area */}
          <ScrollArea className="flex-1 p-4">
            <div className="space-y-4">
              {messages.length === 0 && (
                <div className="text-center text-muted-foreground py-12">
                  <p>Start a conversation with your tutor!</p>
                  <p className="mt-2">Say hello or ask a question to begin.</p>
                </div>
              )}
              
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex ${message.isUser ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[75%] rounded-2xl px-4 py-3 ${
                      message.isUser
                        ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white'
                        : 'bg-gray-100 text-gray-900'
                    } shadow-sm transition-all duration-300 hover:shadow-md`}
                  >
                    <p className="whitespace-pre-wrap break-words">{message.text}</p>
                    
                    {!message.isUser && message.audioUrl && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => playAudio(message.audioUrl!)}
                        className="mt-2 hover:bg-gray-200 transition-colors"
                      >
                        <Play className="h-4 w-4 mr-2" />
                        Play Audio
                      </Button>
                    )}
                  </div>
                </div>
              ))}
              
              {isChatLoading && (
                <div className="flex justify-start">
                  <div className="max-w-[75%] rounded-2xl px-4 py-3 bg-gray-100 text-gray-900 shadow-sm">
                    <div className="flex items-center space-x-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span className="text-muted-foreground">Tutor is typing...</span>
                    </div>
                  </div>
                </div>
              )}
              
              <div ref={messagesEndRef} />
            </div>
          </ScrollArea>
          
          {/* Input Area */}
          <div className="border-t bg-white p-4">
            <form onSubmit={handleSendMessage} className="flex gap-2">
              <Input
                type="text"
                placeholder="Type your message..."
                value={currentMessage}
                onChange={(e) => setCurrentMessage(e.target.value)}
                disabled={isChatLoading}
                className="flex-1 bg-gray-50 border-gray-200 focus:border-blue-400 transition-colors"
              />
              <Button
                type="submit"
                disabled={isChatLoading || !currentMessage.trim()}
                className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 transition-all duration-300"
              >
                <Send className="h-4 w-4" />
              </Button>
            </form>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
