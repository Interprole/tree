import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

async function showCode(page: Page) {
  if (!(await page.locator('.cm-content').isVisible())) {
    await page.getByRole('button', { name: 'Fit to window', exact: true }).click();
    const paper = page.locator('.active-sheet .paper');
    const box = (await paper.boundingBox())!;
    await paper.click({ position: { x: box.width / 2, y: box.height - 5 } });
  }
}

async function setCode(page: Page, text: string) {
  await showCode(page);
  const ed = page.locator('.cm-content');
  await ed.click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('Delete');
  await page.keyboard.insertText(text);
  await page.waitForTimeout(150);
}

const code = async (page: Page) => (await page.locator('.cm-line').allTextContents()).join('\n');

test('Saves button label, conditional Save As, Ctrl+Shift+S before save, and Keep up to date under Save', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.clear();
    const files: Record<string, string> = {};
    const w = window as unknown as Record<string, unknown>;
    w.__files = files;
    w.showSaveFilePicker = async (o: { suggestedName?: string }) => {
      const name = o.suggestedName ?? 'trees.nanotrees';
      return {
        kind: 'file',
        name,
        createWritable: async () => ({
          write: async (t: string) => {
            files[name] = t;
          },
          close: async () => undefined,
        }),
      };
    };
  });

  await page.setViewportSize({ width: 1050, height: 800 });
  await page.goto('./');

  // Saves word is clearly visible even at narrower desktop widths
  const fileBtn = page.getByTestId('file-menu');
  await expect(fileBtn).toContainText('Saves');
  await expect(fileBtn.locator('.file-label')).toBeVisible();

  // Before saving: Save to disk (Ctrl S) is shown, Save as… (Ctrl Shift S) is NOT shown
  await fileBtn.click();
  const pop = page.locator('.file-pop');
  await expect(pop.getByRole('menuitem', { name: /Save to disk/ })).toBeVisible();
  await expect(pop.getByRole('menuitem', { name: /Save as/ })).toHaveCount(0);
  await expect(pop.locator('.menu-toggle')).toHaveCount(0);
  await page.keyboard.press('Escape');

  // Pressing Ctrl+Shift+S before any save still saves just like Ctrl+S
  await setCode(page, '[S [NP Anna] [VP sings]]');
  await page.keyboard.press('ControlOrMeta+Shift+s');
  const files = () => page.evaluate(() => (window as unknown as { __files: Record<string, string> }).__files);
  await expect.poll(async () => Object.keys(await files())).toEqual(['trees.nanotrees']);

  // After saving: both Save to disk and Save as… are shown, and Keep up to date is under Save (before Open)
  await fileBtn.click();
  await expect(pop.getByRole('menuitem', { name: /Save to disk/ })).toBeVisible();
  await expect(pop.getByRole('menuitem', { name: /Save as/ })).toBeVisible();
  await expect(pop.locator('.menu-toggle')).toBeVisible();

  const order = await pop.evaluate((el) =>
    Array.from(el.children).map((child) => child.querySelector('strong')?.textContent?.trim() ?? ''),
  );
  const saveIdx = order.findIndex((s) => s.startsWith('Save to disk'));
  const keepIdx = order.findIndex((s) => s.startsWith('Keep '));
  const saveAsIdx = order.findIndex((s) => s.startsWith('Save as'));
  const openIdx = order.findIndex((s) => s.startsWith('Open from disk'));
  expect(saveIdx).toBeGreaterThanOrEqual(0);
  expect(keepIdx).toBeGreaterThan(saveIdx);
  expect(keepIdx).toBeLessThan(openIdx);
  expect(saveAsIdx).toBeLessThan(openIdx);
});

