const puppeteer = require('puppeteer');
(async () => {
    const browser = await puppeteer.launch();
    const page = await browser.newPage();
    await page.goto('http://127.0.0.1:8000/dashboard.html', { waitUntil: 'networkidle0' });
    const info = await page.evaluate(() => {
        const bento = document.querySelector('.bento');
        const cards = document.querySelectorAll('.card');
        return {
            bentoDisplay: window.getComputedStyle(bento).display,
            bentoRect: bento.getBoundingClientRect(),
            cardOpacity: window.getComputedStyle(cards[0]).opacity,
            cardRect: cards[0].getBoundingClientRect(),
            buddyRect: document.querySelector('#buddy').getBoundingClientRect(),
            threeRect: document.querySelector('#three-container').getBoundingClientRect()
        };
    });
    console.log(JSON.stringify(info, null, 2));
    await browser.close();
})();
