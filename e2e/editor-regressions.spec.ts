import { expect, test } from '@playwright/test';

test('opening and closing code keeps the tree at the same screen position', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => document.fonts.ready);
  await page.getByRole('button', { name: 'Fit to window', exact: true }).click();
  await expect(page.locator('.cm-content')).not.toBeVisible();
  const root = page.locator('.active-sheet [data-node] title', { hasText: /^TP$/ }).locator('..');
  const before = await root.boundingBox();
  await root.click();
  await expect(page.locator('.cm-content')).toBeVisible();
  await expect.poll(async () => {
    const now = (await root.boundingBox())!;
    return Math.abs(now.x - before!.x) + Math.abs(now.y - before!.y);
  }).toBeLessThan(1);
  await page.getByRole('button', { name: 'Hide the code', exact: true }).click();
  await expect(page.locator('.cm-content')).not.toBeVisible();
  await expect.poll(async () => {
    const now = (await root.boundingBox())!;
    return Math.abs(now.x - before!.x) + Math.abs(now.y - before!.y);
  }).toBeLessThan(1);
  await page.getByRole('button', { name: 'Show the code', exact: true }).click();
  await expect(page.locator('.cm-content')).toBeVisible();
  await expect.poll(async () => {
    const now = (await root.boundingBox())!;
    return Math.abs(now.x - before!.x) + Math.abs(now.y - before!.y);
  }).toBeLessThan(1);
  const splitter = await page.getByRole('separator', { name: 'Width of the code', exact: true }).boundingBox();
  await page.mouse.move(splitter!.x + splitter!.width / 2, splitter!.y + splitter!.height / 2);
  await page.mouse.down();
  await page.mouse.move(splitter!.x + 60, splitter!.y + splitter!.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => {
    const now = (await root.boundingBox())!;
    return Math.abs(now.x - before!.x) + Math.abs(now.y - before!.y);
  }).toBeLessThan(1);
});

test('settings panel visibility and width keep the tree at the same screen position', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => document.fonts.ready);
  await page.getByRole('button', { name: 'Fit to window', exact: true }).click();
  const root = page.locator('.active-sheet [data-node] title', { hasText: /^TP$/ }).locator('..');
  const before = await root.boundingBox();
  for (let i = 0; i < 2; i++) {
    await page.getByTestId('settings-toggle').click();
    await expect(page.locator('.side-pane')).not.toBeVisible();
    await expect.poll(async () => {
      const now = (await root.boundingBox())!;
      return Math.abs(now.x - before!.x) + Math.abs(now.y - before!.y);
    }).toBeLessThan(1);
    await page.getByTestId('settings-toggle').click();
    await expect(page.locator('.side-pane')).toBeVisible();
    await expect.poll(async () => {
      const now = (await root.boundingBox())!;
      return Math.abs(now.x - before!.x) + Math.abs(now.y - before!.y);
    }).toBeLessThan(1);
  }
  const splitter = await page.getByRole('separator', { name: 'Width of the right panel' }).boundingBox();
  await page.mouse.move(splitter!.x + splitter!.width / 2, splitter!.y + splitter!.height / 2);
  await page.mouse.down();
  await page.mouse.move(splitter!.x - 90, splitter!.y + splitter!.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => {
    const now = (await root.boundingBox())!;
    return Math.abs(now.x - before!.x) + Math.abs(now.y - before!.y);
  }).toBeLessThan(1);
});

test('Nanosyntax is the last side-panel tab', async ({ page }) => {
  await page.goto('./');
  await page.getByTestId('nanosyntax-toggle').click();
  await expect(page.locator('.side-tabs [role="tab"]')).toHaveText(['Edit', 'Customize', 'Nanosyntax']);
});

test('the top Nanosyntax button opens and closes the panel repeatedly', async ({ page }) => {
  await page.goto('./');
  const toggle = page.getByTestId('nanosyntax-toggle');
  for (let i = 0; i < 2; i++) {
    await toggle.click();
    await expect(page.getByTestId('nanosyntax-panel')).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await toggle.click();
    await expect(page.getByTestId('nanosyntax-panel')).toHaveCount(0);
    await expect(page.locator('.side-pane')).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  }
});