test('My trees shows trees from current folder with previews and keeps Choose folder available', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.clear();
    const w = window as unknown as Record<string, unknown>;
    const makeFile = (name: string, text: string, lastModified: number) => ({
      kind: 'file',
      name,
      getFile: async () => new File([text], name, { type: 'application/json', lastModified }),
      createWritable: async () => ({ write: async () => undefined, close: async () => undefined }),
    });
    const folderA = {
      kind: 'directory',
      name: 'SyntaxFolder',
      queryPermission: async () => 'granted',
      requestPermission: async () => 'granted',
      values: async function* () {
        yield makeFile(
          'clause.nanotrees',
          JSON.stringify({ app: 'NanoTrees', version: 1, savedAt: '2026-01-01T00:00:00Z', canvas: { s: '[TP [DP John] [VP runs]]' } }),
          1700000200000,
        );
        yield makeFile(
          'legacy.json',
          JSON.stringify({ s: '[DP [D the] [NP cat]]' }),
          1700000100000,
        );
        yield makeFile('notes.txt', 'not a tree', 1700000300000);
      },
      getFileHandle: async (name: string) => makeFile(name, '', Date.now()),
    };
    const folderB = {
      kind: 'directory',
      name: 'OtherFolder',
      queryPermission: async () => 'granted',
      requestPermission: async () => 'granted',
      values: async function* () {
        yield makeFile('plain.tree', '[VP [V saw] [DP Mary]]', 1700000400000);
      },
      getFileHandle: async (name: string) => makeFile(name, '', Date.now()),
    };
    let picks = 0;
    w.showDirectoryPicker = async () => (picks++ === 0 ? folderA : folderB);
  });

  await page.goto('./');
  await page.getByTestId('file-menu').click();
  await page.getByRole('menuitem', { name: /My trees/ }).click();

  // No current folder yet -> Choose folder button is visible
  await expect(page.getByTestId('choose-folder')).toBeVisible();
  await page.getByTestId('choose-folder').click();

  // Trees from SyntaxFolder appear with SVG previews
  await expect(page.getByTestId('folder-bar')).toContainText('SyntaxFolder');
  const folderSection = page.getByTestId('folder-trees');
  await expect(folderSection.locator('li')).toHaveCount(2);
  await expect(folderSection.locator('.tree-thumb svg')).toHaveCount(2);
  await expect(folderSection).toContainText('clause');
  await expect(folderSection).toContainText('legacy');

  // Even when a folder is selected, Choose folder is still available to switch folders
  await expect(page.getByTestId('choose-folder')).toBeVisible();
  await page.getByTestId('choose-folder').click();
  await expect(page.getByTestId('folder-bar')).toContainText('OtherFolder');
  await expect(folderSection.locator('li')).toHaveCount(1);
  await expect(folderSection).toContainText('plain');
  await expect(folderSection.locator('.tree-thumb svg')).toHaveCount(1);

  // Clicking a tree in the folder opens it on the canvas
  await folderSection.locator('.open', { hasText: 'plain' }).click();
  await showCode(page);
  await expect(page.locator('.cm-content')).toContainText('[VP [V saw] [DP Mary]]');
});

test('undo and redo history survives tab reload', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  await setCode(page, '[S [NP John] [VP runs]]');
  // Make a second distinct edit on the canvas
  await page.locator('[data-node] title', { hasText: /^VP$/ }).locator('..').click();
  await page.keyboard.press('a');
  const label = page.locator('.inspector input[aria-label="Label"]');
  await expect(label).toBeFocused();
  await label.fill('Adv');
  await page.keyboard.press('Enter');
  await expect.poll(() => code(page)).toContain('[VP runs [Adv]]');

  // Reload the tab
  await page.reload();
  await showCode(page);
  await expect.poll(() => code(page)).toContain('[VP runs [Adv]]');

  // Press Ctrl+Z after reload -> undoes the pre-reload edit!
  await page.locator('.canvas').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => code(page)).toContain('[VP runs [X]]');
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => code(page)).toBe('[S [NP John] [VP runs]]');

  // Redo also works after reload
  await page.keyboard.press('ControlOrMeta+Shift+z');
  await expect.poll(() => code(page)).toContain('[VP runs [X]]');
});

