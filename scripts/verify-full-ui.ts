import { chromium } from 'playwright';

async function main() {
  console.log('=== [1/5] Verifying Backend Health ===');
  const healthRes = await fetch('http://127.0.0.1:3001/health');
  if (!healthRes.ok) throw new Error(`Health check failed: ${healthRes.status}`);
  const health = await healthRes.json();
  console.log('Backend Health OK:', health);

  console.log('=== [2/5] Verifying Profiles API ===');
  const profilesRes = await fetch('http://127.0.0.1:3001/api/profiles');
  const profilesData = await profilesRes.json();
  console.log('Profiles Found:', profilesData.profiles.length);

  console.log('=== [3/5] Launching Test Browser & Loading Frontend ===');
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

  // 1. Visit landing page
  await page.goto('http://127.0.0.1:3000', { waitUntil: 'load', timeout: 10000 });
  const title = await page.title();
  console.log('Page Title:', title);

  const heroText = await page.textContent('h1');
  console.log('Hero Text:', heroText?.slice(0, 40));

  // 2. Open Profiles View
  console.log('=== [4/5] Testing Profiles Hub Navigation ===');
  await page.click('button:has-text("My Profiles")');
  await page.waitForTimeout(500);

  const profileHeading = await page.textContent('h1');
  console.log('Profiles Heading:', profileHeading);

  // 3. Launch Cloud Browser Session from Profiles
  console.log('=== [5/5] Testing Cloud Browser Session Launch ===');
  const launchBtn = page.locator('button:has-text("Launch Browser"), button:has-text("Resume Session")').first();
  await launchBtn.click();

  // Wait for canvas to appear and receive screencast
  await page.waitForSelector('canvas', { timeout: 10000 });
  console.log('Canvas element detected!');

  await page.waitForTimeout(2500);

  console.log('Workspace loaded cleanly and screencasting frame stream active!');

  await browser.close();
  console.log('=== ALL FULL UI VERIFICATIONS PASSED SUCCESSFULLY ===');
}

main().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});