test('selected panel text keeps native copy and cut even when a tree node is selected', async ({ page }) => {
  await page.goto('./');
  await page.locator('.active-sheet .paper').click({ position: { x: 12, y: 12 } });
  const editor = page.locator('.cm-content');
  await editor.click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.insertText('[DP [D the] [NP cat]]');
  await page.locator('[data-node] title', { hasText: /^DP$/ }).locator('..').click();
  const code = await editor.innerText();
  const outcome = await page.evaluate(() => {
    const fieldLabel = document.querySelector('.inspector .insp-field > span')!;
    const range = document.createRange();
    range.selectNodeContents(fieldLabel);
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
    const results = ['copy', 'cut'].map((type) => {
      const clipboardData = new DataTransfer();
      const event = new ClipboardEvent(type, { bubbles: true, cancelable: true, clipboardData });
      document.dispatchEvent(event);
      return { prevented: event.defaultPrevented, data: clipboardData.getData('text/plain') };
    });
    selection.removeAllRanges();
    return results;
  });
  expect(outcome).toEqual([{ prevented: false, data: '' }, { prevented: false, data: '' }]);
  await expect(editor).toHaveText(code);
  // Ordinary canvas copying still reaches the selected branch.
  const canvasCopy = await page.evaluate(() => {
    const clipboardData = new DataTransfer();
    const event = new ClipboardEvent('copy', { bubbles: true, cancelable: true, clipboardData });
    document.querySelector('.canvas')!.dispatchEvent(event);
    return { prevented: event.defaultPrevented, data: clipboardData.getData('text/plain') };
  });
  expect(canvasCopy.prevented).toBe(true);
  expect(canvasCopy.data).toContain('[DP');
});

test('m, s, and d shortcuts add mother, sister, and daughter with smart branching direction', async ({ page }) => {
  await page.goto('./');
  const paper = page.locator('.active-sheet .paper'), b = (await paper.boundingBox())!;
  await paper.click({ position: { x: b.width / 2, y: b.height - 5 } });
  const editor = page.locator('.cm-content');
  const setCode = async (src: string) => {
    await editor.click();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.insertText(src);
    await page.locator('.mode-switch button', { hasText: 'Manual' }).click();
    await page.getByRole('button', { name: 'Fit to window', exact: true }).click();
  };
  const node = (label: string) => page.locator('.active-sheet [data-node]').filter({ has: page.locator('title', { hasText: new RegExp('^' + label + '$') }) }).first();

  // Right-branching XP: sister of XP adds on the left
  await setCode('[M [XP X [YP]]]');
  await node('XP').click();
  await page.keyboard.press('s');
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await editor.innerText()).replace(/\s+/g, ' ').trim()).toBe('[M [X] [XP X [YP]]]');

  // Left-branching XP: daughter of M adds on the right
  await setCode('[M [XP [YP] X]]');
  await node('M').click();
  await page.keyboard.press('d');
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await editor.innerText()).replace(/\s+/g, ' ').trim()).toBe('[M [XP [YP] X] [X]]');

  // Ambiguous two heads: sister of XP adds on the left
  await setCode('[M [XP [X] [Y]]]');
  await node('XP').click();
  await page.keyboard.press('s');
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await editor.innerText()).replace(/\s+/g, ' ').trim()).toBe('[M [X] [XP [X] [Y]]]');

  // Mother on m
  await setCode('[XP [X a]]');
  await node('XP').click();
  await page.keyboard.press('m');
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await editor.innerText()).replace(/\s+/g, ' ').trim()).toBe('[X [XP [X a]]]');
});

