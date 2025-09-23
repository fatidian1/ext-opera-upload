const fs = require('fs');
const puppeteer = require('puppeteer');
const OperaUploadAction = {
  UPLOAD: 'upload',
  VERIFY: 'verify',
  PUBLISH: 'publish',
};

const rdn = (min, max) => {
  min = Math.ceil(min);
  max = Math.floor(max);
  return Math.floor(Math.random() * (max - min)) + min;
};
const extOperaUpload = async (options) => {
  return new Promise(async (resolve, reject) => {
    const { packageId, email, password, packagePath, action, debug } = options;
    if (Object.values(OperaUploadAction).indexOf(action) === -1) {
      reject(new Error('Invalid action!'));
      return;
    }
    if (action !== OperaUploadAction.VERIFY) {
      if (!packagePath || !fs.existsSync(packagePath)) {
        reject(new Error('Invalid package path!'));
        return;
      }
      if (!packageId) {
        reject(new Error('Invalid package ID!'));
      }
    }
    const browser = await puppeteer.launch({
      headless: !debug,
    });
    const page = await browser.newPage();
    page.on('response', async (response) => {
      if (response.url().includes('/check-email')) {
        const data = await response.json();
        if (data.exists && !data.socialProvider) {
          await page.locator('#password').fill(password);
          await page.locator('.form button[type="submit"]').click({ delay: rdn(30, 150) });
        }
      }
    });
    page.on('load', async () => {
      if (page.url().includes('https://accounts.google.com/')) {
        await browser.close();
        reject(new Error('Account needs to have a password authentication enabled!'));
      } else if (page.url().endsWith('/package/' + packageId + '/')) {
        if (action === OperaUploadAction.VERIFY) {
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
        if (action === OperaUploadAction.PUBLISH) {
          await page.click('[ng-click="submitForModeration()"]');
        }
        await browser.close();
        resolve();
      } else if (page.url().endsWith('/developer/')) {
        if (action === OperaUploadAction.VERIFY) {
          await browser.close();
          resolve();
        }
      }
    });
    await page.goto(`https://addons.opera.com/developer/package/${packageId}/`);
    await page.locator('.modal-buttons button[type="submit"]').click();
    await page.locator('#email').fill(email);
    await page.locator('.form.email button[type="submit"]').click({ delay: rdn(30, 150) });
    try {
      const challenge = await page.waitForFunction(
        () => {
          let iframe = document.querySelector('iframe[src*="enterprise/anchor"]');
          if (
            iframe == null ||
            !!iframe.contentWindow.document.querySelector('#recaptcha-anchor[aria-checked="true"]')
          ) {
            return false;
          }

          iframe = document.querySelector('iframe[src*="enterprise/bframe"]');
          const img = iframe.contentWindow.document.querySelector('.rc-image-tile-wrapper img');
          if (img && img.complete) {
            return true;
          }

          return false;
        },
        { timeout: 5000 }
      );
      if (challenge) {
        if (!debug) {
          await browser.close();
          reject(new Error('Recaptcha test detected!'));
        } else {
          console.error('Recaptcha test detected!');
        }
      }
    } catch (e) {}
  });
};
module.exports = { extOperaUpload, OperaUploadAction };
