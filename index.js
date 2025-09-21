const puppeteer = require('puppeteer');
const DEBUG = false;
const extOperaUpload = async (options) => {
  return new Promise(async (resolve, reject) => {
    const { packageId, email, password, packagePath, action } = options;

    const browser = await puppeteer.launch({
      headless: !DEBUG,
    });
    const page = await browser.newPage();
    page.on('response', async (response) => {
      if (response.url().includes('/check-email')) {
        const data = await response.json();
        if (data.exists && !data.socialProvider) {
          await page.locator('#password').fill(password);
          await page.locator('.form button[type="submit"]').click();
        }
      }
    });
    page.on('load', async () => {
      if (page.url().includes('https://accounts.google.com/')) {
        await browser.close();
        reject(new Error('Account needs to have a password authentication enabled!'));
      } else if (page.url().includes('/package/' + packageId + '/')) {
        if (action === 'verify') {
          await browser.close();
          resolve();
        }
        await page.locator('.nav li:has(.fa-list) a').click();
        await page.waitForSelector('file-upload[on-upload*=upgradeAddon] input[type=file]');
        await page.$('file-upload[on-upload*=upgradeAddon] input[type=file]').then((i) => i.uploadFile(packagePath));
        await page.click('upload-label');
        try {
          await page.waitForSelector('[ng-click="submitForModeration()"]');
        } catch (_) {
          let errorText;

          try {
            errorText = await page.evaluate(
              () => document.querySelector('flash-message div.alert span[dynamic="flash.text"]').innerText
            );
          } catch (_) {
            errorText = 'Unknown error occurred while uploading extension';
          }
          await browser.close();
          reject(new Error(errorText));
        }
        if (action === 'publish') {
          await page.click('[ng-click="submitForModeration()"]');
        }
        await browser.close();
        resolve();
      }
    });
    await page.goto(`https://addons.opera.com/developer/package/${packageId}/`);
    await page.locator('.modal-buttons button[type="submit"]').click();
    await page.locator('#email').fill(email);
    await page.locator('.form.email button[type="submit"]').click();
    try {
      await page.locator('iframe[src*="recaptcha/enterprise/bframe"]').setTimeout(5000);
      if (!DEBUG) {
        await browser.close();
        reject(new Error('Recaptcha test detected!'));
      }
    } catch (e) {}
  });
};
module.exports = { extOperaUpload };
