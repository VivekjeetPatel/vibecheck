import fs from 'fs';
import path from 'path';
import { env } from '../config/env.js';
import { getSupabaseClient } from '../lib/supabase.js';
import {
  DiscoveryQuestion,
  DiscoverySession,
  GeneratedPrompt,
  ProjectRecord,
  ProjectSpecification,
  ProjectSummary,
  QuestionAnswer,
} from '../types/domain.js';

interface LocalStoreData {
  projects: Record<string, ProjectRecord>;
}

const STORE_FILE = path.join(env.dataDir, 'store.json');

function ensureStoreFile(): void {
  if (!fs.existsSync(env.dataDir)) {
    fs.mkdirSync(env.dataDir, { recursive: true });
  }
  if (!fs.existsSync(STORE_FILE)) {
    fs.writeFileSync(STORE_FILE, JSON.stringify({ projects: {} }, null, 2), 'utf-8');
  }
}

function readLocalStore(): LocalStoreData {
  ensureStoreFile();
  try {
    const raw = fs.readFileSync(STORE_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as LocalStoreData;
    return parsed && typeof parsed.projects === 'object' ? parsed : { projects: {} };
  } catch {
    return { projects: {} };
  }
}

function writeLocalStore(data: LocalStoreData): void {
  ensureStoreFile();
  const tmpFile = `${STORE_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpFile, STORE_FILE);
}

function toSummary(p: ProjectRecord): ProjectSummary {
  return {
    id: p.id,
    title: p.title,
    initialIdea: p.initialIdea,
    status: p.status,
    currentStage: p.session.currentStage,
    progress: p.session.progress,
    completenessScore: p.specification?.completenessScore ?? null,
    promptCount: p.prompts.length,
    updatedAt: p.updatedAt,
  };
}

export class ProjectRepository {
  public get storageMode(): 'supabase' | 'local-json' {
    return env.isSupabaseConfigured ? 'supabase' : 'local-json';
  }

  public async list(): Promise<ProjectSummary[]> {
    const supabase = getSupabaseClient();
    if (!supabase) {
      const store = readLocalStore();
      return Object.values(store.projects)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .map(toSummary);
    }

    const { data: projects, error } = await supabase
      .from('projects')
      .select(
        `
        id,
        title,
        initial_idea,
        status,
        updated_at,
        discovery_sessions ( current_stage, progress ),
        project_specifications ( completeness_score, version ),
        generated_prompts ( id )
      `
      )
      .order('updated_at', { ascending: false });

    if (error) {
      throw new Error(`Supabase list error: ${error.message}`);
    }

    return (projects ?? []).map((row: Record<string, unknown>) => {
      const sessionRel = Array.isArray(row.discovery_sessions)
        ? (row.discovery_sessions[0] as Record<string, unknown> | undefined)
        : (row.discovery_sessions as Record<string, unknown> | undefined);
      const specs = Array.isArray(row.project_specifications)
        ? (row.project_specifications as Array<Record<string, unknown>>)
        : [];
      const latestSpec = specs.sort(
        (a, b) => Number(b.version ?? 0) - Number(a.version ?? 0)
      )[0];
      const prompts = Array.isArray(row.generated_prompts) ? row.generated_prompts : [];

      return {
        id: String(row.id),
        title: String(row.title),
        initialIdea: String(row.initial_idea),
        status: row.status as ProjectSummary['status'],
        currentStage: (sessionRel?.current_stage as ProjectSummary['currentStage']) ?? 'idea',
        progress: Number(sessionRel?.progress ?? 0),
        completenessScore:
          latestSpec?.completeness_score !== undefined
            ? Number(latestSpec.completeness_score)
            : null,
        promptCount: prompts.length,
        updatedAt: String(row.updated_at),
      };
    });
  }

  public async getById(id: string): Promise<ProjectRecord | null> {
    const supabase = getSupabaseClient();
    if (!supabase) {
      const store = readLocalStore();
      return store.projects[id] ?? null;
    }

    const { data: p, error } = await supabase
      .from('projects')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) {
      throw new Error(`Supabase getById error: ${error.message}`);
    }
    if (!p) return null;

    const [sessionRes, questionsRes, answersRes, specsRes, promptsRes] =
      await Promise.all([
        supabase
          .from('discovery_sessions')
          .select('*')
          .eq('project_id', id)
          .maybeSingle(),
        supabase
          .from('questions')
          .select('*')
          .eq('project_id', id)
          .order('sort_order', { ascending: true }),
        supabase.from('answers').select('*').eq('project_id', id),
        supabase
          .from('project_specifications')
          .select('*')
          .eq('project_id', id)
          .order('version', { ascending: false })
          .limit(1),
        supabase
          .from('generated_prompts')
          .select('*')
          .eq('project_id', id)
          .order('version', { ascending: false }),
      ]);

    const s = sessionRes.data;
    const session: DiscoverySession = s
      ? {
          id: String(s.id),
          projectId: String(s.project_id),
          currentStage: s.current_stage,
          progress: Number(s.progress ?? 0),
          dimensionStatuses: s.dimension_statuses ?? {},
          missingDimensions: s.missing_dimensions ?? [],
          contradictions: s.contradictions ?? [],
          isComplete: Boolean(s.is_complete),
          createdAt: String(s.created_at),
          updatedAt: String(s.updated_at),
        }
      : {
          id: id,
          projectId: id,
          currentStage: 'discovery',
          progress: 0,
          dimensionStatuses: {},
          missingDimensions: [],
          contradictions: [],
          isComplete: false,
          createdAt: String(p.created_at),
          updatedAt: String(p.updated_at),
        };

    const questions: DiscoveryQuestion[] = (questionsRes.data ?? []).map((q) => ({
      id: String(q.id),
      projectId: String(q.project_id),
      question: String(q.question),
      category: q.category,
      questionType: q.question_type,
      whyItMatters: String(q.why_it_matters ?? ''),
      suggestedAnswers: Array.isArray(q.suggested_answers) ? q.suggested_answers : [],
      isRequired: Boolean(q.is_required),
      isFollowUp: Boolean(q.is_follow_up),
      parentQuestionId: q.parent_question_id ?? null,
      sortOrder: Number(q.sort_order ?? 0),
      skipped: Boolean(q.skipped),
      createdAt: String(q.created_at),
    }));

    const answers: QuestionAnswer[] = (answersRes.data ?? []).map((a) => ({
      id: String(a.id),
      questionId: String(a.question_id),
      projectId: String(a.project_id),
      answer: String(a.answer),
      evaluation: a.evaluation_json ?? null,
      createdAt: String(a.created_at),
      updatedAt: String(a.updated_at),
    }));

    const specRow = specsRes.data?.[0];
    const specification: ProjectSpecification | null = specRow
      ? ({
          ...(specRow.specification_json as ProjectSpecification),
          id: String(specRow.id),
          projectId: String(specRow.project_id),
          completenessScore: Number(specRow.completeness_score ?? 0),
          isApproved: Boolean(specRow.is_approved),
          version: Number(specRow.version ?? 1),
          createdAt: String(specRow.created_at),
          updatedAt: String(specRow.updated_at),
        } as ProjectSpecification)
      : null;

    const prompts: GeneratedPrompt[] = (promptsRes.data ?? []).map((pr) => ({
      id: String(pr.id),
      projectId: String(pr.project_id),
      specificationVersion: Number(pr.specification_version ?? 1),
      targetEditor: pr.target_editor,
      promptContent: String(pr.prompt_content),
      version: Number(pr.version ?? 1),
      notes: pr.notes ?? undefined,
      createdAt: String(pr.created_at),
      updatedAt: String(pr.updated_at),
    }));

    return {
      id: String(p.id),
      title: String(p.title),
      initialIdea: String(p.initial_idea),
      summary: String(p.summary ?? ''),
      status: p.status,
      analysis: p.analysis_json ?? null,
      session,
      questions,
      answers,
      specification,
      prompts,
      createdAt: String(p.created_at),
      updatedAt: String(p.updated_at),
    };
  }

  public async save(project: ProjectRecord): Promise<ProjectRecord> {
    const now = new Date().toISOString();
    const updated: ProjectRecord = { ...project, updatedAt: now };

    const supabase = getSupabaseClient();
    if (!supabase) {
      const store = readLocalStore();
      store.projects[updated.id] = updated;
      writeLocalStore(store);
      return updated;
    }

    const { error: projErr } = await supabase.from('projects').upsert({
      id: updated.id,
      title: updated.title,
      initial_idea: updated.initialIdea,
      summary: updated.summary,
      status: updated.status,
      analysis_json: updated.analysis,
      created_at: updated.createdAt,
      updated_at: updated.updatedAt,
    });
    if (projErr) {
      throw new Error(`Supabase save project error: ${projErr.message}`);
    }

    const { error: sessErr } = await supabase.from('discovery_sessions').upsert(
      {
        id: updated.session.id,
        project_id: updated.id,
        current_stage: updated.session.currentStage,
        progress: updated.session.progress,
        dimension_statuses: updated.session.dimensionStatuses,
        missing_dimensions: updated.session.missingDimensions,
        contradictions: updated.session.contradictions,
        is_complete: updated.session.isComplete,
        created_at: updated.session.createdAt,
        updated_at: now,
      },
      { onConflict: 'project_id' }
    );
    if (sessErr) {
      throw new Error(`Supabase save session error: ${sessErr.message}`);
    }

    if (updated.questions.length > 0) {
      const { error: qErr } = await supabase.from('questions').upsert(
        updated.questions.map((q) => ({
          id: q.id,
          project_id: updated.id,
          question: q.question,
          category: q.category,
          question_type: q.questionType,
          why_it_matters: q.whyItMatters,
          suggested_answers: q.suggestedAnswers,
          is_required: q.isRequired,
          is_follow_up: q.isFollowUp,
          parent_question_id: q.parentQuestionId ?? null,
          sort_order: q.sortOrder,
          skipped: Boolean(q.skipped),
          created_at: q.createdAt,
        }))
      );
      if (qErr) {
        throw new Error(`Supabase save questions error: ${qErr.message}`);
      }
    }

    if (updated.answers.length > 0) {
      const { error: aErr } = await supabase.from('answers').upsert(
        updated.answers.map((a) => ({
          id: a.id,
          question_id: a.questionId,
          project_id: updated.id,
          answer: a.answer,
          evaluation_json: a.evaluation ?? null,
          created_at: a.createdAt,
          updated_at: a.updatedAt,
        })),
        { onConflict: 'project_id,question_id' }
      );
      if (aErr) {
        throw new Error(`Supabase save answers error: ${aErr.message}`);
      }
    }

    if (updated.specification) {
      const { error: sErr } = await supabase
        .from('project_specifications')
        .upsert({
          id: updated.specification.id,
          project_id: updated.id,
          specification_json: updated.specification,
          completeness_score: updated.specification.completenessScore,
          is_approved: updated.specification.isApproved,
          version: updated.specification.version,
          created_at: updated.specification.createdAt,
          updated_at: now,
        });
      if (sErr) {
        throw new Error(`Supabase save specification error: ${sErr.message}`);
      }
    }

    if (updated.prompts.length > 0) {
      const { error: prErr } = await supabase.from('generated_prompts').upsert(
        updated.prompts.map((pr) => ({
          id: pr.id,
          project_id: updated.id,
          specification_version: pr.specificationVersion,
          target_editor: pr.targetEditor,
          prompt_content: pr.promptContent,
          version: pr.version,
          notes: pr.notes ?? null,
          created_at: pr.createdAt,
          updated_at: pr.updatedAt,
        }))
      );
      if (prErr) {
        throw new Error(`Supabase save prompts error: ${prErr.message}`);
      }
    }

    return updated;
  }

  public async delete(id: string): Promise<boolean> {
    const supabase = getSupabaseClient();
    if (!supabase) {
      const store = readLocalStore();
      if (!store.projects[id]) return false;
      delete store.projects[id];
      writeLocalStore(store);
      return true;
    }

    const { error } = await supabase.from('projects').delete().eq('id', id);
    if (error) {
      throw new Error(`Supabase delete error: ${error.message}`);
    }
    return true;
  }
}

export const projectRepository = new ProjectRepository();

