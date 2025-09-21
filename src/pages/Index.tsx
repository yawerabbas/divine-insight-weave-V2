import { useState } from "react";
import { ChatInterface } from "@/components/ChatInterface";
import { PalmUpload, type PalmData } from "@/components/PalmUpload";
import { BirthDetailsForm, type BirthDetails } from "@/components/BirthDetailsForm";
import { ReadingDisplay } from "@/components/ReadingDisplay";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Sparkles, Eye, Calendar, MessageCircle } from "lucide-react";
import { toast } from "sonner";

interface Message {
  id: string;
  type: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

interface UnifiedReading {
  summary: string;
  sections: Array<{
    title: string;
    content: string;
    source: 'palmistry' | 'astrology' | 'numerology';
    confidence: number;
  }>;
  keyInsights: string[];
  timestamp: Date;
  markedImage?: string;
}

type CurrentStep = 'upload' | 'details' | 'reading';

const Index = () => {
  const [currentStep, setCurrentStep] = useState<CurrentStep>('upload');
  const [palmData, setPalmData] = useState<PalmData | null>(null);
  const [birthDetails, setBirthDetails] = useState<BirthDetails | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [unifiedReading, setUnifiedReading] = useState<UnifiedReading | null>(null);

  const handleAnalysisComplete = (data: PalmData) => {
    setPalmData(data);
    setCurrentStep('details');
  };

  const handleBirthDetailsSubmit = async (details: BirthDetails) => {
    setBirthDetails(details);
    setIsLoading(true);

    try {
      const response = await fetch(`/api/generate-reading`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ birthDetails: details, palmImage: palmData?.imageUrl }),
      });

      if (!response.ok) {
        // The server responded with an error. Try to parse it as JSON,
        // but handle cases where it's an HTML error page.
        const errorText = await response.text();
        try {
          const errorData = JSON.parse(errorText);
          throw new Error(errorData.error || 'The oracle failed to generate a reading.');
        } catch (e) {
          // This happens if the server returns an HTML error page (e.g., 502 Bad Gateway).
          throw new Error(`The server returned an invalid response (status ${response.status}).`);
        }
      }

      const readingData = await response.json();

      const reading: UnifiedReading = {
        ...readingData,
        timestamp: new Date(),
      };

      setUnifiedReading(reading);

      // Add initial reading message
      const readingMessage: Message = {
        id: Date.now().toString(),
        type: 'assistant',
        content: `I have completed your comprehensive reading by analyzing your palm, astrological chart, and numerological profile. The analysis below is a synthesis of these ancient arts, grounded in classical wisdom.\n\nFeel free to ask specific questions like "What does my heart line say about my relationships?" or "Tell me more about my life path number."`,
        timestamp: new Date()
      };

      setMessages([readingMessage]);
      setCurrentStep('reading');

