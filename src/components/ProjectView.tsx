'use client';

import React, { useEffect, useRef, useState } from 'react';
import { FileText, Folder, Loader2, MessageSquare, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { Project } from '@/types';
import { formatBytes, MAX_FILE_BYTES, uploadFile } from '@/utils/attachments';

// Projects read the text of their files, so only files the backend can turn into text
export const PROJECT_FILE_ACCEPT = [
  '.docx', '.xlsx', '.pptx', '.txt', '.md', '.csv', '.tsv', '.json', '.xml', '.html', '.log', '.yaml', '.yml', '.sql',
  '.js', '.jsx', '.ts', '.tsx', '.py', '.java', '.c', '.cpp', '.cs', '.go', '.rs', '.rb', '.php', '.css',
].join(',');
const MAX_NAME = 80;
const MAX_INSTRUCTIONS = 8000;

interface ProjectFile {
  id: string;
  name: string;
  kind: string;
  size: number;
}

interface ProjectChat {
  id: string;
  title: string;
  updatedAt: string;
  messages?: { content: string }[];
}

interface ProjectDetails extends Project {
  files: ProjectFile[];
  conversations: ProjectChat[];
}

async function readJson(res: Response) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || 'Something went wrong. Please try again.');
  return data;
}

interface ProjectOverviewProps {
  projectId: string;
  // Changes when chats are added / moved, so the list reloads
  refreshKey?: number;
  onOpenChat: (id: string) => void;
  onChanged: (project: Partial<Project> & { id: string }) => void;
  onDeleted: (id: string) => void;
}

/**
 * The page of a project, shown above the message box (like ChatGPT / Claude): its name, the
 * instructions Leo follows in every chat of the project, its files, and its chats.
 * Typing in the box below starts a new chat inside the project.
 */
