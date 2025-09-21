import { HandLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
// Import the model URL directly. This requires moving the .task file.
// The user must move `hand_landmarker.task` from `/public` to `/src/assets`.
import landmarkerModelUrl from '../assets/hand_landmarker.task?url';

let handLandmarker: HandLandmarker | undefined;
let visionPromise: Promise<HandLandmarker>;

/**
 * Initializes and returns a HandLandmarker instance.
 * This function is memoized to ensure it only runs once.
 */
async function getHandLandmarker(): Promise<HandLandmarker> {
  // If the landmarker is already created, return it.
  if (handLandmarker) {
    return handLandmarker;
  }

  // If we are already in the process of creating it, wait for the existing promise to resolve.
  if (!visionPromise) {
    visionPromise = (async (): Promise<HandLandmarker> => {
      try {
        console.log("Initializing HandLandmarker...");
        const vision = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm'
        );
        console.log("Vision tasks resolver created. Loading model from:", landmarkerModelUrl);
        const landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            // Construct a full URL to the model file to avoid ambiguity with relative paths.
            modelAssetPath: landmarkerModelUrl,
            delegate: 'CPU', // Use CPU for broader compatibility. GPU can be less stable.
          },
          runningMode: 'IMAGE',
          numHands: 1,
        });
        console.log("HandLandmarker created successfully.");
        return landmarker;
      } catch (e) {
        // If initialization fails, reset the promise so we can try again.
        visionPromise = undefined;
        console.error("Failed to create HandLandmarker:", e);
        // Re-throw a more user-friendly error.
        if (e instanceof Error && (e.message.includes('startgraph') || e.message.includes('zip/archive'))) {
          throw new Error("Failed to load the palm analysis model. Please ensure 'hand_landmarker.task' is in the /src/assets directory and that the import path is correct.");
        }
        throw new Error("Failed to initialize the palm analysis model. Please check the browser console for more details.");
      }
    })();
  }
  handLandmarker = await visionPromise;
  return handLandmarker;
}

interface PalmAnalysisResult {
  svg: string;
  analysis: {
    lines: Record<string, { length: number; description: string }>;
  };
}

export async function analyzePalm(imageElement: HTMLImageElement): Promise<PalmAnalysisResult> {
  const landmarker = await getHandLandmarker();

  const landmarks = landmarker.detect(imageElement).landmarks[0];
  if (!landmarks) {
    throw new Error('No hand detected in the image. Please use a clearer image.');
  }

  // Convert normalized landmarks to SVG coordinates (0-100)
  const toSvgCoord = (point: { x: number; y: number }) => ({
    x: point.x * 100,
    y: point.y * 100,
  });

  // --- Heuristics to identify major lines from landmarks ---
  // These are more advanced representations for better accuracy.

  // A common starting point for Head and Life lines, between thumb (2) and index finger (5).
  const headLifeStart = {
    x: (landmarks[2].x + landmarks[5].x) / 2,
    y: (landmarks[2].y + landmarks[5].y) / 2,
  };

  // Heart Line: Runs across the top of the palm, from under the pinky (17) towards the index finger (5).
  const heartLinePoints = [
    { x: landmarks[17].x + 0.05, y: landmarks[17].y - 0.02 }, // Start from the edge of the palm
    landmarks[17], 
    landmarks[13], 
    landmarks[9]
  ];

  // Head Line: Starts near the Life Line and runs across the middle of the palm.
  const headLinePoints = [
      headLifeStart, 
      { x: landmarks[9].x, y: landmarks[9].y + 0.05 }, // Pass below the middle finger knuckle
      { x: landmarks[13].x + 0.05, y: landmarks[13].y + 0.1 } // End on the other side of the palm
  ];

  // Life Line: Curves around the base of the thumb.
  const lifeLinePoints = [
    headLifeStart,
    landmarks[1],
    { x: landmarks[0].x + 0.03, y: landmarks[0].y - 0.05 }, // End near wrist, curving inwards
  ];

  // Fate Line: Runs vertically up the center of the palm.
  const fateLinePoints = [
    { x: landmarks[0].x + 0.05, y: landmarks[0].y - 0.02 }, // Start at wrist center
    landmarks[9], // End near middle finger
  ];

  const lines = {
    heart: heartLinePoints.map(toSvgCoord),
    head: headLinePoints.map(toSvgCoord),
    life: lifeLinePoints.map(toSvgCoord),
    fate: fateLinePoints.map(toSvgCoord),
  };

  const analysis = {
    lines: {
      heart: analyzeLine(heartLinePoints, 'Heart'),
      head: analyzeLine(headLinePoints, 'Head'),
      life: analyzeLine(lifeLinePoints, 'Life'),
      fate: analyzeLine(fateLinePoints, 'Fate'),
    },
  };

  const svg = generateSvgOverlay(lines);

  return { svg, analysis };
}

