// Run with: NODE_ENV=development node scripts/check_routes.js
// Requires: npm i -D playwright

const { chromium } = require('playwright');

const BASE = process.env.BASE_URL || 'http://localhost:3000';
const ROUTES = [
    '/',
    '/dashboard/principal',
    '/dashboard/principal/students',
    '/dashboard/principal/analytics',
    '/dashboard/principal/staff',
    '/dashboard/registrar',
    '/dashboard/registrar/applications',
    '/dashboard/hod',
    '/dashboard/hod/academic',
    '/dashboard/trainer', 
    '/dashboard/student',
    '/dashboard/student/knowledge',
    '/dashboard/student/assessment',
    '/dashboard/student/workshop',
    '/dashboard/student/attachment',
    '/dashboard/student/finance',
    '/dashboard/principal/alumni',
    '/dashboard/registrar/alumni',
];

(async () => {
    const browser = await chromium.launch();
    const context = await browser.newContext();
    const page = await context.newPage();

    let hadErrors = false;

    for (const route of ROUTES) {
        const url = BASE.replace(/\/$/, '') + route;
        console.log('\n=== Checking', url);
        const errors = [];
        page.on('console', msg => {
            if (msg.type() === 'error') {
                errors.push(msg.text());
            }
        });
        try {
            const r = await page.goto(url, { waitUntil: 'networkidle', timeout: 15000 });
            if (!r) console.warn('No response for', url);
            await page.waitForTimeout(800); // let any runtime errors surface
        } catch (e) {
            console.error('Navigation error:', e.message);
            hadErrors = true;
        }

        if (errors.length) {
            hadErrors = true;
            console.error('Console.errors on', route, errors);
            const fn = `route-error-${route.replace(/[\/]/g, '_')}.png`;
            await page.screenshot({ path: `./${fn}`, fullPage: true }).catch(() => { });
            console.log('Saved screenshot:', fn);
        } else {
            console.log('OK — no console.error detected for', route);
        }
        // remove listeners between iterations
        page.removeAllListeners('console');
    }

    await browser.close();
    if (hadErrors) process.exit(2);
    console.log('\nAll routes checked — no console.error messages found.');
    process.exit(0);
})();
