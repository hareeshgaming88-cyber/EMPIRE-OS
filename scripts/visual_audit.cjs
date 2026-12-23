const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const outDir = path.join(__dirname, '..', 'audit_screenshots_v2');
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

async function runAudit() {
  const browser = await chromium.launch({
    executablePath: '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  // Desktop viewport (1440x900)
  const desktopContext = await browser.newContext({
    viewport: { width: 1440, height: 900 }
  });
  const desktopPage = await desktopContext.newPage();
  await desktopPage.goto('http://localhost:3000', { waitUntil: 'networkidle' });
  await desktopPage.waitForTimeout(2000);

  // 1. Desktop Home / Normal Mode
  await desktopPage.screenshot({ path: path.join(outDir, '01_desktop_home_normal.png') });
  console.log('Saved 01_desktop_home_normal.png');

  // 2. Click Blueprint HUD
  const blueprintBtn = desktopPage.locator('button:has-text("Blueprint HUD")');
  if (await blueprintBtn.count() > 0) {
    await blueprintBtn.first().click();
    await desktopPage.waitForTimeout(1500);
    await desktopPage.screenshot({ path: path.join(outDir, '02_desktop_blueprint_hud.png') });
    console.log('Saved 02_desktop_blueprint_hud.png');
  }

  // 3. Desktop 4 Pillars Tab
  const pillarsBtn = desktopPage.locator('button:has-text("4 Pillars")');
  if (await pillarsBtn.count() > 0) {
    await pillarsBtn.first().click();
    await desktopPage.waitForTimeout(1500);
    await desktopPage.screenshot({ path: path.join(outDir, '03_desktop_4_pillars.png') });
    console.log('Saved 03_desktop_4_pillars.png');
  }

  // 4. Desktop Diagnostics Tab
  const diagBtn = desktopPage.locator('button:has-text("Diagnostics")');
  if (await diagBtn.count() > 0) {
    await diagBtn.first().click();
    await desktopPage.waitForTimeout(1500);
    await desktopPage.screenshot({ path: path.join(outDir, '04_desktop_diagnostics.png') });
    console.log('Saved 04_desktop_diagnostics.png');
  }

  // 5. Desktop More Modules Dropdown
  const moreBtn = desktopPage.locator('button:has-text("More Modules")');
  if (await moreBtn.count() > 0) {
    await moreBtn.first().click();
    await desktopPage.waitForTimeout(800);
    await desktopPage.screenshot({ path: path.join(outDir, '05_desktop_more_modules_dropdown.png') });
    console.log('Saved 05_desktop_more_modules_dropdown.png');
  }

  // Mobile viewport (iPhone 14 / Pro: 390x844)
  const mobileContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true
  });
  const mobilePage = await mobileContext.newPage();
  await mobilePage.goto('http://localhost:3000', { waitUntil: 'networkidle' });
  await mobilePage.waitForTimeout(2000);

  // 6. Mobile Home / Normal Mode
  await mobilePage.screenshot({ path: path.join(outDir, '06_mobile_home_normal.png') });
  console.log('Saved 06_mobile_home_normal.png');

  // 7. Mobile Blueprint HUD
  const mBlueprintBtn = mobilePage.locator('button:has-text("Blueprint HUD")');
  if (await mBlueprintBtn.count() > 0) {
    await mBlueprintBtn.first().click();
    await mobilePage.waitForTimeout(1500);
    await mobilePage.screenshot({ path: path.join(outDir, '07_mobile_blueprint_hud.png') });
    console.log('Saved 07_mobile_blueprint_hud.png');
  }

  // 8. Mobile 4 Pillars
  const mPillarsBtn = mobilePage.locator('button:has-text("4 Pillars")');
  if (await mPillarsBtn.count() > 0) {
    await mPillarsBtn.first().click();
    await mobilePage.waitForTimeout(1500);
    await mobilePage.screenshot({ path: path.join(outDir, '08_mobile_4_pillars.png') });
    console.log('Saved 08_mobile_4_pillars.png');
  }

  // 9. Mobile Diagnostics
  const mDiagBtn = mobilePage.locator('button:has-text("Diagnostics")');
  if (await mDiagBtn.count() > 0) {
    await mDiagBtn.first().click();
    await mobilePage.waitForTimeout(1500);
    await mobilePage.screenshot({ path: path.join(outDir, '09_mobile_diagnostics.png') });
    console.log('Saved 09_mobile_diagnostics.png');
  }

  await browser.close();
  console.log('Audit screenshots generated successfully in ' + outDir);
}

runAudit().catch((err) => {
  console.error('Audit failed:', err);
  process.exit(1);
});
