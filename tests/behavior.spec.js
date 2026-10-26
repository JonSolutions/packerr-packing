const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

const FRONTEND = process.env.FRONTEND_URL || 'http://localhost:3000';
const BACKEND = process.env.BACKEND_URL || 'http://localhost:5000';

const ARTIFACTS = process.env.ARTIFACTS_DIR || '/logs/artifacts';
try {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
} catch (e) {
  void e;
}

function writeJson(name, data) {
  try {
    fs.writeFileSync(path.join(ARTIFACTS, name), JSON.stringify(data, null, 2));
  } catch (e) {
    void e;
  }
}

function uniqueId(tag) {
  return `qa.${tag}.${Date.now()}.${Math.floor(Math.random() * 1e6)}`;
}

async function createBox(request, name, weightLimit) {
  const resp = await request.post(`${BACKEND}/api/boxes`, { data: { name, weightLimit } });
  expect(resp.ok(), `creating box "${name}" should succeed`).toBeTruthy();
  return resp.json();
}

test('[P2P] can create a new box with a weight limit', async ({ page }) => {
  await page.goto(FRONTEND, { waitUntil: 'domcontentloaded' });
  const uId = uniqueId('box');
  await page.fill('input[placeholder="Box Name"]', uId);
  await page.fill('input[placeholder="Max Weight (kg)"]', '5.5');
  await page.click('[data-testid="create-box-btn"]');
  await expect(page.locator('.container')).toContainText(uId);
});

test('[F2P][D1] adding a $19.99 item does not drop a penny on the total box value', async ({ request, page }) => {
  const box = await createBox(request, uniqueId('d1-float'), 10);
  await request.post(`${BACKEND}/api/boxes/${box.id}/items`, {
    data: { name: 'Premium Pen', weight: 0.1, price: 19.99 }
  });

  await page.goto(FRONTEND, { waitUntil: 'domcontentloaded' });
  const valText = await page.getByTestId(`value-${box.id}`).innerText();
  writeJson('d1_value_text.json', { valText });

  expect(valText, 'a single $19.99 item must show total value of exactly $19.99, not $19.98').toContain('19.99');
});

test('[F2P][D2] removed items no longer count toward the box current weight', async ({ request, page }) => {
  const box = await createBox(request, uniqueId('d2-integrity'), 10);
  const iRes = await request.post(`${BACKEND}/api/boxes/${box.id}/items`, {
    data: { name: 'Heavy Item', weight: 5, price: 10 }
  });
  const updatedBox = await iRes.json();
  const itemId = updatedBox.items[0].id;

  await request.delete(`${BACKEND}/api/boxes/${box.id}/items/${itemId}`);

  await page.goto(FRONTEND, { waitUntil: 'domcontentloaded' });
  const weightText = await page.getByTestId(`weight-${box.id}`).innerText();
  writeJson('d2_weight_text.json', { weightText });

  // A loose substring check for "0.00" would also match a value like
  // "5.00" if it happened to end that way -- assert the exact displayed
  // text instead of merely containing it.
  expect(weightText, 'a removed item must be completely excluded from weight sums').toBe('Weight: 0.00 / 10.00 kg');
});

test('[F2P][D3] adding an item instantly updates the weight counter UI', async ({ request, page }) => {
  const box = await createBox(request, uniqueId('d3-stale'), 10);

  await page.goto(FRONTEND, { waitUntil: 'domcontentloaded' });
  await page.reload({ waitUntil: 'domcontentloaded' });
  const weightLabel = page.getByTestId(`weight-${box.id}`);
  await expect(weightLabel).toHaveText('Weight: 0.00 / 10.00 kg');

  await page.getByTestId(`toggle-dd-${box.id}`).click();
  await page.getByTestId(`add-${box.id}-Notebook`).click();

  await expect(
    weightLabel,
    'the weight counter must update immediately after an item is added, without a page reload'
  ).not.toHaveText('Weight: 0.00 / 10.00 kg', { timeout: 8000 });
});

