// Knowledge base for palmistry interpretations from "The Secret Palm" by Pratap Singh Chauhan
// This will be populated with actual quotes and references from the book

export interface PalmistryQuote {
  id: string;
  chapter: string;
  page?: number;
  quote: string;
  interpretation: string;
  lineType: 'heart' | 'head' | 'life' | 'fate' | 'sun' | 'mercury' | 'mount' | 'finger' | 'general';
  context: string;
  confidence: number;
}

export interface PalmFeature {
  feature: string;
  description: string;
  relatedQuotes: string[]; // Array of quote IDs
}

// Sample structure - will be replaced with actual content from "The Secret Palm"
export const palmistryQuotes: PalmistryQuote[] = [
  {
    id: "tsp_001",
    chapter: "The Heart Line",
    page: 45,
    quote: "When the heart line runs straight and clear from the mount of Jupiter to the percussion, it indicates a person of strong affections and loyal nature.",
    interpretation: "This formation suggests emotional stability and deep capacity for lasting relationships.",
    lineType: "heart",
    context: "Analysis of straight heart line formation",
    confidence: 0.95
  },
  {
    id: "tsp_002", 
    chapter: "The Head Line",
    page: 62,
    quote: "A head line that slopes gently towards the mount of Luna reveals imagination tempered with practicality.",
    interpretation: "The subject possesses creative abilities balanced with common sense and realistic thinking.",
    lineType: "head",
    context: "Sloping head line interpretation",
    confidence: 0.90
  },
  {
    id: "tsp_003",
    chapter: "The Life Line", 
    page: 78,
    quote: "The life line that sweeps in a wide arc around the mount of Venus indicates vitality and love of life.",
    interpretation: "Strong physical constitution and passionate nature, with good recovery powers.",
    lineType: "life",
    context: "Wide life line formation",
    confidence: 0.88
  }
  // More quotes will be added from the actual book content
];

export const palmFeatures: PalmFeature[] = [
  {
    feature: "Clear Heart Line",
    description: "Unbroken line running across the upper palm",
    relatedQuotes: ["tsp_001"]
  },
  {
    feature: "Sloping Head Line", 
    description: "Head line that curves toward the mount of Luna",
    relatedQuotes: ["tsp_002"]
  },
  {
    feature: "Wide Life Line Arc",
    description: "Life line forming broad curve around Venus mount",
    relatedQuotes: ["tsp_003"]
  }
];

// Function to find relevant quotes based on palm features
export const findRelevantQuotes = (features: string[]): PalmistryQuote[] => {
  const relevantQuoteIds = features.flatMap(feature => {
    const palmFeature = palmFeatures.find(pf => pf.feature === feature);
    return palmFeature ? palmFeature.relatedQuotes : [];
  });
  
  return palmistryQuotes.filter(quote => 
    relevantQuoteIds.includes(quote.id)
  );
};

// Function to get quotes by line type
export const getQuotesByLineType = (lineType: PalmistryQuote['lineType']): PalmistryQuote[] => {
  return palmistryQuotes.filter(quote => quote.lineType === lineType);
};

// Function to format quote for display
export const formatQuote = (quote: PalmistryQuote): string => {
  return `"${quote.quote}" - The Secret Palm, ${quote.chapter}${quote.page ? `, p. ${quote.page}` : ''}`;
};