test('reversing a movement arrow flips which copy is unpronounced', async ({ page }) => {
  await page.goto('./');
  const paper = page.locator('.active-sheet .paper'), b = (await paper.boundingBox())!;
  await paper.click({ position: { x: b.width / 2, y: b.height - 5 } });
  const editor = page.locator('.cm-content');
  await editor.click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.insertText('[CP [DP#wh what] [VP [V see] #wh]]');
  await page.getByRole('button', { name: 'Fit to window', exact: true }).click();
  const pt = await page.locator('.active-sheet [data-arrow="0"]').evaluate((el) => {
    const p = el as SVGPathElement, m = p.getScreenCTM()!;
    for (const f of [0.5, 0.35, 0.65, 0.2, 0.8]) {
      const q = p.getPointAtLength(p.getTotalLength() * f);
      const x = m.a * q.x + m.c * q.y + m.e, y = m.b * q.x + m.d * q.y + m.f;
      if (document.elementFromPoint(x, y) === el) return { x, y };
    }
    throw new Error('Arrow path not clickable');
  });
  await page.mouse.click(pt.x, pt.y);
  await page.getByTestId('side-edit').click();
  await page.locator('.inspector').getByRole('button', { name: /Reverse/ }).click();
  await expect.poll(async () => editor.innerText()).toContain('[DP#wh? what]');
  await expect.poll(async () => editor.innerText()).toContain('#wh!');
  await expect.poll(async () => editor.innerText()).toContain('#wh/1 -> #wh/2');
});

test('head movement when only one head has a spellout does not crash and writes spell=\\empty on target', async ({ page }) => {
  await page.goto('./');
  const paper = page.locator('.active-sheet .paper'), b = (await paper.boundingBox())!;
  await paper.click({ position: { x: b.width / 2, y: b.height - 5 } });
  const editor = page.locator('.cm-content');
  await editor.click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.insertText('[TP [T#t] [VP [V#v sing]]]\n#v -> #t plain');
  await page.getByRole('button', { name: 'Fit to window', exact: true }).click();
  const pt = await page.locator('.active-sheet [data-arrow="0"]').evaluate((el) => {
    const p = el as SVGPathElement, m = p.getScreenCTM()!;
    for (const f of [0.5, 0.35, 0.65, 0.2, 0.8]) {
      const q = p.getPointAtLength(p.getTotalLength() * f);
      const x = m.a * q.x + m.c * q.y + m.e, y = m.b * q.x + m.d * q.y + m.f;
      if (document.elementFromPoint(x, y) === el) return { x, y };
    }
    throw new Error('Arrow path not clickable');
  });
  await page.mouse.click(pt.x, pt.y);
  await page.getByTestId('side-edit').click();
  await page.locator('.inspector').getByRole('button', { name: 'Movement', exact: true }).click();
  await expect.poll(async () => editor.innerText()).toContain(';spell="\\\\empty"');
  await expect.poll(async () => editor.innerText()).toContain(';to=t');
  await expect(page.locator('.active-sheet [data-node] title', { hasText: /^V\+T$/ })).toHaveCount(1);
  await expect(page.locator('.active-sheet [data-node]')).toHaveCount(8);
});

test('copying a tree sheet via Ctrl+C or context menu never pastes previously copied text', async ({ page }) => {
  await page.goto('./');
  const paper = page.locator('.active-sheet .paper'), b = (await paper.boundingBox())!;
  await paper.click({ position: { x: b.width / 2, y: b.height - 5 } });
  const editor = page.locator('.cm-content');
  await editor.click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.insertText('[TP [DP Alice] [VP sleeps]]');
  await page.getByRole('button', { name: 'Fit to window', exact: true }).click();

  // Sheet selected (no node selected): Ctrl+C copies the whole tree
  await paper.click({ position: { x: 10, y: 10 } });
  const sheetCopy = await page.evaluate(() => {
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/plain', 'OLD UNRELATED TEXT');
    const event = new ClipboardEvent('copy', { bubbles: true, cancelable: true, clipboardData });
    document.querySelector('.canvas')!.dispatchEvent(event);
    return { prevented: event.defaultPrevented, data: clipboardData.getData('text/plain') };
  });
  expect(sheetCopy.prevented).toBe(true);
  expect(sheetCopy.data).toBe('[TP [DP Alice] [VP sleeps]]');
  expect(sheetCopy.data).not.toContain('OLD UNRELATED TEXT');

  // Context menu Copy tree ignores stale OS clipboard text on paste
  await page.locator('.active-sheet .paper').click({ button: 'right', position: { x: 12, y: 12 } });
  await page.getByRole('menuitem', { name: 'Copy tree' }).click();
  const pastedTrees = await page.evaluate(() => {
    const before = document.querySelectorAll('.tree-tab').length;
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/plain', 'STALE OS TEXT');
    const event = new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData });
    document.querySelector('.canvas')!.dispatchEvent(event);
    return before;
  });
  await expect(page.locator('.tree-tab')).toHaveCount(pastedTrees + 1);
  await expect(editor).not.toContainText('STALE OS TEXT');
  await expect(editor).toContainText('[TP [DP Alice] [VP sleeps]]');
});

