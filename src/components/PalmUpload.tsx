import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Upload, Camera, RotateCcw, Sparkles, CheckCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export interface PalmData {
  imageUrl: string;
}

interface PalmUploadProps {
  onAnalysisComplete: (data: PalmData) => void;
}

export const PalmUpload = ({ onAnalysisComplete }: PalmUploadProps) => {
  const [dragOver, setDragOver] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [uploadedPalm, setUploadedPalm] = useState<PalmData | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast.error("Please upload a valid image file");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Image size should be less than 10MB");
      return;
    }

    setIsLoading(true);
    const toastId = toast.loading('Reading your palm image...');
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = async (e) => {
      const dataUrl = e.target?.result as string;
      if (!dataUrl) {
        toast.error('Could not read image file.', { id: toastId });
        setIsLoading(false);
        return;
      }

      // The analysis part is removed. We just set the image URL.
      try {
        setUploadedPalm({ imageUrl: dataUrl });
        toast.success("Image uploaded successfully. Please continue to the next step.", { id: toastId });
      } catch (error) {
        console.error("Image processing failed:", error);
        toast.error("An error occurred while processing the image.", { id: toastId });
      } finally {
        setIsLoading(false);
      }
    };
    reader.onerror = () => {
      toast.error('Error reading the image file.', { id: toastId });
      setIsLoading(false);
    };
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    
    const files = Array.from(e.dataTransfer.files);
    if (files[0]) {
      handleFileSelect(files[0]);
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files[0]) {
      handleFileSelect(files[0]);
    }
  };

  const openFileDialog = () => {
    fileInputRef.current?.click();
  };

  const resetUpload = () => {
    setUploadedPalm(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleContinue = () => {
    if (uploadedPalm) {
      onAnalysisComplete(uploadedPalm);
    }
  };

  return (
    <Card className="p-6">
      <div className="text-center mb-6">
        <h3 className="text-xl font-bold mb-2">Upload Your Palm Photo</h3>
        <p className="text-sm text-muted-foreground max-w-sm mx-auto">
          For the best reading, ensure good lighting and clear visibility of palm lines
        </p>
      </div>

      {uploadedPalm ? (
        <div className="space-y-4">
          <div className="relative rounded-lg overflow-hidden bg-background-secondary border border-green-500/30">
            <img
              src={uploadedPalm.imageUrl} 
              alt="Uploaded palm" 
              className="w-full h-64 object-cover"
            />
            <div className="absolute top-3 right-3">
              <div className={cn(
                "flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium",
                "bg-green-500/20 text-green-400 border border-green-500/30"
              )}>
                <CheckCircle className="w-3 h-3" />
                Image Ready
              </div>
            </div>
          </div>

          <div className="flex gap-3">
            <Button 
              onClick={resetUpload} 
              variant="outline" 
              className="flex-1"
            >
              <RotateCcw className="w-4 h-4 mr-2" />
              Change Photo
            </Button>
            <Button onClick={handleContinue} className="flex-1">
              <Sparkles className="w-4 h-4 mr-2" />
              Continue
            </Button>
          </div>
        </div>
      ) : (
        <div
          onDrop={handleDrop}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          className={cn(
            "border-2 border-dashed rounded-lg p-12 text-center transition-all cursor-pointer",
            dragOver ? "border-primary bg-primary/5" : "border-border hover:border-primary/50",
            isLoading && "cursor-not-allowed opacity-50"
          )}
          onClick={isLoading ? undefined : openFileDialog}
        >
          <div className="flex flex-col items-center gap-4">
            <div className="w-12 h-12 bg-primary/10 text-primary rounded-full flex items-center justify-center">
              {dragOver ? (
                <Upload className="w-6 h-6" />
              ) : (
                <Camera className="w-6 h-6" />
              )}
            </div>
            
            <div>
              <p className="font-medium mb-1">
                {isLoading ? "Analyzing..." : dragOver ? "Drop your image here" : "Click to upload or drag & drop"}
              </p>
              <p className="text-sm text-muted-foreground">
                JPG, PNG or WEBP (max 10MB)
              </p>
            </div>

            <Button disabled={isLoading}>
              <Upload className="w-4 h-4 mr-2" />
              Select Image
            </Button>
          </div>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileInput}
        className="hidden"
      />

      {/* Quality Tips */}
      <div className="mt-6 p-4 bg-muted/50 rounded-lg border border-border">
        <h4 className="font-medium text-sm mb-3">📸 Photo Tips for Best Results</h4>
        <ul className="text-xs text-muted-foreground space-y-1">
          <li>• Use natural lighting or bright indoor light</li>
          <li>• Keep your palm flat and fingers slightly separated</li>
          <li>• Ensure all major lines are clearly visible</li>
          <li>• Avoid shadows and reflections</li>
        </ul>
      </div>
    </Card>
  );
};