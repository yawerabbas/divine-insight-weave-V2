import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { UnifiedReading } from "@/pages/Index";
import type { PalmData } from "@/components/PalmUpload";
import type { BirthDetails } from "@/components/BirthDetailsForm";

interface ReadingDisplayProps {
  reading: UnifiedReading;
  palmData: PalmData | null;
  birthDetails: BirthDetails | null;
}

export const ReadingDisplay = ({ reading, palmData, birthDetails }: ReadingDisplayProps) => {
  const palmistrySection = reading.sections.find(s => s.source === 'palmistry');
  const astrologySection = reading.sections.find(s => s.source === 'astrology');
  const numerologySection = reading.sections.find(s => s.source === 'numerology');

  return (
    <div className="space-y-6">
      {/* Executive Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="text-xl font-bold">Executive Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">{reading.summary}</p>
        </CardContent>
      </Card>

      {/* Key Insights */}
      <Card>
        <CardHeader>
          <CardTitle className="text-xl font-bold">✨ Key Insights</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="list-disc space-y-2 pl-5 text-muted-foreground">
            {reading.keyInsights.map((insight, index) => (
              <li key={index}>{insight}</li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {/* Detailed Analysis */}
      <div className="space-y-4">
        <h3 className="text-2xl font-bold text-center pt-4">Detailed Analysis</h3>
        <Tabs defaultValue="palmistry" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="palmistry">Palmistry</TabsTrigger>
            <TabsTrigger value="astrology">Astrology</TabsTrigger>
            <TabsTrigger value="numerology">Numerology</TabsTrigger>
          </TabsList>

          {/* Palmistry Tab */}
          {palmistrySection && (
            <TabsContent value="palmistry" className="mt-0">
              <Card className="mt-4 rounded-t-none">
                <CardHeader>
                  <CardTitle>{palmistrySection.title}</CardTitle>
                  <CardDescription className="text-xs">
                    {palmistrySection.source} - {Math.round(palmistrySection.confidence * 100)}% confidence
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  {palmData?.imageUrl && (
                    <div className="relative w-full max-w-64 mx-auto">
                      <img 
                        src={palmData.imageUrl}
                        alt="Your palm" 
                        className="w-full h-auto rounded-lg border border-border"
                      />
                    </div>
                  )}
                  <div className="prose prose-sm dark:prose-invert max-w-none text-muted-foreground">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{palmistrySection.content}</ReactMarkdown>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          )}

          {/* Astrology Tab */}
          {astrologySection && (
            <TabsContent value="astrology" className="mt-0">
              <Card className="mt-4 rounded-t-none">
                <CardHeader>
                  <CardTitle>{astrologySection.title}</CardTitle>
                  <CardDescription className="text-xs">
                    {astrologySection.source} - {Math.round(astrologySection.confidence * 100)}% confidence
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  {birthDetails && (
                    <Card className="p-4 bg-muted/50">
                      <h3 className="font-medium mb-3 text-sm">Birth Details Provided</h3>
                      <div className="space-y-1 text-xs">
                        <div><span className="text-muted-foreground">Date:</span> {birthDetails.date}</div>
                        <div><span className="text-muted-foreground">Time:</span> {birthDetails.time}</div>
                        <div><span className="text-muted-foreground">Place:</span> {birthDetails.place}</div>
                      </div>
                    </Card>
                  )}
                  <div className="prose prose-sm dark:prose-invert max-w-none text-muted-foreground">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{astrologySection.content}</ReactMarkdown>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          )}

          {/* Numerology Tab */}
          {numerologySection && (
            <TabsContent value="numerology" className="mt-0">
              <Card className="mt-4 rounded-t-none">
                <CardHeader>
                  <CardTitle>{numerologySection.title}</CardTitle>
                  <CardDescription className="text-xs">
                    {numerologySection.source} - {Math.round(numerologySection.confidence * 100)}% confidence
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="prose prose-sm dark:prose-invert max-w-none text-muted-foreground">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{numerologySection.content}</ReactMarkdown>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          )}
        </Tabs>
      </div>
      
      <p className="text-xs text-muted-foreground text-center pt-4">
        This reading integrates insights from classical palmistry texts, astrological calculations, and numerological analysis. Continue the conversation below to explore specific aspects in more detail.
      </p>
    </div>
  );
};