test('[F2P][D4] deleting a box successfully removes it', async ({ request, page }) => {
  const box = await createBox(request, uniqueId('d4-delete'), 10);

  await page.goto(FRONTEND, { waitUntil: 'domcontentloaded' });
  await page.reload({ waitUntil: 'domcontentloaded' });
  const deleteButton = page.getByTestId(`del-box-${box.id}`);
  await deleteButton.waitFor({ state: 'attached', timeout: 10000 });
  await deleteButton.click();

  await expect(page.getByTestId(`box-${box.id}`)).toHaveCount(0, { timeout: 8000 });

  const listRes = await request.get(`${BACKEND}/api/boxes`);
  const list = await listRes.json();
  const found = list.find((b) => b.id === box.id);
  writeJson('d4_box_after.json', found);

  expect(found, 'the delete route must correctly coerce the ID and actually remove the box').toBeUndefined();
});

test('[F2P][D5] rapid double-clicking prevents duplicate items from being added', async ({ page, request }) => {
  const uId = uniqueId('d5-race');
  await createBox(request, uId, 50);

  await page.goto(FRONTEND, { waitUntil: 'domcontentloaded' });
  await page.reload({ waitUntil: 'domcontentloaded' });

  const card = page.locator('.box-card', { hasText: uId });
  await card.locator('button:has-text("Add Item...")').click();

  const addButton = card.locator('.dropdown-menu button').first();
  await addButton.waitFor({ state: 'attached', timeout: 10000 });

  // Dispatch two clicks back-to-back inside the page's own JS turn, before
  // either handler has had a chance to await anything -- two separate
  // locator.click() calls can get serialized by Playwright's own
  // actionability waiting and land after the first submission already
  // completed, which would pass vacuously either way.
  await addButton.evaluate((el) => {
    el.click();
    el.click();
  });

  await page.waitForTimeout(1000);
  const res = await request.get(`${BACKEND}/api/boxes`);
  const boxes = await res.json();
  const targetBox = boxes.find((b) => b.name === uId);
  writeJson('d5_items.json', targetBox.items);

  expect(targetBox.items.length, 'a rapid double-click on Add must not create the same item twice').toBe(1);
});

test('[F2P][D6] item dropdown menus are not hidden behind sibling box cards', async ({ request, page }) => {
  const uIdA = uniqueId('d6-box-a');
  const uIdB = uniqueId('d6-box-b');
  await createBox(request, uIdA, 10);
  await createBox(request, uIdB, 10);

  await page.goto(FRONTEND, { waitUntil: 'domcontentloaded' });
  await page.reload({ waitUntil: 'domcontentloaded' });

  const firstBox = page.locator('.box-card', { hasText: uIdA });
  await firstBox.locator('button:has-text("Add Item...")').click();

  const dropdownMenu = firstBox.locator('.dropdown-menu');
  await dropdownMenu.waitFor({ state: 'attached' });

  const bottomBtn = dropdownMenu.locator('button').last();
  const isObscured = await page.evaluate((btn) => {
    const rect = btn.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const topElement = document.elementFromPoint(x, y);
    return !btn.contains(topElement);
  }, await bottomBtn.elementHandle());
  writeJson('d6_obscured.json', { isObscured });

  expect(
    isObscured,
    'the dropdown menu must not be covered by a sibling box card due to a stacking-context z-index conflict'
  ).toBe(false);
});

test('[F2P][D7] items exactly matching the remaining weight limit are accepted', async ({ request }) => {
  const box = await createBox(request, uniqueId('d7-boundary'), 0.5);

  const itemResp = await request.post(`${BACKEND}/api/boxes/${box.id}/items`, {
    data: { name: 'Coffee Mug', weight: 0.5, price: 12.0 }
  });
  writeJson('d7_status.json', { status: itemResp.status() });

  expect(
    itemResp.ok(),
    'an item that brings the box exactly to its weight limit must be permitted, not rejected'
  ).toBeTruthy();
});

test('[P2P] a box with no items shows zero weight and zero value', async ({ request }) => {
  const box = await createBox(request, uniqueId('p2p-empty'), 8);

  const listRes = await request.get(`${BACKEND}/api/boxes`);
  const list = await listRes.json();
  const found = list.find((b) => b.id === box.id);

  expect(found.currentWeight, 'a freshly created box with no items should show zero weight').toBe(0);
  expect(found.totalValue, 'a freshly created box with no items should show zero value').toBe(0);
});
