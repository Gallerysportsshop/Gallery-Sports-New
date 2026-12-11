import { ChangeEvent, useState } from 'react';
import { FileText, Plus, Trash2, Upload } from 'lucide-react';
import {
  PolicyAttachment,
  PolicyPageItem,
  sanitizeDocumentUrl,
} from '../data/policyData';
import { CmsTextField } from './CmsFieldControls';

interface CmsPolicyEditorDrawerProps {
  policy: PolicyPageItem;
  onChange: (nextPolicy: PolicyPageItem) => void;
}

const MAX_DOCUMENT_BYTES = 4 * 1024 * 1024;

function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return 'Document';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function inferFileTypeLabel(fileName: string, mimeType: string): string {
  const ext = fileName.split('.').pop()?.trim().toUpperCase();
  if (ext && ext.length <= 5) return ext;
  if (mimeType.includes('pdf')) return 'PDF';
  if (mimeType.includes('word')) return 'DOC';
  if (mimeType.startsWith('image/')) return 'IMG';
  return 'FILE';
}

export function CmsPolicyEditorDrawer({ policy, onChange }: CmsPolicyEditorDrawerProps) {
  const [uploadError, setUploadError] = useState<string | null>(null);

  const updateAttachment = (
    attId: string,
    patch: Partial<PolicyAttachment>
  ) => {
    onChange({
      ...policy,
      attachments: policy.attachments.map((att) =>
        att.id === attId ? { ...att, ...patch } : att
      ),
    });
  };

  const handleUploadDocument = (attId: string, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_DOCUMENT_BYTES) {
      setUploadError(
        'Document exceeds 4 MB upload limit. Use a smaller PDF or paste a hosted document link.'
      );
      e.target.value = '';
      return;
    }

    setUploadError(null);
    const reader = new FileReader();
    reader.onerror = () => {
      setUploadError('Failed to read the selected document file.');
    };
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const safe = sanitizeDocumentUrl(dataUrl);
      if (!safe) {
        setUploadError('Unsupported document format. Please upload a PDF, Word, text, or image file.');
        return;
      }
      const existing = policy.attachments.find((a) => a.id === attId);
      const nextTitle =
        existing && existing.title && existing.title !== 'New Attached Document'
          ? existing.title
          : file.name.replace(/\.[^.]+$/, '');
      updateAttachment(attId, {
        title: nextTitle,
        fileName: file.name,
        fileType: inferFileTypeLabel(file.name, file.type),
        fileSizeLabel: formatFileSize(file.size),
        url: safe,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleAddAttachment = () => {
    const nextAttachment: PolicyAttachment = {
      id: `doc-${Date.now().toString(36)}`,
      title: 'New Attached Document',
      fileName: 'document.pdf',
      fileType: 'PDF',
      fileSizeLabel: 'Document',
      url: '',
    };
    onChange({
      ...policy,
      attachments: [...policy.attachments, nextAttachment],
    });
  };

  const handleRemoveAttachment = (attId: string) => {
    onChange({
      ...policy,
      attachments: policy.attachments.filter((att) => att.id !== attId),
    });
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <CmsTextField
          label="Footer Link Name"
          value={policy.navLabel}
          onChange={(val) => onChange({ ...policy, navLabel: val })}
        />
        <CmsTextField
          label="Page Eyebrow"
          value={policy.eyebrow}
          placeholder="PAGE"
          onChange={(val) => onChange({ ...policy, eyebrow: val })}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <CmsTextField
          label="Article Page Heading"
          value={policy.title}
          onChange={(val) => onChange({ ...policy, title: val })}
        />
        <CmsTextField
          label="Last Updated Date"
          value={policy.lastUpdated}
          placeholder="10 December 2026"
          onChange={(val) => onChange({ ...policy, lastUpdated: val })}
        />
      </div>

      <CmsTextField
        label="Article Intro / Summary"
        multiline
        value={policy.summary}
        onChange={(val) => onChange({ ...policy, summary: val })}
      />

      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1.5">
          <label
            htmlFor={`policy-article-${policy.id}`}
            className="text-[12px] font-medium text-[#374151]"
          >
            Article Body (Blog Format)
          </label>
          <span className="text-[11px] text-[#6B7280]">
            Use ## Heading, ### Subheading, - Bullet
          </span>
        </div>
        <textarea
          id={`policy-article-${policy.id}`}
          data-testid={`cms-policy-article-${policy.id}`}
          rows={12}
          value={policy.articleContent}
          onChange={(e) => onChange({ ...policy, articleContent: e.target.value })}
          placeholder="Write your policy article here..."
          className="w-full rounded-xl border border-black/[0.1] bg-[#FAFAFB] px-3 py-2.5 text-[13px] leading-[1.6] text-[#111111] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111111]/15"
        />
      </div>

      {/* Document Attachments Section */}
      <div className="pt-3 border-t border-black/[0.08] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[12.5px] font-semibold text-[#111111]">
              Attached Documents (End of Article)
            </p>
            <p className="text-[11px] text-[#6B7280]">
              Upload PDF/DOC/Image or link a downloadable document
            </p>
          </div>
          <button
            type="button"
            data-testid={`cms-policy-add-doc-${policy.id}`}
            onClick={handleAddAttachment}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#111111] hover:bg-[#FFFE54] text-white hover:text-[#111111] text-[11.5px] font-medium transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Document</span>
          </button>
        </div>

        {uploadError && (
          <p role="alert" className="text-[11.5px] font-medium text-red-600">
            {uploadError}
          </p>
        )}

        {policy.attachments.length === 0 ? (
          <div className="rounded-xl border border-dashed border-black/15 p-4 text-center text-[12px] text-[#6B7280]">
            No documents attached yet. Click &ldquo;Add Document&rdquo; to attach a PDF or file at the end of this article.
          </div>
        ) : (
          <div className="space-y-3">
            {policy.attachments.map((att, idx) => (
              <div
                key={att.id}
                className="rounded-xl border border-black/[0.08] bg-[#FAFAFB] p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#111111]">
                    <FileText className="w-3.5 h-3.5 text-[#01233E]" />
                    <span>Attachment #{idx + 1}</span>
                    {att.fileType && (
                      <span className="px-1.5 py-0.5 rounded bg-black/[0.06] text-[10px] font-semibold uppercase">
                        {att.fileType}
                      </span>
                    )}
                  </span>
                  <button
                    type="button"
                    aria-label={`Remove attachment ${att.title || idx + 1}`}
                    onClick={() => handleRemoveAttachment(att.id)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-red-600 hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <CmsTextField
                    label="Document Title"
                    value={att.title}
                    onChange={(val) => updateAttachment(att.id, { title: val })}
                  />
                  <CmsTextField
                    label="File Name (for download)"
                    value={att.fileName}
                    placeholder="policy-document.pdf"
                    onChange={(val) =>
                      updateAttachment(att.id, {
                        fileName: val,
                        fileType: inferFileTypeLabel(val, ''),
                      })
                    }
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-[#FFFE54] border border-black/[0.12] text-[#111111] text-[12px] font-medium transition-colors cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload File</span>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.txt,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/*"
                      onChange={(e) => handleUploadDocument(att.id, e)}
                      className="sr-only"
                    />
                  </label>
                  <span className="text-[11px] text-[#6B7280] truncate max-w-[210px]">
                    {att.url.startsWith('data:')
                      ? `Embedded file ready (${att.fileSizeLabel || att.fileType})`
                      : 'Or paste PDF / Drive link below'}
                  </span>
                </div>

                <input
                  type="text"
                  aria-label={`Attachment ${idx + 1} URL`}
                  value={att.url.startsWith('data:') ? '' : att.url}
                  onChange={(e) =>
                    updateAttachment(att.id, { url: e.target.value })
                  }
                  placeholder={
                    att.url.startsWith('data:')
                      ? 'Uploaded file stored (paste URL here to replace)'
                      : 'https://... or /assets/docs/...'
                  }
                  className="w-full h-8 rounded-md border border-black/[0.08] bg-white px-2.5 text-[12px] text-[#111111] focus:outline-none focus:ring-2 focus:ring-[#111111]/15"
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
