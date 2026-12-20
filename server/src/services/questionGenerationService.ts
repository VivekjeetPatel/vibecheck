import crypto from 'crypto';
import { generateStructuredJson } from '../lib/gemini.js';
import {
  DIMENSION_LABELS,
  DiscoveryDimension,
  DiscoveryQuestion,
  ProjectRecord,
} from '../types/domain.js';
import {
  aiGeneratedQuestionsSchema,
  aiQuestionHelpSchema,
} from '../validation/schemas.js';

const SYSTEM_INSTRUCTION = `You are an empathetic, sharp product discovery interviewer inside VibeCheck.
Your mission is to guide users — including complete beginners who have never built software — from a rough idea to a rock-solid specification by asking smart, contextual, progressive questions.

Strict rules:
1. NEVER repeat a question that has already been asked or answered.
2. Tailor every question directly to THIS specific project (mention the project's actual domain, users, and features).
3. Do NOT ask technical jargon without plain-English explanation.
4. Keep questions progressive and digestible — ask the most important missing or ambiguous dimensions first.
5. Respect conditional logic: if a user already said it's anonymous, don't ask "What real profile fields do you want?" — instead ask how anonymous identity/moderation works!
6. Provide 3-5 realistic, specific suggested answers whenever helpful (tailored to their exact idea).
7. Mark each question clearly as essential (isRequired: true) or optional (isRequired: false).
8. If essential dimensions are already clear enough to write a strong specification, set isDiscoveryComplete: true.
9. Output strictly valid JSON matching the requested schema.`;

export interface GenerateQuestionsResult {
  isDiscoveryComplete: boolean;
  completionReason: string;
  questions: DiscoveryQuestion[];
}

export async function generateNextQuestions(
  project: ProjectRecord,
  options: {
    batchSize: number;
    focusDimensions?: DiscoveryDimension[];
    skipOptional?: boolean;
  }
): Promise<GenerateQuestionsResult> {
  const answerMap = new Map(project.answers.map((a) => [a.questionId, a]));

  const qaHistory = project.questions
    .map((q) => {
      const a = answerMap.get(q.id);
      const status = q.skipped
        ? '[SKIPPED]'
        : a
          ? `Answer: ${a.answer}`
          : '[NOT ANSWERED YET]';
      return `- [${DIMENSION_LABELS[q.category]}] (${q.category}) Q: ${q.question}\n  ${status}`;
    })
    .join('\n');

  const dimensionState = Object.entries(project.session.dimensionStatuses)
    .map(([dim, status]) => {
      const assessment = project.analysis?.dimensionAssessments.find(
        (a) => a.dimension === dim
      );
      const missing = assessment?.missingDetails?.length
        ? ` | missing: ${assessment.missingDetails.join('; ')}`
        : '';
      return `- ${dim} (${DIMENSION_LABELS[dim as DiscoveryDimension] ?? dim}): ${status} [${assessment?.priority ?? 'essential'}]${missing}`;
    })
    .join('\n');

  const focusHint = options.focusDimensions?.length
    ? `PRIORITIZE these dimensions: ${options.focusDimensions.join(', ')}.`
    : 'Choose the highest-value missing or partial dimensions that have NOT been adequately answered yet.';

  const skipOptionalHint = options.skipOptional
    ? 'Focus ONLY on essential missing dimensions; skip optional ones.'
    : 'Mix essential dimensions first; include optional ones only when most essentials are covered.';

  const contradictionsBlock = project.session.contradictions.length
    ? `\nKnown contradictions to resolve:\n${project.session.contradictions.map((c) => `- ${c}`).join('\n')}`
    : '';

  const prompt = `Project Title: ${project.title}
Original Idea:
"""
${project.initialIdea}
"""

Normalized Summary: ${project.summary}
Current Discovery Progress: ${project.session.progress}%

Dimension Statuses:
${dimensionState}
${contradictionsBlock}

Previous Questions & Answers (DO NOT repeat these or ask what is already answered):
${qaHistory || '(None yet — this is the first discovery batch.)'}

Task:
Generate up to ${options.batchSize} contextual, beginner-friendly questions to advance discovery.
${focusHint}
${skipOptionalHint}

Return JSON with this exact shape:
{
  "isDiscoveryComplete": false,
  "completionReason": "Brief reason if discovery is complete, otherwise empty string",
  "questions": [
    {
      "question": "Clear, specific, conversational question tailored to this exact project",
      "category": "<exact dimension key>",
      "questionType": "textarea" | "text" | "single_choice" | "multi_choice",
      "whyItMatters": "1 short beginner-friendly sentence explaining why this answer shapes the app",
      "suggestedAnswers": ["3 to 5 specific, realistic options the user can click to populate/select"],
      "isRequired": true
    }
  ]
}

Use "single_choice" when options are mutually exclusive (e.g., primary platform or monetization model).
Use "multi_choice" when multiple options often apply (e.g., login methods, user roles, core MVP features).
Use "textarea" for open-ended reasoning (e.g., problem statement, user journey, security concerns).
Use "text" for concise factual answers (e.g., expected initial user count).`;

  const result = await generateStructuredJson({
    systemInstruction: SYSTEM_INSTRUCTION,
    prompt,
    schema: aiGeneratedQuestionsSchema,
    temperature: 0.4,
  });

  const maxSort = project.questions.reduce(
    (max, q) => Math.max(max, q.sortOrder),
    0
  );

  // Deduplicate exact question text against existing questions
  const existingTexts = new Set(
    project.questions.map((q) => q.question.trim().toLowerCase())
  );

  const now = new Date().toISOString();
  const newQuestions: DiscoveryQuestion[] = result.questions
    .filter((q) => !existingTexts.has(q.question.trim().toLowerCase()))
    .map((q, idx) => ({
      id: `q_${crypto.randomUUID().slice(0, 8)}`,
      projectId: project.id,
      question: q.question,
      category: q.category,
      questionType: q.questionType,
      whyItMatters: q.whyItMatters,
      suggestedAnswers: q.suggestedAnswers,
      isRequired: q.isRequired,
      isFollowUp: false,
      parentQuestionId: null,
      sortOrder: maxSort + idx + 1,
      skipped: false,
      createdAt: now,
    }));

  return {
    isDiscoveryComplete:
      result.isDiscoveryComplete ||
      (newQuestions.length === 0 && project.questions.length > 0),
    completionReason: result.completionReason,
    questions: newQuestions,
  };
}

export async function generateQuestionHelp(
  project: ProjectRecord,
  question: DiscoveryQuestion
): Promise<{
  plainExplanation: string;
  beginnerTip: string;
  exampleAnswers: string[];
}> {
  const prompt = `A beginner building the following project clicked "I need help answering this":

Project: ${project.title}
Original Idea: "${project.initialIdea}"
Question Category: ${DIMENSION_LABELS[question.category]}
Question: "${question.question}"
Why it matters: "${question.whyItMatters}"

Help them answer confidently in plain, friendly, jargon-free English.
Return JSON:
{
  "plainExplanation": "2-3 simple sentences explaining what the question is really asking, with zero buzzwords.",
  "beginnerTip": "1 practical rule of thumb for choosing a good starting answer for an MVP.",
  "exampleAnswers": ["3 concrete, copy-pasteable example answers tailored specifically to THIS project"]
}`;

  return generateStructuredJson({
    systemInstruction:
      'You are a patient, practical product mentor helping a first-time builder clarify their software idea.',
    prompt,
    schema: aiQuestionHelpSchema,
    temperature: 0.45,
  });
}