      toast.success("Your personalized reading is ready!");

    } catch (error) {
      console.error("Error generating reading:", error);
      // Provide a more specific error message for CORS or network failures.
      if (error instanceof TypeError && error.message === 'Failed to fetch') {
        toast.error("Network Error: Could not connect to the oracle. This may be a CORS issue or the server may be down.");
      } else {
        toast.error(error instanceof Error ? error.message : "An unknown error occurred while generating the reading.");
      }
      resetReading();
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendMessage = async (message: string) => {
    const userMessage: Message = {
      id: Date.now().toString(),
      type: 'user',
      content: message,
      timestamp: new Date()
    };

    const currentMessages = [...messages, userMessage];
    setMessages(currentMessages);
    setIsLoading(true);

    try {
      const apiResponse = await fetch(`/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ 
          message: message,
          history: messages,
          reading: unifiedReading
        }),
      });

      if (!apiResponse.ok) {
        const errorData = await apiResponse.json();
        throw new Error(errorData.error || 'Failed to get response from the oracle.');
      }

      const data = await apiResponse.json();

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        type: 'assistant', 
        content: data.reply,
        timestamp: new Date()
      };
      
      setMessages(prev => [...prev, assistantMessage]);
    } catch (error) {
      console.error("Error communicating with the oracle:", error);
      const errorMessageText = error instanceof Error ? error.message : "The cosmic connection is unstable. Please try again.";
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        type: 'assistant',
        content: errorMessageText,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const resetReading = () => {
    setCurrentStep('upload');
    setPalmData(null);
    setBirthDetails(null);
    setMessages([]);
    setUnifiedReading(null);
    toast.success("Starting fresh! Upload your palm photo to begin a new reading.");
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-background/80 backdrop-blur-sm sticky top-0 z-40">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-cosmic rounded-full flex items-center justify-center shadow-glow">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold">Starguide</h1>
                <p className="text-xs text-muted-foreground">Your Personal Cosmic Navigator</p>
              </div>
            </div>
            
            {currentStep === 'reading' && (
              <Button 
                variant="outline" 
                onClick={resetReading}
                className="gap-2"
              >
                <Sparkles className="w-4 h-4" />
                New Reading
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-6 py-8 max-w-6xl">
        {/* Progress Indicators */}
        <div className="flex justify-center mb-12">
          <div className="flex items-center gap-4">
            {[
              { step: 'upload', icon: Eye, label: 'Palm Photo' },
              { step: 'details', icon: Calendar, label: 'Birth Details' },
              { step: 'reading', icon: MessageCircle, label: 'Your Reading' }
            ].map(({ step, icon: Icon, label }, index) => (
              <div key={step} className="flex items-center gap-2">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center transition-all duration-300 ${
                  currentStep === step 
                    ? 'bg-primary text-primary-foreground ring-2 ring-primary ring-offset-2 ring-offset-background' 
                    : index < ['upload', 'details', 'reading'].indexOf(currentStep)
                    ? 'bg-green-500 text-white'
                    : 'bg-muted text-muted-foreground border border-border'
                }`}>
                  <Icon className="w-4 h-4" />
                </div>
                <span className={`text-sm hidden sm:block ${
                  currentStep === step ? 'text-foreground font-medium' : 'text-muted-foreground'
                }`}>
                  {label}
                </span>
                {index < 2 && (
                  <div className={`w-8 h-px transition-colors duration-300 ${
                    index < ['upload', 'details', 'reading'].indexOf(currentStep) 
                      ? 'bg-green-500' 
                      : 'bg-border'
                  }`} />
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left Column - Steps */}
          <div className="space-y-6">
            {currentStep === 'upload' && (
              <div className="space-y-6">
                <div className="text-center">
                  <h2 className="text-3xl font-bold mb-3">Begin Your Journey</h2>
                  <p className="text-muted-foreground max-w-lg mx-auto">
                    Upload a clear photo of your palm to unlock ancient wisdom from classical palmistry texts
                  </p>
                </div>
                <PalmUpload onAnalysisComplete={handleAnalysisComplete} />
              </div>
            )}

            {currentStep === 'details' && (
              <div className="space-y-6">
                <div className="text-center">
                  <h2 className="text-3xl font-bold mb-3">Complete Your Profile</h2>
                  <p className="text-muted-foreground max-w-lg mx-auto">
                    Your birth details enable us to weave together palmistry with astrological and numerological insights
                  </p>
                </div>
                <BirthDetailsForm onSubmit={handleBirthDetailsSubmit} />
              </div>
            )}

            {currentStep === 'reading' && unifiedReading && (
              <ReadingDisplay 
                reading={unifiedReading} 
                palmData={palmData}
                birthDetails={birthDetails}
              />
            )}
          </div>

          {/* Right Column - Chat/Preview */}
          <div className="space-y-6">
            {currentStep !== 'reading' && palmData?.imageUrl && (
              <Card className="p-4">
                <div className="flex justify-between items-center mb-3">
                  <h3 className="font-medium">Your Palm Photo</h3>
                </div>
                <div className="relative w-full max-w-64 mx-auto">
                  <img 
                    src={palmData.imageUrl}
                    alt="Your palm" 
                    className="w-full h-auto rounded-lg border border-border"
                  />
                </div>
              </Card>
            )}

            {currentStep !== 'reading' && birthDetails && (
              <Card className="p-4">
                <h3 className="font-medium mb-3">Birth Details</h3>
                <div className="space-y-2 text-sm">
                  <div><span className="text-muted-foreground">Date:</span> {birthDetails.date}</div>
                  <div><span className="text-muted-foreground">Time:</span> {birthDetails.time}</div>
                  <div><span className="text-muted-foreground">Place:</span> {birthDetails.place}</div>
                </div>
              </Card>
            )}

            {currentStep === 'reading' && (
              <>
                <div className="text-center">
                  <h3 className="text-xl font-bold mb-2">Continue the Conversation</h3>
                  <p className="text-sm text-muted-foreground">
                    Ask questions about your reading, request specific quotes from "The Secret Palm", or explore deeper insights
                  </p>
                </div>
                <Card className="h-[600px] overflow-hidden">
                  <ChatInterface 
                    messages={messages}
                    onSendMessage={handleSendMessage}
                    isLoading={isLoading}
                  />
                </Card>
              </>
            )}
          </div>
        </div>

        {/* Loading State */}
        {isLoading && currentStep === 'details' && (
          <div className="fixed inset-0 bg-background/80 backdrop-blur-sm flex items-center justify-center z-50">
            <Card className="p-8 text-center max-w-md">
              <div className="w-16 h-16 bg-gradient-cosmic rounded-full flex items-center justify-center mx-auto mb-4 shadow-glow">
                <Sparkles className="w-8 h-8 text-white animate-pulse" />
              </div>
              <h3 className="text-lg font-bold mb-2">Analyzing Your Reading</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Processing your palm lines, calculating astrological positions, and computing numerological insights...
              </p>
              <div className="flex justify-center gap-1">
                <div className="w-2 h-2 bg-primary rounded-full animate-bounce [animation-delay:-0.3s]" />
                <div className="w-2 h-2 bg-primary rounded-full animate-bounce [animation-delay:-0.15s]" />
                <div className="w-2 h-2 bg-primary rounded-full animate-bounce" />
              </div>
            </Card>
          </div>
        )}
      </main>
    </div>
  );
};

export default Index;