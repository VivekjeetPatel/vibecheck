import crypto from 'crypto';
import { generateStructuredJson } from '../lib/gemini.js';
import {
  DIMENSION_LABELS,
  ProjectRecord,
  ProjectSpecification,
  RequirementCertainty,
  SpecificationSection,
} from '../types/domain.js';
import {
  aiRefinedSectionSchema,
  aiSpecificationSchema,
} from '../validation/schemas.js';

export const SPEC_SECTION_BLUEPRINT = [
  { key: 'project_title', title: 'Project Title', order: 1 },
  { key: 'project_overview', title: 'Project Overview', order: 2 },
  { key: 'problem_statement', title: 'Problem Statement', order: 3 },
  { key: 'proposed_solution', title: 'Proposed Solution', order: 4 },
  { key: 'target_audience', title: 'Target Audience', order: 5 },
  { key: 'expected_user_base', title: 'Expected User Base', order: 6 },
  { key: 'user_personas', title: 'User Personas', order: 7 },
  { key: 'user_roles_permissions', title: 'User Roles and Permissions', order: 8 },
  { key: 'core_functionality', title: 'Core Functionality', order: 9 },
  { key: 'functional_requirements', title: 'Functional Requirements', order: 10 },
  { key: 'non_functional_requirements', title: 'Non-Functional Requirements', order: 11 },
  { key: 'user_journeys', title: 'User Journeys and Workflows', order: 12 },
  { key: 'data_requirements', title: 'Data Requirements', order: 13 },
  { key: 'authentication_requirements', title: 'Authentication Requirements', order: 14 },
  { key: 'third_party_integrations', title: 'Third-Party Integrations', order: 15 },
  { key: 'security_privacy', title: 'Security and Privacy Requirements', order: 16 },
  { key: 'mvp_scope', title: 'MVP Scope', order: 17 },
  { key: 'future_enhancements', title: 'Future Enhancements', order: 18 },
  { key: 'technical_constraints', title: 'Technical Constraints', order: 19 },
  { key: 'success_metrics', title: 'Success Metrics', order: 20 },
] as const;

const SYSTEM_INSTRUCTION = `You are a principal software product architect writing a formal, structured project specification inside VibeCheck.

CRITICAL INTEGRITY RULE:
NEVER silently present assumptions as confirmed facts!
Every section AND every bullet item must be tagged with its exact certainty:
- "confirmed": Explicitly stated by the user in the initial idea or their discovery answers.
- "inferred": Reasonable engineering or product inference deduced from context, NOT explicitly stated by the user.
- "unresolved": Missing information that the user skipped or has not answered yet — include clear questions in unresolvedQuestions.

Produce all 20 required sections with rich, specific, non-generic content grounded strictly in this user's project.
Output strictly valid JSON matching the requested schema.`;

export function computeSpecMetrics(sections: SpecificationSection[]) {
  let confirmedCount = 0;
  let inferredCount = 0;
  let unresolvedCount = 0;

  for (const s of sections) {
    if (s.items.length > 0) {
      for (const item of s.items) {
        if (item.certainty === 'confirmed') confirmedCount++;
        else if (item.certainty === 'inferred') inferredCount++;
        else unresolvedCount++;
      }
    } else {
      if (s.certainty === 'confirmed') confirmedCount++;
      else if (s.certainty === 'inferred') inferredCount++;
      else unresolvedCount++;
    }
  }

  const total = Math.max(1, confirmedCount + inferredCount + unresolvedCount);
  const rawScore = ((confirmedCount * 1 + inferredCount * 0.6) / total) * 100;
  const completenessScore = Math.min(100, Math.round(rawScore));

  return { confirmedCount, inferredCount, unresolvedCount, completenessScore };
}

function buildProjectContext(project: ProjectRecord): string {
  const answerMap = new Map(project.answers.map((a) => [a.questionId, a]));

  const qaBlock = project.questions
    .map((q) => {
      const a = answerMap.get(q.id);
      if (q.skipped) {
        return `- [${DIMENSION_LABELS[q.category]}] Q: ${q.question}\n  STATUS: SKIPPED BY USER (do NOT fabricate an answer — mark unresolved if critical)`;
      }
      if (!a) {
        return `- [${DIMENSION_LABELS[q.category]}] Q: ${q.question}\n  STATUS: UNANSWERED`;
      }
      const facts = a.evaluation?.extractedFacts?.length
        ? `\n  Verified facts: ${a.evaluation.extractedFacts.join('; ')}`
        : '';
      return `- [${DIMENSION_LABELS[q.category]}] Q: ${q.question}\n  CONFIRMED ANSWER: ${a.answer}${facts}`;
    })
    .join('\n');

  const contradictions = project.session.contradictions.length
    ? `\nUnresolved Contradictions:\n${project.session.contradictions.map((c) => `- ${c}`).join('\n')}`
    : '';

  return `Initial Idea:
"""
${project.initialIdea}
"""

Current Project Title: ${project.title}
Summary: ${project.summary}
Project Type: ${project.analysis?.projectType ?? 'Software Application'}
${contradictions}

Discovery Transcript:
${qaBlock || '(No discovery Q&A answered yet — derive cautiously and mark missing items as inferred or unresolved.)'}`;
}

