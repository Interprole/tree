import { GUIDE } from './Guide';
import { useSignal } from '@preact/signals';
import { defaultBuildOptions } from '../core/build';
import { approxMeasure, canvasMeasure } from '../core/measure';
import type { Measure } from '../core/measure';
import { renderSource } from '../core/pipeline';
import type { Scene } from '../core/scene';
import { fontCss, restoreStyle } from '../core/style';
import {
  addDiskFiles,
  canPickFolder,
  chooseFolder,
  diskTrees,
  ensureFolderAccess,
  fileName,
  folderHandle,
  folderLoading,
  folderName,
  folderNeedsPermission,
  folderTrees,
  openFolderTree,
  refreshFolder,
  removeDiskTree,
  saveToCurrentFolder,
} from '../files';
import { t } from '../i18n';
import { primToSvg } from '../render/svg';
import { currentName, deleteTree, mergeBuild, modal, openTree, savedTrees, saveTree } from '../state';
import type { Snapshot } from '../state';
import { Modal } from './controls';
import { IClose, IFolder, IPlus, IRefresh, ISave, ITrash } from './icons';

interface CachedPreview {
  scene: Scene | null;
  primsHtml: string;
}

const previewCache = new Map<string, CachedPreview>();
let previewMeasurer: Measure = approxMeasure;

function getPreviewMeasure(): Measure {
  if (typeof document === 'undefined') return approxMeasure;
  if (previewMeasurer === approxMeasure) previewMeasurer = canvasMeasure((f) => fontCss(f));
  return previewMeasurer;
}

function previewDataFor(snap: Snapshot): CachedPreview {
  const key = JSON.stringify(snap);
  const hit = previewCache.get(key);
  if (hit) return hit;

  let src = snap.s ?? '';
  let buildOpts = mergeBuild(defaultBuildOptions, snap.b);
  let styleOpts = restoreStyle(snap.st);

  if (snap.w?.trees?.length) {
    const active = snap.w.trees.find((e) => e.id === snap.w!.active) ?? snap.w.trees[0];
    const activeSrc = snap.w.sources?.[active.src] ?? snap.s ?? '';
    const chosen = activeSrc.trim()
      ? active
      : snap.w.trees.find((e) => (snap.w?.sources?.[e.src] ?? '').trim()) ?? active;
    src = snap.w.sources?.[chosen.src] ?? snap.s ?? '';
    buildOpts = mergeBuild(defaultBuildOptions, chosen.b ?? snap.b);
    styleOpts = restoreStyle(chosen.st ?? snap.st);
  }

  let result: CachedPreview = { scene: null, primsHtml: '' };
  if (src.trim()) {
    try {
      const rendered = renderSource(src, buildOpts, styleOpts, getPreviewMeasure());
      if (rendered.scene) {
        result = {
          scene: rendered.scene,
          primsHtml: rendered.scene.prims.map(primToSvg).join(''),
        };
      }
    } catch {
      /* ignore preview errors */
    }
  }

  if (previewCache.size > 150) previewCache.clear();
  previewCache.set(key, result);
  return result;
}

function treeCountOf(snap: Snapshot): number {
  if (!snap.w?.trees?.length) return 1;
  return snap.w.trees.filter((tr) => !tr.lexical && !tr.derivation).length || snap.w.trees.length;
}

function TreePreview({ snap }: { snap: Snapshot }) {
  const { scene, primsHtml } = previewDataFor(snap);
  if (!scene) {
    const code = snap.s.replace(/%.*$/gm, '').replace(/\s+/g, ' ').trim();
    return (
      <div class="tree-thumb empty" aria-hidden="true">
        <span>{code ? code.slice(0, 40) : 'Empty'}</span>
      </div>
    );
  }
  const bg = scene.background === 'transparent' ? '#ffffff' : scene.background;
  return (
    <div class="tree-thumb" style={{ background: bg }} aria-hidden="true">
      <svg viewBox={`0 0 ${scene.width} ${scene.height}`} preserveAspectRatio="xMidYMid meet">
        <g dangerouslySetInnerHTML={{ __html: primsHtml }} />
      </svg>
    </div>
  );
}

