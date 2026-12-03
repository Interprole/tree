import { computed, effect, signal } from '@preact/signals';
import { clearExampleBack, currentName, restore, showToast, snapshot } from './state';
import type { Snapshot } from './state';

/**
 * Saving the canvas to a file on disk and opening it again. Where the browser allows writing
 * files (Chrome, Edge), the file stays connected: Ctrl+S writes into it again and it can be kept
 * up to date automatically. Elsewhere the file is downloaded.
 */

const EXT = '.nanotrees';
const FILE_RE = /\.(nanotrees|json|tree|txt)$/i;
const STRIP_EXT_RE = /\.(nanotrees|json|txt|tree)$/i;

interface FileFormat {
  app: 'NanoTrees';
  version: 1;
  savedAt: string;
  canvas: Snapshot;
}

// File System Access API (not in TypeScript's DOM types yet)
type PermissionMode = 'read' | 'readwrite';
type PermissionStateValue = 'granted' | 'denied' | 'prompt';

interface HandleWithPermission {
  queryPermission?: (o?: { mode?: PermissionMode }) => Promise<PermissionStateValue>;
  requestPermission?: (o?: { mode?: PermissionMode }) => Promise<PermissionStateValue>;
}

export type FileHandle = FileSystemFileHandle & HandleWithPermission;

export interface DirHandle extends HandleWithPermission {
  kind: 'directory';
  name: string;
  values(): AsyncIterable<FileHandle | DirHandle>;
  getFileHandle(name: string, options?: { create?: boolean }): Promise<FileHandle>;
}

interface PickerType {
  description: string;
  accept: Record<string, string[]>;
}
type Picker = {
  showSaveFilePicker?: (o: { suggestedName?: string; types?: PickerType[]; startIn?: FileHandle | DirHandle }) => Promise<FileHandle>;
  showOpenFilePicker?: (o: { types?: PickerType[]; multiple?: boolean; startIn?: FileHandle | DirHandle }) => Promise<FileHandle[]>;
  showDirectoryPicker?: (o?: { id?: string; mode?: PermissionMode; startIn?: FileHandle | DirHandle }) => Promise<DirHandle>;
};
const picker = (): Picker => (typeof window === 'undefined' ? {} : (window as unknown as Picker));
const TYPES: PickerType[] = [{ description: 'NanoTrees canvas', accept: { 'application/json': [EXT, '.json'] } }];

export const canWriteFiles = () => typeof picker().showSaveFilePicker === 'function';
export const canPickFolder = () => typeof picker().showDirectoryPicker === 'function';

/** the file the canvas is connected to */
export const fileHandle = signal<FileHandle | null>(null);
/** name of the file last saved or opened */
export const fileName = signal<string | null>(null);
/** the canvas as it is in that file */
const savedJson = signal<string | null>(null);
/** keep writing changes into the connected file */
export const autoSaveFile = signal(false);

export interface FolderTreeItem {
  id: string;
  name: string;
  displayName: string;
  savedAt: number;
  snap: Snapshot;
  kind: 'canvas' | 'code';
  handle?: FileHandle;
  file?: File;
}

/** current folder for browsing saved trees on disk */
export const folderHandle = signal<DirHandle | null>(null);
export const folderName = signal<string | null>(null);
export const folderNeedsPermission = signal(false);
export const folderLoading = signal(false);
export const folderTrees = signal<FolderTreeItem[]>([]);

const current = () => JSON.stringify(snapshot(true));
export const unsaved = computed(() => fileName.value !== null && savedJson.value !== current());

function fileText(): string {
  const data: FileFormat = { app: 'NanoTrees', version: 1, savedAt: new Date().toISOString(), canvas: snapshot(true) };
  return JSON.stringify(data, null, 2) + '\n';
}