function analyzeLine(points: {x: number, y: number}[], lineName: string) {
    const length = calculateLineLength(points.map(p => ({x: p.x * 100, y: p.y * 100})));
    const curvature = calculateCurvature(points);

    let description = '';
    if (length > 50) description += 'long and pronounced';
    else if (length > 30) description += 'of average length';
    else description += 'short or faint';

    if (lineName === 'Life' || lineName === 'Heart') {
        if (curvature > 4) description += ', with a deep curve';
        else if (curvature > 1.5) description += ', with a gentle curve';
        else description += ', and is relatively straight';
    } else if (lineName === 'Fate') {
        // For the Fate line, "curvature" score indicates straightness (lower is straighter)
        if (curvature < 1.5) description += ', and is very straight and clear';
        else description += ', and shows some deviation in its path';
    } else if (lineName === 'Head') {
        if (curvature > 2) description += ', showing a slight curve';
        else description += ', and is notably straight';
    }

    return {
        length: length,
        curvature: curvature,
        description: description,
    };
}

function calculateLineLength(points: { x: number; y: number }[]): number {
  let length = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const dx = points[i+1].x - points[i].x;
    const dy = points[i+1].y - points[i].y;
    length += Math.sqrt(dx * dx + dy * dy);
  }
  return Math.round(length);
}

function calculateCurvature(points: { x: number; y: number }[]): number {
  if (points.length < 3) return 0;
  const start = points[0];
  const end = points[points.length - 1];
  const mid = points[Math.floor(points.length / 2)];

  // Calculate distance from midpoint to the line connecting start and end
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  if (dx === 0 && dy === 0) return 0;

  const dist = Math.abs(dx * (start.y - mid.y) - (start.x - mid.x) * dy) / Math.sqrt(dx * dx + dy * dy);
  // Scale the distance to make it a more meaningful number for our heuristics.
  // A larger number means more curve.
  return Math.round(dist * 100);
}

function generateSvgOverlay(lines: Record<string, { x: number; y: number }[]>): string {
  const lineToPolyline = (points: { x: number; y: number }[]) =>
    points.map(p => `${p.x},${p.y}`).join(' ');

  const lineToLabelPos = (points: { x: number; y: number }[]) => points[Math.floor(points.length / 2)];

  const svgParts = Object.entries(lines).map(([name, points]) => {
    const labelPos = lineToLabelPos(points);
    return `
      <polyline points="${lineToPolyline(points)}"
        style="fill:none;stroke:#FFD700;stroke-width:0.5" />
      <text x="${labelPos.x}" y="${labelPos.y - 1}"
        style="fill:white;font-family:serif;font-size:3px;paint-order:stroke;stroke:#000000;stroke-width:0.2px;stroke-linejoin:round;">
        ${name.charAt(0).toUpperCase() + name.slice(1)} Line
      </text>
    `;
  });

  return `<svg viewBox="0 0 100 100" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">${svgParts.join('')}</svg>`;
}