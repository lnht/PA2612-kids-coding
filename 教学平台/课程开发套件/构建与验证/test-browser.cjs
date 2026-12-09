const puppeteer = require('puppeteer-core');
const chrome = process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
module.exports = { puppeteer, chrome };