function sanitizeFileName(raw: string): string {
  const base = raw.replace(STRIP_EXT_RE, '');
  return (base.replace(/[\\/:*?"<>|]+/g, '-').trim() || 'trees') + EXT;
}

function suggestedName(): string {
  return sanitizeFileName(fileName.value ?? currentName.value ?? 'trees');
}

const isAbort = (e: unknown) => (e as Error)?.name === 'AbortError';

async function write(handle: FileHandle, text: string) {
  const w = await handle.createWritable();
  await w.write(text);
  await w.close();
}

/* ------------------------------------------------------------ IndexedDB handle store */

const DB_NAME = 'nanotrees-fs';
const STORE_NAME = 'handles';
const FOLDER_KEY = 'folder';

function openHandleDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openHandleDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbSet(key: string, value: unknown): Promise<void> {
  const db = await openHandleDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

/* ------------------------------------------------------------ folder browsing */

async function checkPermission(handle: HandleWithPermission, mode: PermissionMode): Promise<PermissionStateValue> {
  if (typeof handle.queryPermission !== 'function') return 'granted';
  try {
    return await handle.queryPermission({ mode });
  } catch {
    return 'prompt';
  }
}

async function askPermission(handle: HandleWithPermission, mode: PermissionMode): Promise<PermissionStateValue> {
  if (typeof handle.requestPermission !== 'function') return 'granted';
  try {
    return await handle.requestPermission({ mode });
  } catch {
    return 'denied';
  }
}

/** Restore the previously selected folder handle on startup (without prompting). */
export async function initSavedFolder(): Promise<void> {
  if (!canPickFolder()) return;
  const saved = await idbGet<DirHandle>(FOLDER_KEY);
  if (!saved || saved.kind !== 'directory') return;
  folderHandle.value = saved;
  folderName.value = saved.name;
  const perm = await checkPermission(saved, 'read');
  if (perm === 'granted') {
    folderNeedsPermission.value = false;
    await refreshFolder();
  } else {
    folderNeedsPermission.value = true;
  }
}

/** Ensure read access to the saved folder (call inside a user click to allow prompting). */
export async function ensureFolderAccess(request = true): Promise<boolean> {
  const h = folderHandle.value;
  if (!h) return false;
  const currentPerm = await checkPermission(h, 'read');
  if (currentPerm === 'granted') {
    folderNeedsPermission.value = false;
    await refreshFolder();
    return true;
  }
  if (!request) {
    folderNeedsPermission.value = true;
    return false;
  }
  let perm = await askPermission(h, 'readwrite');
  if (perm !== 'granted') perm = await askPermission(h, 'read');
  if (perm === 'granted') {
    folderNeedsPermission.value = false;
    await refreshFolder();
    return true;
  }
  folderNeedsPermission.value = true;
  return false;
}

/** Scan all readable NanoTrees files in the current folder handle. */
export async function refreshFolder(): Promise<void> {
  const h = folderHandle.value;
  if (!h) return;
  folderLoading.value = true;
  try {
    const items: FolderTreeItem[] = [];
    for await (const entry of h.values()) {
      if (entry.kind !== 'file' || !FILE_RE.test(entry.name)) continue;
      try {
        const file = await entry.getFile();
        const text = await file.text();
        const parsed = parseFileText(text);
        if (!parsed) continue;
        items.push({
          id: entry.name,
          name: entry.name,
          displayName: entry.name.replace(STRIP_EXT_RE, ''),
          savedAt: file.lastModified || Date.now(),
          snap: parsed.snap,
          kind: parsed.kind,
          handle: entry,
        });
      } catch {
        /* skip unreadable file */
      }
    }
    items.sort((a, b) => b.savedAt - a.savedAt || a.name.localeCompare(b.name));
    folderTrees.value = items;
    folderNeedsPermission.value = false;
  } catch (e) {
    if ((e as Error)?.name === 'NotAllowedError') folderNeedsPermission.value = true;
  } finally {
    folderLoading.value = false;
  }
}

function chooseFolderFallback(): Promise<File[] | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = true;
    input.setAttribute('webkitdirectory', '');
    input.onchange = () => resolve(input.files ? Array.from(input.files) : null);
    input.oncancel = () => resolve(null);
    input.click();
  });
}

/** Pick a folder on disk to browse saved trees from. */
export async function chooseFolder(): Promise<boolean> {
  try {
    const p = picker();
    if (p.showDirectoryPicker) {
      const startIn = folderHandle.value ?? fileHandle.value ?? undefined;
      let h: DirHandle;
      try {
        h = await p.showDirectoryPicker({ id: 'nanotrees-folder', mode: 'readwrite', ...(startIn ? { startIn } : {}) });
      } catch (err) {
        if (isAbort(err)) return false;
        h = await p.showDirectoryPicker();
      }
      folderHandle.value = h;
      folderName.value = h.name;
      folderNeedsPermission.value = false;
      void idbSet(FOLDER_KEY, h);
      await refreshFolder();
      return true;
    }
    const files = await chooseFolderFallback();
    if (!files || !files.length) return false;
    folderLoading.value = true;
    try {
      const rel = (files[0] as File & { webkitRelativePath?: string }).webkitRelativePath ?? '';
      const dirName = rel.split('/')[0] || 'Folder';
      const items: FolderTreeItem[] = [];
      for (const file of files) {
        const path = (file as File & { webkitRelativePath?: string }).webkitRelativePath ?? file.name;
        // top-level files of the selected folder
        if (path.split('/').length > 2) continue;
        if (!FILE_RE.test(file.name)) continue;
        try {
          const text = await file.text();
          const parsed = parseFileText(text);
          if (!parsed) continue;
          items.push({
            id: file.name,
            name: file.name,
            displayName: file.name.replace(STRIP_EXT_RE, ''),
            savedAt: file.lastModified || Date.now(),
            snap: parsed.snap,
            kind: parsed.kind,
            file,
          });
        } catch {
          /* skip unreadable file */
        }
      }
      items.sort((a, b) => b.savedAt - a.savedAt || a.name.localeCompare(b.name));
      folderHandle.value = null;
      folderName.value = dirName;
      folderNeedsPermission.value = false;
      folderTrees.value = items;
      return true;
    } finally {
      folderLoading.value = false;
    }
  } catch (e) {
    if (!isAbort(e)) showToast(`Could not open the folder: ${(e as Error).message ?? e}`);
    return false;
  }
}

/** Open one of the trees listed from the current folder. */
export async function openFolderTree(item: FolderTreeItem): Promise<boolean> {
  if (unsaved.value && !confirm(`${fileName.value} has unsaved changes. Open another file anyway?`)) return false;
  try {
    const file = item.handle ? await item.handle.getFile() : item.file;
    if (!file) return false;
    const ok = await loadFile(file);
    if (!ok) return false;
    fileHandle.value = item.handle && ok === 'canvas' && item.name.endsWith(EXT) ? item.handle : null;
    return true;
  } catch (e) {
    showToast(`Could not open ${item.name}: ${(e as Error).message ?? e}`);
    return false;
  }
}

/** Save the current canvas directly into the selected folder as <name>.nanotrees. */
export async function saveToCurrentFolder(name: string): Promise<boolean> {
  const dir = folderHandle.value;
  if (!dir) return false;
  try {
    let perm = await checkPermission(dir, 'readwrite');
    if (perm !== 'granted') perm = await askPermission(dir, 'readwrite');
    if (perm !== 'granted') {
      showToast(`Write permission was not granted for ${dir.name}.`);
      return false;
    }
    const targetName = sanitizeFileName(name);
    const json = current();
    const h = await dir.getFileHandle(targetName, { create: true });
    await write(h, fileText());
    fileHandle.value = h;
    fileName.value = h.name;
    currentName.value = h.name.replace(STRIP_EXT_RE, '');
    savedJson.value = json;
    showToast(`Saved to ${h.name}`);
    void refreshFolder();
    return true;
  } catch (e) {
    if (!isAbort(e)) showToast(`Could not save the file: ${(e as Error).message ?? e}`);
    return false;
  }
}

/**
 * Temporarily detach the connected file (e.g. when viewing an example) and return a callback
 * that restores the previous file connection when navigating back.
 */
export function detachFileConnection(): () => void {
  const prev = {
    handle: fileHandle.peek(),
    name: fileName.peek(),
    saved: savedJson.peek(),
    auto: autoSaveFile.peek(),
  };
  fileHandle.value = null;
  fileName.value = null;
  savedJson.value = null;
  autoSaveFile.value = false;
  return () => {
    fileHandle.value = prev.handle;
    fileName.value = prev.name;
    savedJson.value = prev.saved;
    autoSaveFile.value = prev.auto;
  };
}

/* ------------------------------------------------------------ single-file save & open */

/** Save to disk: into the connected file, or a new one (saveAs, or nothing connected yet). */
export async function saveToDisk(saveAs = false) {
  const text = fileText();
  const json = current();
  try {
    const p = picker();
    if (p.showSaveFilePicker) {
      let h = fileHandle.value;
      if (!h || saveAs) {
        const startIn = folderHandle.value ?? fileHandle.value ?? undefined;
        try {
          h = await p.showSaveFilePicker({ suggestedName: suggestedName(), types: TYPES, ...(startIn ? { startIn } : {}) });
        } catch (err) {
          if (isAbort(err) || !startIn) throw err;
          h = await p.showSaveFilePicker({ suggestedName: suggestedName(), types: TYPES });
        }
      }
      await write(h, text);
      fileHandle.value = h;
      fileName.value = h.name;
      if (folderHandle.value && !folderNeedsPermission.value) void refreshFolder();
    } else {
      const name = suggestedName();
      download(text, name);
      fileName.value = name;
    }
    savedJson.value = json;
    showToast(`Saved to ${fileName.value}`);
  } catch (e) {
    if (!isAbort(e)) showToast(`Could not save the file: ${(e as Error).message ?? e}`);
  }
}

/** Open a file from disk (a saved canvas, or plain bracket code). */
export async function openFromDisk() {
  if (unsaved.value && !confirm(`${fileName.value} has unsaved changes. Open another file anyway?`)) return;
  try {
    const p = picker();
    if (p.showOpenFilePicker) {
      const types = [...TYPES, { description: 'Bracket code', accept: { 'text/plain': ['.txt', '.tree'] } }];
      const startIn = folderHandle.value ?? fileHandle.value ?? undefined;
      let picked: FileHandle[];
      try {
        picked = await p.showOpenFilePicker({ types, multiple: false, ...(startIn ? { startIn } : {}) });
      } catch (err) {
        if (isAbort(err) || !startIn) throw err;
        picked = await p.showOpenFilePicker({ types, multiple: false });
      }
      const [h] = picked;
      if (!h) return;
      const ok = await loadFile(await h.getFile());
      // only a saved canvas is written back into its file
      fileHandle.value = ok === 'canvas' && h.name.endsWith(EXT) ? h : null;
      return;
    }
    const file = await chooseFile();
    if (file) await loadFile(file);
  } catch (e) {
    if (!isAbort(e)) showToast(`Could not open the file: ${(e as Error).message ?? e}`);
  }
}

function chooseFile(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = `${EXT},.json,.txt,.tree,application/json,text/plain`;
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.oncancel = () => resolve(null);
    input.click();
  });
}