export const ProjectOverview: React.FC<ProjectOverviewProps> = ({ projectId, refreshKey, onOpenChat, onChanged, onDeleted }) => {
  const [project, setProject] = useState<ProjectDetails | null>(null);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [instructions, setInstructions] = useState('');
  const [savingInstructions, setSavingInstructions] = useState(false);
  const [savedNote, setSavedNote] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [uploading, setUploading] = useState<string[]>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Unsaved instructions are kept when the page refreshes (a chat was added or moved)
  const instructionsTouchedRef = useRef(false);

  // Mounted per project (keyed by its id); reloads quietly when refreshKey changes
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/projects/${encodeURIComponent(projectId)}`, { cache: 'no-store' })
      .then(readJson)
      .then((data: ProjectDetails) => {
        if (cancelled) return;
        setProject(data);
        if (!instructionsTouchedRef.current) setInstructions(data.instructions ?? '');
        setLoadError('');
      })
      .catch((err: Error) => {
        if (!cancelled) setLoadError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [projectId, refreshKey]);

  if (loadError && !project) {
    return <p className="py-16 text-center text-sm text-gray-500 dark:text-zinc-400">{loadError}</p>;
  }
  if (!project) {
    return (
      <div className="max-w-2xl mx-auto py-10 space-y-4 animate-pulse" aria-busy="true" aria-label="Loading project">
        <div className="h-7 w-1/3 rounded bg-gray-100 dark:bg-zinc-800" />
        <div className="h-24 rounded-2xl bg-gray-100 dark:bg-zinc-800" />
        <div className="h-24 rounded-2xl bg-gray-100 dark:bg-zinc-800" />
      </div>
    );
  }

  const instructionsChanged = instructions.trim() !== (project.instructions ?? '').trim();

  const saveInstructions = async () => {
    setSavingInstructions(true);
    setError('');
    try {
      const saved: Project = await readJson(
        await fetch(`/api/projects/${encodeURIComponent(project.id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ instructions: instructions.trim() }),
        }),
      );
      instructionsTouchedRef.current = false;
      setProject((p) => (p ? { ...p, instructions: saved.instructions } : p));
      onChanged({ id: project.id, instructions: saved.instructions });
      setSavedNote(true);
      setTimeout(() => setSavedNote(false), 2000);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSavingInstructions(false);
    }
  };

  const finishRename = async (save: boolean) => {
    setIsRenaming(false);
    const name = nameDraft.trim().slice(0, MAX_NAME);
    if (!save || !name || name === project.name) return;
    const old = project.name;
    setProject((p) => (p ? { ...p, name } : p));
    onChanged({ id: project.id, name });
    try {
      await readJson(
        await fetch(`/api/projects/${encodeURIComponent(project.id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name }),
        }),
      );
    } catch (err) {
      setProject((p) => (p ? { ...p, name: old } : p));
      onChanged({ id: project.id, name: old });
      setError((err as Error).message);
    }
  };

  const addFiles = async (list: FileList | null) => {
    const files = Array.from(list ?? []);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setError('');
    for (const file of files) {
      if (file.size > MAX_FILE_BYTES) {
        setError(`"${file.name}" is too big. The limit is 10 MB.`);
        continue;
      }
      setUploading((u) => [...u, file.name]);
      let uploadedId: string | undefined;
      try {
        const uploaded = await uploadFile(file);
        uploadedId = uploaded.id;
        const added: ProjectFile = await readJson(
          await fetch(`/api/projects/${encodeURIComponent(project.id)}/files`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ attachmentId: uploaded.id }),
          }),
        );
        setProject((p) => (p ? { ...p, files: [...p.files, added] } : p));
        onChanged({ id: project.id, fileCount: (project.files.length || 0) + 1 });
      } catch (err) {
        setError((err as Error).message);
        // Not added to the project: don't leave the upload behind
        if (uploadedId) void fetch(`/api/uploads/${encodeURIComponent(uploadedId)}`, { method: 'DELETE' }).catch(() => undefined);
      } finally {
        setUploading((u) => u.filter((n) => n !== file.name));
      }
    }
  };

  const removeFile = async (fileId: string) => {
    const previous = project.files;
    setProject((p) => (p ? { ...p, files: p.files.filter((f) => f.id !== fileId) } : p));
    try {
      await readJson(
        await fetch(`/api/projects/${encodeURIComponent(project.id)}/files/${encodeURIComponent(fileId)}`, { method: 'DELETE' }),
      );
      onChanged({ id: project.id, fileCount: previous.length - 1 });
    } catch (err) {
      setProject((p) => (p ? { ...p, files: previous } : p));
      setError((err as Error).message);
    }
  };

  const deleteProject = async () => {
    setConfirmDelete(false);
    try {
      await readJson(await fetch(`/api/projects/${encodeURIComponent(project.id)}`, { method: 'DELETE' }));
      onDeleted(project.id);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="max-w-2xl mx-auto w-full py-6 sm:py-10 space-y-5 text-left animate-in fade-in duration-200">
      {/* Name */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
          <Folder className="w-5 h-5" />
        </div>
        {isRenaming ? (
          <input
            autoFocus
            value={nameDraft}
            maxLength={MAX_NAME}
            aria-label="Project name"
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => setNameDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void finishRename(true);
              if (e.key === 'Escape') void finishRename(false);
            }}
            onBlur={() => void finishRename(true)}
            className="flex-1 min-w-0 px-2 py-1 rounded-lg bg-white dark:bg-zinc-900 border border-orange-500 text-xl font-semibold text-gray-900 dark:text-zinc-50 focus:outline-hidden"
          />
        ) : (
          <h1 className="flex-1 min-w-0 truncate text-xl sm:text-2xl font-semibold tracking-tight text-gray-900 dark:text-zinc-50">{project.name}</h1>
        )}
        <button
          onClick={() => {
            setNameDraft(project.name);
            setIsRenaming(true);
          }}
          title="Rename project"
          aria-label="Rename project"
          className="p-2 rounded-lg text-gray-500 hover:text-gray-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors"
        >
          <Pencil className="w-4 h-4" />
        </button>
        <button
          onClick={() => setConfirmDelete(true)}
          title="Delete project"
          aria-label="Delete project"
          className="p-2 rounded-lg text-gray-500 hover:text-rose-600 dark:text-zinc-400 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
      <p className="text-sm text-gray-500 dark:text-zinc-400 -mt-2">
        Type in the box below to start a new chat in this project. Leo follows the instructions and reads the files here in every chat of this project.
      </p>

      {confirmDelete && (
        <div className="p-3.5 rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-sm">
          <p className="text-rose-700 dark:text-rose-300">
            Delete &quot;{project.name}&quot; and its files? Its {project.conversations.length === 1 ? 'chat' : 'chats'} won&apos;t be deleted: they move back to your chat list.
          </p>
          <div className="mt-2.5 flex gap-2">
            <button onClick={deleteProject} className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold">
              Delete project
            </button>
            <button
              onClick={() => setConfirmDelete(false)}
              className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-zinc-700 text-xs font-medium text-gray-700 dark:text-zinc-300"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="flex items-start justify-between gap-3 p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 text-sm text-amber-800 dark:text-amber-300">
          <span>{error}</span>
          <button onClick={() => setError('')} aria-label="Dismiss" className="shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Instructions */}
      <section className="p-4 rounded-2xl border border-gray-200/80 dark:border-zinc-800 bg-gray-50/60 dark:bg-zinc-900/40">
        <h2 className="text-sm font-semibold text-gray-900 dark:text-zinc-100">Instructions</h2>
        <p className="mt-0.5 text-xs text-gray-500 dark:text-zinc-400">How Leo should answer in this project, e.g. &quot;Always reply in Hindi&quot; or &quot;You are helping me run my bakery&quot;.</p>
        <textarea
          value={instructions}
          maxLength={MAX_INSTRUCTIONS}
          onChange={(e) => {
            instructionsTouchedRef.current = true;
            setInstructions(e.target.value);
          }}
          rows={4}
          placeholder="Add instructions for Leo…"
          aria-label="Project instructions"
          className="mt-2.5 w-full resize-y rounded-xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 focus:border-orange-500 dark:focus:border-orange-500 px-3 py-2 text-sm text-gray-900 dark:text-zinc-100 placeholder-gray-400 dark:placeholder-zinc-500 focus:outline-hidden"
        />
        <div className="mt-2 flex items-center justify-end gap-3">
          {savedNote && <span className="text-xs text-emerald-600 dark:text-emerald-400">Saved</span>}
          <span className="text-[11px] text-gray-400 dark:text-zinc-500">
            {instructions.length}/{MAX_INSTRUCTIONS}
          </span>
          <button
            onClick={saveInstructions}
            disabled={!instructionsChanged || savingInstructions}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 disabled:opacity-40 transition-opacity"
          >
            {savingInstructions ? 'Saving…' : 'Save'}
          </button>
        </div>
      </section>

      {/* Files */}
      <section className="p-4 rounded-2xl border border-gray-200/80 dark:border-zinc-800 bg-gray-50/60 dark:bg-zinc-900/40">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-gray-900 dark:text-zinc-100">Files</h2>
            <p className="mt-0.5 text-xs text-gray-500 dark:text-zinc-400">Leo reads these in every chat of this project. Word, Excel, PowerPoint, text, CSV and code files.</p>
          </div>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-gray-200 dark:border-zinc-700 text-gray-800 dark:text-zinc-200 hover:bg-gray-100 dark:hover:bg-zinc-800"
          >
            <Plus className="w-3.5 h-3.5" />
            Add files
          </button>
          <input ref={fileInputRef} type="file" multiple accept={PROJECT_FILE_ACCEPT} className="hidden" onChange={(e) => void addFiles(e.target.files)} />
        </div>
        {project.files.length > 0 || uploading.length > 0 ? (
          <ul className="mt-3 space-y-1.5">
            {project.files.map((f) => (
              <li key={f.id} className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-gray-200/80 dark:border-zinc-800 text-sm">
                <FileText className="w-4 h-4 text-gray-400 dark:text-zinc-500 shrink-0" />
                <span className="flex-1 min-w-0 truncate text-gray-900 dark:text-zinc-100">{f.name}</span>
                <span className="shrink-0 text-[11px] text-gray-400 dark:text-zinc-500">{formatBytes(f.size)}</span>
                <button
                  onClick={() => void removeFile(f.id)}
                  title={`Remove ${f.name}`}
                  aria-label={`Remove ${f.name}`}
                  className="shrink-0 p-1 rounded-md text-gray-400 hover:text-rose-600 dark:text-zinc-500 dark:hover:text-rose-400"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </li>
            ))}
            {uploading.map((name) => (
              <li key={`up-${name}`} className="flex items-center gap-2.5 px-3 py-2 rounded-xl border border-dashed border-gray-200 dark:border-zinc-700 text-sm text-gray-500 dark:text-zinc-400">
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span className="truncate">{name}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-xs text-gray-400 dark:text-zinc-500">No files yet.</p>
        )}
      </section>

      {/* Chats */}
      <section>
        <h2 className="px-1 mb-1.5 text-xs font-semibold text-gray-500 dark:text-zinc-400">
          {project.conversations.length ? `Chats in this project (${project.conversations.length})` : 'No chats in this project yet'}
        </h2>
        <div className="space-y-1">
          {project.conversations.map((c) => (
            <button
              key={c.id}
              onClick={() => onOpenChat(c.id)}
              className="w-full flex items-start gap-2.5 px-3 py-2.5 rounded-xl text-left hover:bg-gray-100 dark:hover:bg-zinc-800/60 transition-colors"
            >
              <MessageSquare className="w-4 h-4 mt-0.5 text-gray-400 dark:text-zinc-500 shrink-0" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-gray-900 dark:text-zinc-100">{c.title}</span>
                {c.messages?.[0]?.content && (
                  <span className="block truncate text-xs text-gray-500 dark:text-zinc-400">{c.messages[0].content.slice(0, 120)}</span>
                )}
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};

interface NewProjectModalProps {
  onClose: () => void;
  onCreated: (project: Project) => void;
}

/** "New project": a name and, optionally, instructions. Rendered only while open, so it starts empty. */
export const NewProjectModal: React.FC<NewProjectModalProps> = ({ onClose, onCreated }) => {
  const [name, setName] = useState('');
  const [instructions, setInstructions] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    setError('');
    try {
      const project: Project = await readJson(
        await fetch('/api/projects', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: name.trim(), ...(instructions.trim() ? { instructions: instructions.trim() } : {}) }),
        }),
      );
      onCreated({ ...project, chatCount: 0, fileCount: 0 });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 animate-in fade-in duration-150" onClick={onClose}>
      <form
        onSubmit={create}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-project-title"
        className="w-full max-w-md rounded-2xl bg-white dark:bg-[#1f1f23] border border-gray-200 dark:border-zinc-700/80 shadow-2xl p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 id="new-project-title" className="text-base font-semibold text-gray-900 dark:text-zinc-100">
            New project
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1 rounded-md text-gray-400 hover:text-gray-800 dark:hover:text-zinc-200">
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-xs text-gray-500 dark:text-zinc-400">
          Keep related chats together. Leo follows the project&apos;s instructions and reads its files in every chat inside it.
        </p>
        <label className="block">
          <span className="text-xs font-medium text-gray-700 dark:text-zinc-300">Name</span>
          <input
            autoFocus
            value={name}
            maxLength={MAX_NAME}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Bharat Times launch"
            className="mt-1 w-full rounded-xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 focus:border-orange-500 px-3 py-2 text-sm text-gray-900 dark:text-zinc-100 placeholder-gray-400 dark:placeholder-zinc-500 focus:outline-hidden"
          />
        </label>
        <label className="block">
          <span className="text-xs font-medium text-gray-700 dark:text-zinc-300">Instructions (optional)</span>
          <textarea
            value={instructions}
            maxLength={MAX_INSTRUCTIONS}
            onChange={(e) => setInstructions(e.target.value)}
            rows={3}
            placeholder="How should Leo answer in this project?"
            className="mt-1 w-full resize-y rounded-xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 focus:border-orange-500 px-3 py-2 text-sm text-gray-900 dark:text-zinc-100 placeholder-gray-400 dark:placeholder-zinc-500 focus:outline-hidden"
          />
        </label>
        {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3.5 py-2 rounded-xl text-sm font-medium text-gray-700 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-zinc-800">
            Cancel
          </button>
          <button
            type="submit"
            disabled={!name.trim() || saving}
            className="px-3.5 py-2 rounded-xl text-sm font-semibold bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 disabled:opacity-40"
          >
            {saving ? 'Creating…' : 'Create project'}
          </button>
        </div>
      </form>
    </div>
  );
};