test('head movement defaults to mirror merge order (Y+X+Z) and allows reordering in Edit panel', async ({ page }) => {
  await page.goto('./');
  const paper = page.locator('.active-sheet .paper'), b = (await paper.boundingBox())!;
  await paper.click({ position: { x: b.width / 2, y: b.height - 5 } });
  const editor = page.locator('.cm-content');
  await editor.click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.insertText('[ZP [Z#z -z] [XP [X#x;to=z -x] [YP [Y#y;to=z y]]]]');
  await page.locator('.mode-switch button', { hasText: 'Manual' }).click();
  await page.getByRole('button', { name: 'Fit to window', exact: true }).click();

  // Default mirror merge order: Y+X+Z with expression y+-x+-z
  await expect(page.locator('.active-sheet [data-node] title', { hasText: /^Y\+X\+Z$/ })).toHaveCount(1);
  await expect(page.locator('.active-sheet [data-node] title', { hasText: /^y\+-x\+-z$/ })).toHaveCount(1);

  // Select landing head -> Edit -> Movement -> Head order
  await page.locator('.active-sheet [data-node] title', { hasText: /^Y\+X\+Z$/ }).locator('..').click();
  await page.getByTestId('side-edit').click();
  const orderBox = page.getByTestId('head-order');
  await expect(orderBox).toBeVisible();
  await expect(orderBox.locator('.chip')).toHaveText('Y+X+Z');

  // Move Y right -> X+Y+Z
  await orderBox.getByRole('button', { name: 'Move Y right' }).click();
  await expect.poll(async () => editor.innerText()).toContain(';headorder=x,y,z');
  await expect(page.locator('.active-sheet [data-node] title', { hasText: /^X\+Y\+Z$/ })).toHaveCount(1);

  // Move Z left twice -> Z+X+Y
  await orderBox.getByRole('button', { name: 'Move Z left' }).click();
  await orderBox.getByRole('button', { name: 'Move Z left' }).click();
  await expect.poll(async () => editor.innerText()).toContain(';headorder=z,x,y');
  await expect(page.locator('.active-sheet [data-node] title', { hasText: /^Z\+X\+Y$/ })).toHaveCount(1);
  await expect(page.locator('.active-sheet [data-node] title', { hasText: /^-z\+-x\+y$/ })).toHaveCount(1);

  // Reverse order -> Y+X+Z removes ;headorder= because it matches default merge order
  await orderBox.getByRole('button', { name: /Reverse order/ }).click();
  await expect.poll(async () => editor.innerText()).not.toContain(';headorder=');
  await expect(page.locator('.active-sheet [data-node] title', { hasText: /^Y\+X\+Z$/ })).toHaveCount(1);

  // Reversing from default puts Z+X+Y, and Merge order resets to Y+X+Z
  await orderBox.getByRole('button', { name: /Reverse order/ }).click();
  await expect.poll(async () => editor.innerText()).toContain(';headorder=z,x,y');
  await orderBox.getByRole('button', { name: /Merge order/ }).click();
  await expect.poll(async () => editor.innerText()).not.toContain(';headorder=');
  await expect(page.locator('.active-sheet [data-node] title', { hasText: /^Y\+X\+Z$/ })).toHaveCount(1);
});