test('opening an example shows Back button returning to the previous tree', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.reload();

  await expect(page.getByTestId('example-back')).toHaveCount(0);
  await setCode(page, '[S [NP Alice] [VP sleeps]]');

  // Open first example
  await page.getByTestId('examples-button').click();
  await page.locator('[data-example="wh"]').click();
  await expect(page.getByTestId('example-back')).toBeVisible();
  await showCode(page);
  await expect.poll(() => code(page)).toContain('DP#wh');

  // Open second example
  await page.getByTestId('examples-button').click();
  await page.locator('[data-example="russian"]').click();
  await showCode(page);
  await expect.poll(() => code(page)).toContain('мальчик');

  // Back returns to Wh-movement, then back to Alice's tree
  await page.getByTestId('example-back').click();
  await showCode(page);
  await expect.poll(() => code(page)).toContain('DP#wh');
  await expect(page.getByTestId('example-back')).toBeVisible();

  await page.getByTestId('example-back').click();
  await showCode(page);
  await expect.poll(() => code(page)).toBe('[S [NP Alice] [VP sleeps]]');
  await expect(page.getByTestId('example-back')).toHaveCount(0);
});

test('invalid drag-and-drop keeps both the last valid tree and the last valid code', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  // Open the wh-movement example (exact scenario from the reported bug)
  await page.getByTestId('examples-button').click();
  await page.locator('[data-example="wh"]').click();
  await page.getByRole('button', { name: 'Fit to window', exact: true }).click();
  await showCode(page);
  const validCode = await code(page);

  // Drag C' onto DP#wh as a daughter (would place #wh inside [DP#wh ...])
  const cBar = page.locator('[data-node]').filter({ has: page.locator('title', { hasText: /^C[′']$/ }) }).first();
  const dpWh = page.locator('[data-node]').filter({ has: page.locator('title', { hasText: /^DP$/ }) }).first();
  const from = (await cBar.boundingBox())!;
  const to = (await dpWh.boundingBox())!;

  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height + 10, { steps: 10 });
  await page.mouse.up();

  // Error is reported via toast, but BOTH the code and the tree remain valid!
  await expect(page.locator('.toast')).toContainText('dominate itself');
  await expect(page.locator('.status.ok')).toBeVisible();
  await expect(page.locator('.status.error')).toHaveCount(0);
  await expect.poll(() => code(page)).toBe(validCode);
});

test('My trees automatically lists files saved to disk and supports Add files… from restricted folders', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.clear();
    const saved: Record<string, string> = {};
    const w = window as unknown as Record<string, unknown>;
    const makeHandle = (name: string, getText: () => string) => ({
      kind: 'file',
      name,
      queryPermission: async () => 'granted',
      requestPermission: async () => 'granted',
      getFile: async () => new File([getText()], name, { type: 'application/json', lastModified: Date.now() }),
      createWritable: async () => ({
        write: async (t: string) => {
          saved[name] = t;
        },
        close: async () => undefined,
      }),
    });
    w.showSaveFilePicker = async (o: { suggestedName?: string }) => {
      const name = o.suggestedName ?? 'trees.nanotrees';
      return makeHandle(name, () => saved[name] ?? '');
    };
    w.showOpenFilePicker = async () => [
      makeHandle(
        'from-downloads.nanotrees',
        () => JSON.stringify({ app: 'NanoTrees', version: 1, savedAt: '2026-01-01T00:00:00Z', canvas: { s: '[CP [DP who] [C′ left]]' } }),
      ),
    ];
  });

  await page.goto('./');
  await setCode(page, '[S [NP Bob] [VP jumps]]');
  await page.keyboard.press('ControlOrMeta+s');

  // Open My trees without picking any folder: the saved file is already listed with a preview!
  await page.getByTestId('file-menu').click();
  await page.getByRole('menuitem', { name: /My trees/ }).click();
  const diskSection = page.getByTestId('disk-trees');
  await expect(diskSection).toContainText('trees');
  await expect(diskSection.locator('.tree-thumb svg')).toHaveCount(1);

  // Add files… lets users pick files even from Downloads/Desktop/Documents
  await page.getByTestId('add-files').click();
  await expect(diskSection).toContainText('from-downloads');
  await expect(diskSection.locator('.tree-thumb svg')).toHaveCount(2);

  // Clicking the added file opens it on the canvas
  await diskSection.locator('.open', { hasText: 'from-downloads' }).click();
  await showCode(page);
  await expect(page.locator('.cm-content')).toContainText('[CP [DP who] [C′ left]]');
});
