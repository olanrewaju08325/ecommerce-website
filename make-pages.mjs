import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const pagesDir = path.resolve(__dirname, './src/app/pages');

const pagesToCreate = [
  'Categories.tsx',
  'Contact.tsx',
  'About.tsx',
  'PrivacyPolicy.tsx',
  'TermsOfService.tsx',
  'ReturnPolicy.tsx',
  'Account.tsx',
  'AccountOrders.tsx',
  'AccountSettings.tsx',
  'AccountWishlist.tsx',
  'AdminLogin.tsx'
];

pagesToCreate.forEach(page => {
  const compName = page.replace('.tsx', '');
  const content = `import React from 'react';\n\nexport const ${compName}: React.FC = () => {\n  return (\n    <div className="container mx-auto py-10">\n      <h1 className="text-3xl font-bold">${compName}</h1>\n      <p>This page is under construction.</p>\n    </div>\n  );\n};\n`;
  
  const filePath = path.join(pagesDir, page);
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, content, 'utf8');
    console.log(`Created ${page}`);
  } else {
    console.log(`Skipped ${page} (already exists)`);
  }
});
