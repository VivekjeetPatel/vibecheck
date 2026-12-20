import { generateStructuredJson } from '../lib/gemini.js';
import {
  DISCOVERY_DIMENSIONS,
  DIMENSION_LABELS,
  DiscoveryDimension,
  IdeaAnalysis,
} from '../types/domain.js';
import { aiIdeaAnalysisSchema } from '../validation/schemas.js';

const SYSTEM_INSTRUCTION = `You are a senior product architect and requirements engineer inside VibeCheck.
Your job is to deeply analyze a user's raw software idea and evaluate which of the 15 software discovery dimensions are clear, partial, or missing.

Be honest and rigorous:
- Do NOT assume details the user didn't state. If something isn't explicitly clear from the idea, mark it "missing" or "partial" and list the specific missing details.
- Distinguish between "essential" dimensions (crucial to build a coherent MVP) and "optional" dimensions (helpful but can be deferred or simplified for the specific project).
- Use plain, beginner-friendly language so non-technical founders can understand.
- Output strictly valid JSON matching the requested schema.`;

export async function analyzeIdea(rawIdea: string): Promise<IdeaAnalysis> {
  const dimensionList = DISCOVERY_DIMENSIONS.map(
    (d) => `- "${d}": ${DIMENSION_LABELS[d]}`
  ).join('\n');

  const prompt = `Analyze the following raw software project idea:

"""
${rawIdea}
"""

Evaluate ALL 15 discovery dimensions:
${dimensionList}

Return a JSON object with this exact shape:
{
  "suggestedTitle": "Short, catchy, concrete project title (2-6 words)",
  "normalizedSummary": "Clear 2-3 sentence summary of what the user wants to build based ONLY on what they stated",
  "projectType": "e.g. Web Community Platform, Marketplace, SaaS Tool, Mobile App, Internal Tool",
  "strengths": ["1-4 concrete things that are already clear or compelling about the idea"],
  "ambiguities": ["Specific vague phrases or unclarified assumptions in the user's input"],
  "contradictions": ["Any conflicting statements in the user's input, or empty array if none"],
  "dimensionAssessments": [
    {
      "dimension": "<one of the 15 exact dimension keys>",
      "status": "missing" | "partial" | "clear",
      "summary": "1 concise sentence explaining what is known or missing for this dimension",
      "priority": "essential" | "optional",
      "knownFacts": ["Facts explicitly mentioned by the user"],
      "missingDetails": ["Specific questions/details still missing"]
    }
  ],
  "recommendedStartingDimensions": ["3 to 5 most important missing/partial dimension keys to ask about FIRST"]
}`;

  const result = await generateStructuredJson({
    systemInstruction: SYSTEM_INSTRUCTION,
    prompt,
    schema: aiIdeaAnalysisSchema,
    temperature: 0.25,
  });

  // Ensure all 15 dimensions are present in order
  const map = new Map(result.dimensionAssessments.map((a) => [a.dimension, a]));
  const normalizedAssessments = DISCOVERY_DIMENSIONS.map((dimension: DiscoveryDimension) => {
    const existing = map.get(dimension);
    if (existing) return existing;
    return {
      dimension,
      status: 'missing' as const,
      summary: `${DIMENSION_LABELS[dimension]} has not been defined yet.`,
      priority:
        dimension === 'future_scope' ||
        dimension === 'business_operational' ||
        dimension === 'integrations'
          ? ('optional' as const)
          : ('essential' as const),
      knownFacts: [],
      missingDetails: [`Clarify ${DIMENSION_LABELS[dimension].toLowerCase()}.`],
    };
  });

  const scoreWeight = (status: 'missing' | 'partial' | 'clear') =>
    status === 'clear' ? 1 : status === 'partial' ? 0.5 : 0;

  const initialProgress = Math.round(
    (normalizedAssessments.reduce((acc, item) => acc + scoreWeight(item.status), 0) /
      DISCOVERY_DIMENSIONS.length) *
      100
  );

  return {
    ...result,
    dimensionAssessments: normalizedAssessments,
    initialProgress,
  };
}

