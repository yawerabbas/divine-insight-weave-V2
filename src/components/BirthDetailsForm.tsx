import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Calendar, MapPin, Clock, Sparkles } from "lucide-react";
import { toast } from "sonner";

export interface BirthDetails {
  date: string;
  time: string;
  place: string;
  timezone?: string;
}

interface BirthDetailsFormProps {
  onSubmit: (details: BirthDetails) => void;
  initialData?: Partial<BirthDetails>;
}

export const BirthDetailsForm = ({ onSubmit, initialData }: BirthDetailsFormProps) => {
  const [formData, setFormData] = useState<BirthDetails>({
    date: initialData?.date || '',
    time: initialData?.time || '',
    place: initialData?.place || '',
    timezone: initialData?.timezone || ''
  });

  const [errors, setErrors] = useState<Partial<BirthDetails>>({});

  const validateForm = (): boolean => {
    const newErrors: Partial<BirthDetails> = {};

    if (!formData.date) {
      newErrors.date = 'Birth date is required';
    } else {
      const birthDate = new Date(formData.date);
      const today = new Date();
      if (birthDate > today) {
        newErrors.date = 'Birth date cannot be in the future';
      }
    }

    if (!formData.time) {
      newErrors.time = 'Birth time is required for accurate analysis';
    }

    if (!formData.place || formData.place.length < 3) {
      newErrors.place = 'Please enter your birth city/location';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (validateForm()) {
      toast.success("Birth details saved! Generating your personalized reading...");
      onSubmit(formData);
    }
  };

  const handleInputChange = (field: keyof BirthDetails, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: undefined }));
    }
  };

  return (
    <Card className="p-6">
      <div className="text-center mb-6">
        <h3 className="text-xl font-bold mb-2">Your Birth Details</h3>
        <p className="text-sm text-muted-foreground">
          Precise birth information enables accurate astrological and numerological insights
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Birth Date */}
        <div className="space-y-2">
          <Label htmlFor="birthDate" className="flex items-center gap-2 text-sm font-medium">
            <Calendar className="w-4 h-4 text-primary" />
            Birth Date
          </Label>
          <Input
            id="birthDate"
            type="date"
            value={formData.date}
            onChange={(e) => handleInputChange('date', e.target.value)}
            className={`${errors.date ? 'border-destructive' : ''}`}
            max={new Date().toISOString().split('T')[0]}
          />
          {errors.date && (
            <p className="text-xs text-destructive">{errors.date}</p>
          )}
        </div>

        {/* Birth Time */}
        <div className="space-y-2">
          <Label htmlFor="birthTime" className="flex items-center gap-2 text-sm font-medium">
            <Clock className="w-4 h-4 text-primary" />
            Birth Time
          </Label>
          <Input
            id="birthTime"
            type="time"
            value={formData.time}
            onChange={(e) => handleInputChange('time', e.target.value)}
            className={`${errors.time ? 'border-destructive' : ''}`}
          />
          {errors.time && (
            <p className="text-xs text-destructive">{errors.time}</p>
          )}
          <p className="text-xs text-muted-foreground">
            If unsure of exact time, use your best estimate or check your birth certificate
          </p>
        </div>

        {/* Birth Place */}
        <div className="space-y-2">
          <Label htmlFor="birthPlace" className="flex items-center gap-2 text-sm font-medium">
            <MapPin className="w-4 h-4 text-primary" />
            Birth Place
          </Label>
          <Input
            id="birthPlace"
            type="text"
            placeholder="e.g., Mumbai, India or New York, USA"
            value={formData.place}
            onChange={(e) => handleInputChange('place', e.target.value)}
            className={`${errors.place ? 'border-destructive' : ''}`}
          />
          {errors.place && (
            <p className="text-xs text-destructive">{errors.place}</p>
          )}
        </div>

        <Button 
          type="submit"
          size="lg"
          className="w-full text-base py-6"
        >
          <Sparkles className="w-5 h-5 mr-2" />
          Generate My Reading
        </Button>
      </form>

      {/* Info Section */}
      <div className="mt-6 p-4 bg-muted/50 rounded-lg border border-border">
        <h4 className="font-medium text-sm mb-3">🔮 Why We Need This Information</h4>
        <ul className="text-xs text-muted-foreground space-y-1">
          <li>• <strong>Date:</strong> Calculates your numerology numbers and astrological positions</li>
          <li>• <strong>Time:</strong> Determines your rising sign and precise planetary positions</li>
          <li>• <strong>Place:</strong> Accounts for geographical location in chart calculations</li>
          <li>• All information is processed locally and used only for your reading</li>
        </ul>
      </div>
    </Card>
  );
};