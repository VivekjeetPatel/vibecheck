import { ProjectSpecification } from '../types/domain';

function sanitizeFilename(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'vibecheck-project'
  );
}

export function downloadTextFile(filename: string, content: string, mimeType = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadPromptAsTxt(projectTitle: string, promptContent: string, version?: number): void {
  const base = sanitizeFilename(projectTitle);
  const suffix = version ? `-v${version}` : '';
  downloadTextFile(`${base}-coding-prompt${suffix}.txt`, promptContent, 'text/plain;charset=utf-8');
}

export function downloadPromptAsMarkdown(projectTitle: string, promptContent: string, version?: number): void {
  const base = sanitizeFilename(projectTitle);
  const suffix = version ? `-v${version}` : '';
  downloadTextFile(`${base}-coding-prompt${suffix}.md`, promptContent, 'text/markdown;charset=utf-8');
}

export function specificationToMarkdown(spec: ProjectSpecification): string {
  const header = [
    `# ${spec.projectTitle} — Project Specification`,
    ``,
    `> Version ${spec.version} | Completeness: ${spec.completenessScore}% | Confirmed: ${spec.confirmedCount} | Inferred: ${spec.inferredCount} | Unresolved: ${spec.unresolvedCount}`,
    ``,
  ].join('\n');

  const body = [...spec.sections]
    .sort((a, b) => a.order - b.order)
    .map((s) => {
      const items = s.items.length
        ? '\n\n' +
          s.items
            .map(
              (item) =>
                `- **[${item.certainty.toUpperCase()}]** ${item.text}${item.note ? ` *(${item.note})*` : ''}`
            )
            .join('\n')
        : '';
      const unresolved = s.unresolvedQuestions.length
        ? '\n\n**Open Questions:**\n' +
          s.unresolvedQuestions.map((q) => `- [ ] ${q}`).join('\n')
        : '';
      return `## ${s.order}. ${s.title} \`[${s.certainty.toUpperCase()}]\`\n\n${s.content}${items}${unresolved}`;
    })
    .join('\n\n---\n\n');

  return `${header}\n${body}\n`;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.left = '-9999px';
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    document.body.removeChild(textarea);
  }
}

