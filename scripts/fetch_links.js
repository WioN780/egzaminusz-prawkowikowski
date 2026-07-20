const fs = require('fs');

async function main() {
  const url = 'https://www.gov.pl/web/infrastruktura/prawo-jazdy';
  const res = await fetch(url);
  const text = await res.text();

  const anchorRegex = /<a\s+[^>]*href=["']([^"']+)["'][^>]*>(.*?)<\/a>/gs;
  let match;
  console.log('--- ALL LINKS AND ANCHOR TEXT ON PRAWO-JAZDY PAGE ---');
  while ((match = anchorRegex.exec(text)) !== null) {
    const href = match[1];
    const linkText = match[2].replace(/<[^>]+>/g, '').trim();
    if (href.includes('attachment') || href.includes('.zip') || href.includes('.xlsx') || linkText.toLowerCase().includes('baza') || linkText.toLowerCase().includes('pytań') || linkText.toLowerCase().includes('katalog')) {
      console.log(`HREF: ${href}`);
      console.log(`TEXT: ${linkText}`);
      console.log('---');
    }
  }

  // Check attachments headers
  const attachments = [
    'https://www.gov.pl/attachment/10d143bf-9e93-4d82-935d-48c89353d3ce',
    'https://www.gov.pl/attachment/69a8e63a-4f9d-4c97-88e8-e6724214a886',
    'https://www.gov.pl/attachment/2af37d93-db22-43bd-a7f6-2e78d44d94c2',
    'https://www.gov.pl/attachment/e92676b4-eef4-41ca-bf71-e158007961f5',
    'https://www.gov.pl/pliki/mi/multimedia_do_pytan.zip'
  ];

  console.log('\n--- ATTACHMENT HEADERS ---');
  for (const att of attachments) {
    try {
      const head = await fetch(att, { method: 'HEAD' });
      console.log(`URL: ${att}`);
      console.log(`Status: ${head.status}`);
      console.log(`Type: ${head.headers.get('content-type')}`);
      console.log(`Disposition: ${head.headers.get('content-disposition')}`);
      console.log(`Length: ${head.headers.get('content-length')}`);
      console.log('---');
    } catch (e) {
      console.error(`Error HEAD ${att}:`, e.message);
    }
  }
}

main();
