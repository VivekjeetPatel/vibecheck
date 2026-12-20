import { generateStructuredJson } from '../lib/gemini.js';
import {
  AnswerEvaluation,
  DIMENSION_LABELS,
  DiscoveryQuestion,
  ProjectRecord,
} from '../types/domain.js';
import { aiAnswerEvaluationSchema } from '../validation/schemas.js';

const SYSTEM_INSTRUCTION = `You are a sharp requirements analyst evaluating a user's answer during VibeCheck idea discovery.

Your responsibilities:
1. Judge whether the answer is "clear", "ambiguous", "contradictory", or "insufficient".
2. Extract concrete factual requirements explicitly confirmed by the user.
3. Detect contradictions against the original idea or any previous answers (e.g., saying "completely anonymous" earlier and "require real government ID visible to everyone" later).
4. Determine the updated status of this discovery dimension ("missing", "partial", or "clear").
5. Only ask ONE concise, targeted follow-up question when the answer is truly ambiguous, contradictory, or missing a crucial detail. If the answer is clear and sufficient, set needsFollowUp: false and followUpQuestion: null.
6. Be encouraging and concise — never lecture the user.
7. Output strictly valid JSON matching the requested schema.`;

export async function evaluateAnswer(
  project: ProjectRecord,
  question: DiscoveryQuestion,
  answerText: string
): Promise<AnswerEvaluation> {
  const answerMap = new Map(project.answers.map((a) => [a.questionId, a]));

  const priorContext = project.questions
    .filter((q) => q.id !== question.id && answerMap.has(q.id))
    .map((q) => {
      const a = answerMap.get(q.id);
      return `- [${DIMENSION_LABELS[q.category]}] Q: ${q.question}\n  A: ${a?.answer}`;
    })
    .join('\n');

  const prompt = `Project Title: ${project.title}
Original Idea:
"""
${project.initialIdea}
"""

Prior Q&A Context (check for contradictions):
${priorContext || '(No previous answers yet.)'}

Current Question Being Answered:
- Category: ${DIMENSION_LABELS[question.category]} (${question.category})
- Question: ${question.question}
- Why it matters: ${question.whyItMatters}

User's Answer:
"""
${answerText}
"""

Evaluate this answer and return JSON with this exact shape:
{
  "clarity": "clear" | "ambiguous" | "contradictory" | "insufficient",
  "feedback": "1 concise, helpful sentence responding to the answer",
  "extractedFacts": ["Concrete requirements confirmed by this answer"],
  "dimensionStatus": "missing" | "partial" | "clear",
  "contradictionsDetected": ["Any contradiction with the original idea or prior answers, or empty array"],
  "needsFollowUp": true | false,
  "followUpQuestion": null | {
    "question": "One sharp follow-up question to resolve the ambiguity or contradiction",
    "questionType": "textarea" | "text" | "single_choice" | "multi_choice",
    "whyItMatters": "1 sentence why clarifying this helps",
    "suggestedAnswers": ["2-4 helpful options"],
    "isRequired": true
  }
}`;

  const result = await generateStructuredJson({
    systemInstruction: SYSTEM_INSTRUCTION,
    prompt,
    schema: aiAnswerEvaluationSchema,
    temperature: 0.25,
  });

  return {
    clarity: result.clarity,
    feedback: result.feedback,
    extractedFacts: result.extractedFacts,
    dimensionStatus: result.dimensionStatus,
    contradictionsDetected: result.contradictionsDetected,
    needsFollowUp: Boolean(result.needsFollowUp && result.followUpQuestion),
    followUpQuestion:
      result.needsFollowUp && result.followUpQuestion
        ? result.followUpQuestion
        : null,
  };
}

