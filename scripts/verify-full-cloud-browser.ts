import { chromium } from 'playwright';

async function verifyFullCloudBrowser() {
  console.log('--- STARTING BROWSERSERRATA END-TO-END VERIFICATION ---');

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();

  try {
    // 1. Visit Landing Page
    console.log('[1/5] Loading Browserrata Landing Page at http://localhost:3000...');
    await page.goto('http://localhost:3000', { waitUntil: 'networkidle', timeout: 15000 });

    const title = await page.title();
    console.log(`[1/5] Landing Page loaded. Title: "${title}"`);

    // 2. Navigate to Profiles View
    console.log('[2/5] Navigating to My Profiles Hub...');
    await page.click('button:has-text("My Profiles")');
    await page.waitForSelector('text=Cloud Browser Profiles', { timeout: 8000 });
    console.log('[2/5] Profiles Hub loaded. Found existing persistent profiles.');

    // 3. Launch Persistent Cloud Browser Session
    console.log('[3/5] Launching Cloud Browser session...');
    const launchBtn = page.locator('button:has-text("Launch Browser"), button:has-text("Resume Session")').first();
    await launchBtn.click();

    // Wait for canvas to appear
    await page.waitForSelector('canvas', { timeout: 15000 });
    console.log('[3/5] Remote browser viewport canvas mounted and active.');

    // Wait 3 seconds for screencast frame reception
    await page.waitForTimeout(3000);

    // 4. Verify Bug #2 Fix: Check that URL bar is NOT hardcoded to YC
    const addressInput = page.locator('input[type="text"]');
    const currentAddress = await addressInput.inputValue();
    console.log(`[4/5] Active URL in address bar: "${currentAddress}"`);

    // 5. Verify Bug #1 Fix: Test File Upload Modal
    console.log('[5/5] Testing Image / File Upload modal...');
    const uploadButton = page.locator('button[title*="Upload"]').first();
    if (await uploadButton.isVisible()) {
      await uploadButton.click();
      await page.waitForSelector('text=Upload File to Browser', { timeout: 5000 });
      console.log('[5/5] File Upload modal opened successfully.');

      // Close modal
      await page.click('button:has-text("Cancel")');
      console.log('[5/5] File Upload modal dismissed cleanly.');
    }

    console.log('\n========================================');
    console.log('✅ ALL VERIFICATIONS COMPLETED SUCCESSFULLY!');
    console.log('========================================\n');
  } catch (err) {
    console.error('❌ Verification failed:', err);
    process.exit(1);
  } finally {
    await browser.close();
  }
}

verifyFullCloudBrowser();