export async function generateSpecification(
  project: ProjectRecord
): Promise<ProjectSpecification> {
  const context = buildProjectContext(project);
  const sectionList = SPEC_SECTION_BLUEPRINT.map(
    (s) => `${s.order}. key="${s.key}", title="${s.title}"`
  ).join('\n');

  const prompt = `${context}

Generate a comprehensive, implementation-ready 20-section project specification strictly following these section keys and titles:
${sectionList}

Return JSON with this exact shape:
{
  "projectTitle": "Final clear project title",
  "sections": [
    {
      "key": "<exact key from list>",
      "title": "<exact title from list>",
      "order": 1,
      "content": "Clear, specific narrative paragraph(s) tailored to this project. Avoid generic filler.",
      "certainty": "confirmed" | "inferred" | "unresolved",
      "items": [
        {
          "text": "Specific requirement, rule, persona, workflow step, entity, or metric",
          "certainty": "confirmed" | "inferred" | "unresolved",
          "note": "Optional brief rationale when inferred or unresolved"
        }
      ],
      "unresolvedQuestions": ["Open questions the user should decide, or empty array"]
    }
  ]
}

Important:
- Include ALL 20 sections.
- For "user_roles_permissions", list exact roles and what each can/cannot do.
- For "functional_requirements", give concrete numbered/clear behaviors (FR-1, FR-2, ...).
- For "non_functional_requirements", cover performance, reliability, accessibility, responsiveness, and maintainability tailored to the expected user base.
- For "user_journeys", describe step-by-step flows from first visit to core outcome.
- For "data_requirements", describe core entities/fields, uploads, and real-time needs.
- For "mvp_scope", clearly separate Must-Have v1 from Later.
- Whenever information wasn't provided, clearly mark it "inferred" (with note) or "unresolved" (with unresolvedQuestions).`;

  const result = await generateStructuredJson({
    systemInstruction: SYSTEM_INSTRUCTION,
    prompt,
    schema: aiSpecificationSchema,
    temperature: 0.25,
    maxOutputTokens: 12000,
  });

  const returnedMap = new Map(result.sections.map((s) => [s.key, s]));
  const sections: SpecificationSection[] = SPEC_SECTION_BLUEPRINT.map((bp) => {
    const found = returnedMap.get(bp.key);
    if (found) {
      return {
        id: `sec_${bp.key}`,
        key: bp.key,
        title: bp.title,
        order: bp.order,
        content: found.content,
        certainty: found.certainty,
        items: found.items.map((item) => ({
          id: `item_${crypto.randomUUID().slice(0, 8)}`,
          text: item.text,
          certainty: item.certainty,
          note: item.note,
        })),
        unresolvedQuestions: found.unresolvedQuestions,
        isDeletable: bp.order > 4,
      };
    }
    return {
      id: `sec_${bp.key}`,
      key: bp.key,
      title: bp.title,
      order: bp.order,
      content: `${bp.title} has not yet been specified based on the current discovery inputs.`,
      certainty: 'unresolved' as RequirementCertainty,
      items: [],
      unresolvedQuestions: [`Define the details for ${bp.title}.`],
      isDeletable: bp.order > 4,
    };
  });

  // Preserve any extra sections generated if valid
  const metrics = computeSpecMetrics(sections);
  const now = new Date().toISOString();
  const nextVersion = (project.specification?.version ?? 0) + 1;

  return {
    id: crypto.randomUUID(),
    projectId: project.id,
    version: nextVersion,
    projectTitle: result.projectTitle || project.title,
    completenessScore: metrics.completenessScore,
    confirmedCount: metrics.confirmedCount,
    inferredCount: metrics.inferredCount,
    unresolvedCount: metrics.unresolvedCount,
    isApproved: false,
    sections,
    createdAt: now,
    updatedAt: now,
  };
}

export async function refineSpecificationSection(
  project: ProjectRecord,
  section: SpecificationSection,
  instruction?: string
): Promise<SpecificationSection> {
  const context = buildProjectContext(project);

  const otherSectionsSummary = (project.specification?.sections ?? [])
    .filter((s) => s.id !== section.id)
    .map((s) => `- ${s.title}: ${s.content.slice(0, 180)}`)
    .join('\n');

  const prompt = `${context}

Other Specification Sections (for consistency):
${otherSectionsSummary}

Section to Regenerate / Refine:
Title: ${section.title}
Current Content:
"""
${section.content}
"""
Current Items:
${section.items.map((i) => `- [${i.certainty}] ${i.text}`).join('\n') || '(None)'}

User Instruction for Refinement:
"""
${instruction?.trim() || 'Improve clarity, specificity, completeness, and accuracy while keeping certainty tags honest.'}
"""

Return JSON:
{
  "title": "${section.title}",
  "content": "Refined narrative content for this section",
  "certainty": "confirmed" | "inferred" | "unresolved",
  "items": [
    {
      "text": "Specific item",
      "certainty": "confirmed" | "inferred" | "unresolved",
      "note": "Optional rationale"
    }
  ],
  "unresolvedQuestions": ["Open questions if any"]
}`;

  const refined = await generateStructuredJson({
    systemInstruction: SYSTEM_INSTRUCTION,
    prompt,
    schema: aiRefinedSectionSchema,
    temperature: 0.3,
  });

  return {
    ...section,
    title: refined.title || section.title,
    content: refined.content,
    certainty: refined.certainty,
    items: refined.items.map((item) => ({
      id: `item_${crypto.randomUUID().slice(0, 8)}`,
      text: item.text,
      certainty: item.certainty,
      note: item.note,
    })),
    unresolvedQuestions: refined.unresolvedQuestions,
  };
}

