import crypto from 'crypto';
import { generateStructuredJson } from '../lib/gemini.js';
import {
  EDITOR_METADATA,
  GeneratedPrompt,
  ProjectRecord,
  TargetEditor,
} from '../types/domain.js';
import { aiPromptSchema } from '../validation/schemas.js';

const EDITOR_SPECIFIC_GUIDANCE: Record<TargetEditor, string> = {
  antigravity: `Target Environment: Google Antigravity
Tailor the prompt for an agentic engineering workflow:
- Instruct the agent to inspect the workspace first, write a phased implementation plan, and execute step-by-step with verification after each phase.
- Encourage modular architecture, clear file ownership, clean TypeScript interfaces, and concise verification checks.
- Mention handling environment variables cleanly and summarizing changes with clickable file references.`,

  cursor: `Target Environment: Cursor
Tailor the prompt for Cursor Composer / Agent mode:
- Organize implementation into crisp milestones with clear target file boundaries and incremental changes.
- Include explicit "Project Rules & Guardrails" the editor should adhere to across edits (types, validation, naming, error handling, no unused stubs).
- Ask the agent to verify TypeScript compilation and build after major edits.`,

  windsurf: `Target Environment: Windsurf
Tailor the prompt for Windsurf Cascade multi-file flows:
- Clearly define repository structure, shared contracts/types, and data flow between layers so Cascade can edit multiple files coherently.
- Provide ordered build steps with clear acceptance checks after each milestone.`,

  claude_code: `Target Environment: Claude Code
Tailor the prompt for Claude Code terminal agent workflows:
- Be direct, unambiguous, and engineering-dense.
- Explicitly ask the agent to read existing files before editing, keep changes tightly scoped, avoid unrequested features, run build/typecheck/tests, and report concrete verification results.`,

  copilot: `Target Environment: GitHub Copilot
Tailor the prompt for GitHub Copilot Workspace / Agent Mode:
- Break work into crisp, actionable implementation tasks with clear API contracts, component props, and database schemas.
- Include explicit acceptance criteria per module so generated code aligns cleanly across files.`,

  universal: `Target Environment: Universal AI Coding Agent
Write a self-contained, portable, crystal-clear engineering prompt suitable for any modern AI coding editor or autonomous coding agent.`,
};

const REQUIRED_AGENT_RULES = `The generated prompt MUST explicitly instruct the AI coding agent to:
- Understand the project deeply before implementing it.
- Inspect the existing repository before modifying files.
- Prepare an implementation plan before coding.
- Use modular and maintainable architecture.
- Follow established coding conventions.
- Avoid unnecessary dependencies.
- Implement actual working functionality instead of placeholders or mock stubs.
- Validate all inputs cleanly (frontend & backend).
- Handle errors appropriately with user-friendly messages.
- Protect secrets and credentials (never expose API keys in frontend code).
- Write reusable components and clean service modules.
- Test important functionality and verify builds.
- Document environment variables (.env.example) and setup instructions.
- Explain key implementation decisions.
- Avoid implementing unrequested features.`;

const SYSTEM_INSTRUCTION = `You are a world-class staff software engineer and prompt architect inside VibeCheck.
Your task is to convert an approved project specification into a deeply specific, implementation-ready coding prompt for an AI coding editor.

STRICT RULES:
1. NEVER write a generic template prompt. Every section must reference this project's ACTUAL title, problem, users, roles, features, workflows, entities, integrations, security needs, and constraints.
2. Preserve distinction between confirmed requirements and inferred defaults (note any inferred assumptions clearly as sensible defaults rather than hiding them, and list unresolved questions as items to confirm with the user or make configurable).
3. Include ALL 20 required prompt sections in clean Markdown formatting.
4. Make the prompt directly copy-pasteable into the target AI coding editor.
5. Output strictly valid JSON matching the requested schema.`;

function formatSpecificationForPrompt(project: ProjectRecord): string {
  const spec = project.specification;
  if (!spec) {
    return `Project Title: ${project.title}\nInitial Idea: ${project.initialIdea}`;
  }

  const sectionsText = spec.sections
    .sort((a, b) => a.order - b.order)
    .map((s) => {
      const items = s.items.length
        ? s.items
            .map(
              (i) =>
                `  - [${i.certainty.toUpperCase()}] ${i.text}${i.note ? ` (${i.note})` : ''}`
            )
            .join('\n')
        : '';
      const unresolved = s.unresolvedQuestions.length
        ? `\n  Unresolved Questions:\n${s.unresolvedQuestions.map((q) => `    - ${q}`).join('\n')}`
        : '';
      return `### ${s.order}. ${s.title} [Certainty: ${s.certainty.toUpperCase()}]
${s.content}${items ? `\n${items}` : ''}${unresolved}`;
    })
    .join('\n\n');

  return `Project Title: ${spec.projectTitle} (Spec v${spec.version}, Completeness: ${spec.completenessScore}%)
Initial User Idea: "${project.initialIdea}"
Confirmed items: ${spec.confirmedCount} | Inferred items: ${spec.inferredCount} | Unresolved items: ${spec.unresolvedCount}

${sectionsText}`;
}