export function MyTrees() {
  const name = useSignal(currentName.value ?? '');
  const close = () => (modal.value = null);
  const fmt = (ms: number) => new Date(ms).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
  const hasWritableFolder = !!(folderHandle.value && !folderNeedsPermission.value);
  const folderNames = new Set(folderName.value && !folderNeedsPermission.value ? folderTrees.value.map((x) => x.name) : []);
  const extraDiskTrees = diskTrees.value.filter((item) => !folderNames.has(item.name));
  const hasAnySection = !!(folderName.value || extraDiskTrees.length || savedTrees.value.length);

  return (
    <Modal title={t('myTrees')} onClose={close} wide>
      <div class="folder-bar" data-testid="folder-bar">
        <div class="folder-info">
          <IFolder size={16} />
          {folderName.value ? (
            <>
              <strong class="folder-name">{folderName.value}</strong>
              {!folderNeedsPermission.value && !folderLoading.value && (
                <span class="folder-count">{folderTrees.value.length} {folderTrees.value.length === 1 ? 'tree' : 'trees'}</span>
              )}
            </>
          ) : (
            <span class="hint">
              Choose a subfolder for your trees, or use <strong>Add files…</strong> for Downloads / Desktop / Documents.
            </span>
          )}
        </div>
        <div class="folder-actions">
          {folderHandle.value && !folderNeedsPermission.value && (
            <button type="button" class="icon-btn small" title="Refresh folder" aria-label="Refresh folder" onClick={() => void refreshFolder()}>
              <IRefresh size={15} />
            </button>
          )}
          {folderHandle.value && folderNeedsPermission.value && (
            <button type="button" class="btn primary small" onClick={() => void ensureFolderAccess(true)} data-testid="reconnect-folder">
              Open {folderName.value}
            </button>
          )}
          <button
            type="button"
            class="btn small"
            onClick={() => void addDiskFiles()}
            title="Select one or more .nanotrees files from any folder (including Downloads, Desktop, Documents)"
            data-testid="add-files"
          >
            <IPlus size={15} /> Add files…
          </button>
          <button
            type="button"
            class="btn small"
            onClick={() => void chooseFolder()}
            title={canPickFolder() ? 'Choose a folder (note: browsers block root Downloads/Desktop/Documents — use a subfolder)' : 'Choose a folder'}
            data-testid="choose-folder"
          >
            <IFolder size={15} /> Choose folder…
          </button>
        </div>
      </div>

      <form
        class="row"
        onSubmit={(e) => {
          e.preventDefault();
          const target = name.value.trim() || t('untitled');
          if (hasWritableFolder) void saveToCurrentFolder(target);
          else saveTree(target);
        }}
      >
        <input class="grow" placeholder={t('treeName')} value={name.value} onInput={(e) => (name.value = (e.target as HTMLInputElement).value)} aria-label={t('treeName')} />
        <button class="btn primary" type="submit" title={hasWritableFolder ? `Save into ${folderName.value}` : 'Save in this browser'}>
          <ISave size={16} /> {t('saveCurrent')}
        </button>
      </form>

      {folderName.value && (
        <section class="trees-section" data-testid="folder-trees">
          <h4 class="trees-section-title">Folder: {folderName.value}</h4>
          {folderNeedsPermission.value ? (
            <p class="hint">Grant access to <strong>{folderName.value}</strong> above to view its trees, or choose another folder.</p>
          ) : folderLoading.value ? (
            <p class="hint">Reading trees from {folderName.value}…</p>
          ) : folderTrees.value.length === 0 ? (
            <p class="hint">No NanoTrees files found in <strong>{folderName.value}</strong> yet.</p>
          ) : (
            <ul class="tree-list tree-grid">
              {folderTrees.value.map((item) => {
                const count = treeCountOf(item.snap);
                return (
                  <li key={item.id} class={item.name === fileName.value ? 'current' : ''}>
                    <button
                      class="open"
                      onClick={async () => {
                        if (await openFolderTree(item)) close();
                      }}
                    >
                      <TreePreview snap={item.snap} />
                      <div class="tree-meta">
                        <div class="tree-title-row">
                          <strong>{item.displayName}</strong>
                          {count > 1 && <span class="tree-count-badge">{count} trees</span>}
                        </div>
                        <small>{t('savedAt', { date: fmt(item.savedAt) })}</small>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {extraDiskTrees.length > 0 && (
        <section class="trees-section" data-testid="disk-trees">
          <h4 class="trees-section-title">Saved files</h4>
          <ul class="tree-list tree-grid">
            {extraDiskTrees.map((item) => {
              const count = treeCountOf(item.snap);
              return (
                <li key={item.id} class={item.name === fileName.value ? 'current' : ''}>
                  <button
                    class="open"
                    onClick={async () => {
                      if (await openFolderTree(item)) close();
                    }}
                  >
                    <TreePreview snap={item.snap} />
                    <div class="tree-meta">
                      <div class="tree-title-row">
                        <strong>{item.displayName}</strong>
                        {count > 1 && <span class="tree-count-badge">{count} trees</span>}
                      </div>
                      <small>{t('savedAt', { date: fmt(item.savedAt) })}</small>
                    </div>
                  </button>
                  <button
                    class="icon-btn small tree-del"
                    aria-label={`Remove ${item.displayName} from list`}
                    title="Remove from list (keeps the file on disk)"
                    onClick={() => removeDiskTree(item.id)}
                  >
                    <IClose size={14} />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {savedTrees.value.length > 0 && (
        <section class="trees-section" data-testid="browser-trees">
          {(folderName.value || extraDiskTrees.length > 0) && <h4 class="trees-section-title">Saved in this browser</h4>}
          <ul class="tree-list tree-grid">
            {savedTrees.value.map((tr) => {
              const count = treeCountOf(tr.snap);
              return (
                <li key={tr.id} class={tr.name === currentName.value ? 'current' : ''}>
                  <button
                    class="open"
                    onClick={() => {
                      openTree(tr);
                      close();
                    }}
                  >
                    <TreePreview snap={tr.snap} />
                    <div class="tree-meta">
                      <div class="tree-title-row">
                        <strong>{tr.name}</strong>
                        {count > 1 && <span class="tree-count-badge">{count} trees</span>}
                      </div>
                      <code>{tr.snap.s.replace(/%.*$/gm, '').replace(/\s+/g, ' ').trim().slice(0, 80)}</code>
                      <small>{t('savedAt', { date: fmt(tr.savedAt) })}</small>
                    </div>
                  </button>
                  <button class="icon-btn danger tree-del" aria-label={t('delete')} title={t('delete')} onClick={() => confirm(t('confirmDelete', { name: tr.name })) && deleteTree(tr.id)}>
                    <ITrash size={16} />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {!hasAnySection && <p class="hint">{t('noTrees')}</p>}
    </Modal>
  );
}

export function Help() {
  const current = useSignal(GUIDE[0].id);
  const sec = GUIDE.find((g) => g.id === current.value) ?? GUIDE[0];
  return (
    <Modal title="Guide" onClose={() => (modal.value = null)} wide>
      <div class="guide">
        <nav class="guide-nav">
          {GUIDE.map((g) => (
            <button key={g.id} class={g.id === sec.id ? 'on' : ''} onClick={() => (current.value = g.id)}>
              {g.title}
            </button>
          ))}
        </nav>
        <article class="guide-body">
          <h3>{sec.title}</h3>
          {sec.body()}
        </article>
      </div>
    </Modal>
  );
}

const KEYS: [string, string][] = [
  ['Ctrl/⌘ Z', 'Undo'],
  ['Ctrl/⌘ Shift Z, Ctrl Y', 'Redo'],
  ['Ctrl/⌘ S', 'Save to disk (Shift: save as)'],
  ['Ctrl/⌘ O', 'Open from disk'],
  ['Click', 'Select a node (also selects it in the code)'],
  ['Double-click, Enter, F2', 'Rename'],
  ['A', 'Add a daughter'],
  ['S', 'Add a sister'],
  ['P', 'Add a mother'],
  ['Ctrl/⌘ C · X · V', 'Copy, cut, paste a node (V: as a daughter; with nothing selected: a new tree)'],
  ['Ctrl/⌘ Shift V', 'Paste as a sister'],
  ['Ctrl/⌘ D', 'Duplicate the node'],
  ['Delete, Backspace', 'Delete the node or arrow'],
  ['T', 'Triangle on/off'],
  ['M', 'Arrow from the selected node'],
  ['← → ↑ ↓', 'Move between sisters / mother / daughter'],
  ['V · W', 'Tools: select, arrow'],
  ['+ − 0', 'Zoom in / out / fit'],
  ['Shift Alt F', 'Lay out the code (in the code editor)'],
  ['Shift-drag / Alt-drag a node', 'Independent copy / linked copy'],
  ['Double-click an arrow', 'Add a bend point'],
  ['Esc', 'Cancel, deselect'],
  ['?', 'Shortcuts'],
];

function KeysTable() {
  return (
    <table class="keys">
      <tbody>
        {KEYS.map(([k, e]) => (
          <tr key={k}>
            <td>
              {k.split(/(\s+|·|,)/).map((p, i) => (p.trim() && p !== '·' && p !== ',' ? <kbd key={i}>{p}</kbd> : <span key={i}>{p}</span>))}
            </td>
            <td>{e}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Shortcuts() {
  return (
    <Modal title={t('shortcuts')} onClose={() => (modal.value = null)}>
      <KeysTable />
    </Modal>
  );
}