/** Read a file into the canvas. Returns what it was. */
export async function loadFile(file: File): Promise<'canvas' | 'code' | null> {
  const text = await file.text();
  const kind = loadText(text);
  if (!kind) {
    showToast(`${file.name} is not a NanoTrees file or bracket code.`);
    return null;
  }
  clearExampleBack();
  fileHandle.value = null;
  fileName.value = file.name;
  currentName.value = file.name.replace(STRIP_EXT_RE, '');
  savedJson.value = kind === 'canvas' ? current() : null;
  showToast(`Opened ${file.name}`);
  return kind;
}

/** Parse a saved canvas (JSON) or bracket code without mutating the current canvas. */
export function parseFileText(text: string): { kind: 'canvas' | 'code'; snap: Snapshot } | null {
  const t = text.trim();
  if (t.startsWith('{')) {
    try {
      const data = JSON.parse(t) as Partial<FileFormat> & Partial<Snapshot>;
      const snap = data.canvas ?? (typeof data.s === 'string' ? (data as Snapshot) : null);
      if (!snap || typeof snap.s !== 'string') return null;
      return { kind: 'canvas', snap };
    } catch {
      return null;
    }
  }
  if (!t.startsWith('[') && !t.startsWith('%')) return null;
  return { kind: 'code', snap: { s: text } };
}

/** A saved canvas (JSON), or bracket code as a single tree. */
export function loadText(text: string): 'canvas' | 'code' | null {
  const parsed = parseFileText(text);
  if (!parsed) return null;
  restore(parsed.snap);
  return parsed.kind;
}

export function download(data: string, filename: string, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// keep the connected file up to date
let timer: ReturnType<typeof setTimeout> | undefined;
effect(() => {
  const go = autoSaveFile.value && fileHandle.value && unsaved.value;
  clearTimeout(timer);
  if (!go) return;
  timer = setTimeout(async () => {
    const h = fileHandle.peek();
    if (!h) return;
    try {
      const json = current();
      await write(h, fileText());
      savedJson.value = json;
      if (folderHandle.peek() && !folderNeedsPermission.peek()) void refreshFolder();
    } catch (e) {
      autoSaveFile.value = false;
      showToast(`Automatic saving stopped: ${(e as Error).message ?? e}`);
    }
  }, 800);
});