export async function generateCodingPrompt(
  project: ProjectRecord,
  targetEditor: TargetEditor,
  extraInstructions?: string
): Promise<GeneratedPrompt> {
  if (!project.specification) {
    throw new Error('Cannot generate a coding prompt before a project specification exists.');
  }

  const specContext = formatSpecificationForPrompt(project);
  const editorGuidance = EDITOR_SPECIFIC_GUIDANCE[targetEditor];
  const extraBlock = extraInstructions?.trim()
    ? `\nAdditional User Instructions to Incorporate:\n"""\n${extraInstructions.trim()}\n"""`
    : '';

  const prompt = `${specContext}

${editorGuidance}
${extraBlock}

Generate a comprehensive, implementation-ready Markdown coding prompt containing ALL 20 of these sections, fully tailored to "${project.specification.projectTitle}":
1. Project Identity and Overview
2. Problem Statement
3. Project Objectives
4. Target Users
5. User Roles & Permissions
6. Functional Requirements
7. Non-Functional Requirements
8. Application Workflows & User Journeys
9. Frontend Requirements
10. Backend Requirements
11. Database Architecture Requirements
12. API Architecture Requirements
13. Authentication and Authorization
14. Security Considerations
15. Error Handling Strategy
16. Performance Requirements
17. Scalability Considerations
18. Testing Requirements
19. Deployment Instructions
20. Documentation Requirements

Plus a prominent **Agent Operating Instructions** section that includes all of these rules:
${REQUIRED_AGENT_RULES}

Plus a **Build Sequence / Milestones** section and an **Open Questions / Assumptions** section if any unresolved/inferred requirements remain in the specification.

Return JSON with this exact shape:
{
  "promptContent": "The complete, richly formatted Markdown prompt ready to paste into ${EDITOR_METADATA[targetEditor].label}",
  "notes": "1-2 concise sentences summarizing how this prompt was tailored for ${EDITOR_METADATA[targetEditor].label} and noting any unresolved items."
}`;

  const result = await generateStructuredJson({
    systemInstruction: SYSTEM_INSTRUCTION,
    prompt,
    schema: aiPromptSchema,
    temperature: 0.25,
    maxOutputTokens: 14000,
  });

  const now = new Date().toISOString();
  const nextVersion = (project.prompts[0]?.version ?? 0) + 1;

  return {
    id: crypto.randomUUID(),
    projectId: project.id,
    specificationVersion: project.specification.version,
    targetEditor,
    promptContent: result.promptContent.trim(),
    version: nextVersion,
    notes: result.notes,
    createdAt: now,
    updatedAt: now,
  };
}

export async function improveCodingPrompt(
  project: ProjectRecord,
  currentPrompt: string,
  targetEditor: TargetEditor,
  improvementGoal?: string
): Promise<GeneratedPrompt> {
  const specContext = formatSpecificationForPrompt(project);
  const editorGuidance = EDITOR_SPECIFIC_GUIDANCE[targetEditor];

  const prompt = `You are upgrading an existing AI coding prompt while strictly preserving the original project specification (do NOT invent unrequested features or erase confirmed requirements).

Original Project Specification (Source of Truth):
${specContext}

${editorGuidance}

Current Prompt to Improve:
"""
${currentPrompt}
"""

Specific Improvement Goal:
"""
${improvementGoal?.trim() || 'Make the prompt sharper, more unambiguous, better structured for execution, tighter on database/API contracts, edge cases, error handling, and testing requirements.'}
"""

Return JSON:
{
  "promptContent": "The upgraded, complete Markdown coding prompt",
  "notes": "Concise bullet summary of what was improved compared to the previous version"
}`;

  const result = await generateStructuredJson({
    systemInstruction: SYSTEM_INSTRUCTION,
    prompt,
    schema: aiPromptSchema,
    temperature: 0.25,
    maxOutputTokens: 14000,
  });

  const now = new Date().toISOString();
  const nextVersion = (project.prompts[0]?.version ?? 0) + 1;

  return {
    id: crypto.randomUUID(),
    projectId: project.id,
    specificationVersion: project.specification?.version ?? 1,
    targetEditor,
    promptContent: result.promptContent.trim(),
    version: nextVersion,
    notes: result.notes,
    createdAt: now,
    updatedAt: now,
  };
}

