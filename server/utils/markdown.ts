export interface NoteMarkdownInput {
  id: string;
  title: string;
  content: string;
  folder?: string;
  tags?: string[];
  createdAt?: string;
  updatedAt?: string;
}

const FOLDER_LABELS: Record<string, string> = {
  philosophy: 'Triết học & Suy ngẫm',
  journal: 'Nhật ký cá nhân',
  reading: 'Đọc sách & Trích dẫn',
  ideas: 'Ý tưởng sáng tạo',
};

export function noteToMarkdown(note: NoteMarkdownInput, versionSuffix?: string): {
  displayName: string;
  markdown: string;
} {
  const rawTitle = (note.title || '').trim() || 'Ghi chú không tiêu đề';
  const displayName = versionSuffix
    ? `${rawTitle.slice(0, 180)} (${versionSuffix})`
    : rawTitle.slice(0, 220);

  const folderLabel = note.folder ? FOLDER_LABELS[note.folder] || note.folder : 'Personal Notes';
  const tagsLine =
    Array.isArray(note.tags) && note.tags.length > 0
      ? note.tags.map((t) => `#${t.trim().replace(/^#/, '')}`).join(', ')
      : 'Không có thẻ';

  const lines = [
    `# ${rawTitle}`,
    '',
    `- **Thư mục:** ${folderLabel}`,
    `- **Thẻ:** ${tagsLine}`,
    `- **Mã ghi chú:** \`${note.id}\``,
    ...(note.updatedAt ? [`- **Cập nhật lúc:** ${note.updatedAt}`] : []),
    '',
    '---',
    '',
    (note.content || '').trim() || '(Ghi chú chưa có nội dung chi tiết)',
    '',
  ];

  return {
    displayName,
    markdown: lines.join('\n'),
  };
}
