const fs = require('fs');
const path = require('path');
const out = path.join(__dirname, 'dist');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
for (const file of ['index.html', 'styles.css', 'app.js', 'ui.js', 'mobile.css', 'federal.js', 'robots.txt', 'sitemap.xml', 'favicon.svg', 'studentLoanRates.json']) {
  fs.copyFileSync(path.join(__dirname, file), path.join(out, file));
}
fs.writeFileSync(path.join(out,'rates.js'),'const FEDERAL_STUDENT_LOAN_CONFIG = '+JSON.stringify(require('./studentLoanRates.json'))+';\n');
console.log('Static build completed in dist folder.');
