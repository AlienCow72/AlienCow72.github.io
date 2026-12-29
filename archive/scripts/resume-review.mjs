// Run with Node 24 and Google Chrome. Keep review artifacts outside the public site.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { jobs, skills, schools, email, summary } from '../../src/data/resume.ts';

const monogram = process.argv.includes('--monogram');
const designs = monogram
  ? ['Dark-ribbon', 'Light-header']
  : [
      'Classic',
      'Margin',
      'Masthead',
      'Blueprint',
      'Column',
      'Journal',
      'Monogram',
      'Ledger',
      'Ribbon',
      'Signature',
    ];
const out = monogram ? 'resume-review/monogram' : 'resume-review';
mkdirSync(out, { recursive: true });
const mark = readFileSync('../src/assets/brand/personal-mark.svg', 'utf8');
const css = readFileSync('scripts/resume-print.css', 'utf8');
function font(name, style = 'normal') {
  const data = readFileSync(
    `../node_modules/@fontsource-variable/${name}/files/${name}-latin-wght-${style}.woff2`,
    'base64',
  );
  return `@font-face{font-family:${name};font-style:${style};font-weight:100 900;src:url(data:font/woff2;base64,${data})}`;
}
const head = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Kyle M. Anderson — Résumé</title><style>${font('dm-sans')}${font('newsreader')}${font('newsreader', 'italic')}${css}</style>`;
const contacts = [
  [
    'M12 21s7-7 7-12a7 7 0 1 0-14 0c0 5 7 12 7 12 M15 9a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
    'Menomonee Falls, WI',
  ],
  ['M3 5h18v14H3z M3 6l9 7 9-7', email, 'mailto:' + email],
  [
    'M6 3h4l1 5-3 2q2 4 6 6l2-3 5 1v4q0 4-6 2Q4 16 3 6q0-3 3-3',
    '(630) 995-1529',
    'tel:+16309951529',
  ],
  ['M9 6l-6 6 6 6m6-12 6 6-6 6', 'GitHub', 'https://github.com/AlienCow72'],
  [
    'M6 18 18 6M6 6h12v12',
    'LinkedIn',
    'https://www.linkedin.com/in/kyle-anderson-mke/',
  ],
];
function sheet(name) {
  return `<main class="${monogram ? 'Monogram Revised ' : ''}${name}">
<header>${mark}<div><h1>Kyle M. <em>Anderson</em></h1><p>Development Manager &amp; Backend Developer</p></div></header>
<nav>${contacts.map(([path, label, url]) => `<a ${url ? 'href="' + url + '"' : ''}><svg viewBox="0 0 24 24"><path d="${path}"/></svg>${label}</a>`).join('')}</nav>
<p class="summary">${summary}</p>
<div class="columns">
<aside><h2>Skills</h2><div class="skills">${Object.entries(skills)
    .map(
      ([group, items]) =>
        `<section><h4>${group}</h4><p>${items.join(' · ')}</p></section>`,
    )
    .join('')}</div>
<h2>Education</h2>${schools.map(([school, program, years]) => `<section><time>${years}</time><h4>${school}</h4><p>${program}</p></section>`).join('')}</aside>
<div class="work"><h2>Experience</h2><div class="line">${jobs.map((job, i) => `<article data-number="0${i + 1}"><div class="row"><h3>${job.title}</h3><time>${job.dates}</time></div><div class="company">${job.company} <span> · ${job.location}</span></div><ul>${job.points.map((p) => `<li>${p}</li>`).join('')}</ul></article>`).join('')}</div></div>
</div><footer>${mark}<a href="https://kyleanderson.online">kyleanderson.online</a></footer></main>`;
}
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage({
    viewport: { width: 816, height: 1056 },
    deviceScaleFactor: 1.5,
  });
  await page.emulateMedia({ media: 'print' });
  const pdf = { preferCSSPageSize: true, printBackground: true, tagged: true };
  const cards = [];
  for (const [i, name] of designs.entries()) {
    const id = String(i + 1).padStart(2, '0') + '-' + name;
    await page.setContent(head + sheet(name));
    await page.evaluate(() => document.fonts.ready);
    const gap = await page.evaluate(
      () =>
        document.querySelector('footer').getBoundingClientRect().top -
        document.querySelector('.columns').getBoundingClientRect().bottom,
    );
    console.log(id, Math.round(gap));
    if (gap < 10) throw Error(name + ' needs more room above the footer');
    await page.pdf({ ...pdf, path: out + '/' + id + '.pdf' });
    await page.screenshot({ path: out + '/' + id + '.png' });
    cards.push(
      `<a href="${id}.pdf"><strong>${id.replace('-', ' · ')}</strong> ↗<img src="${id}.png" alt="${name} résumé"></a>`,
    );
  }
  await page.setContent(head + designs.map(sheet).join(''));
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({ ...pdf, path: out + '/All-designs.pdf' });
  writeFileSync(
    out + '/index.html',
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Résumé designs</title><style>body{background:#20201f;color:#faf8f2;margin:4vw;font:16px system-ui}h1{font:2.4rem Georgia}div{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,480px),1fr));gap:32px;margin-top:2rem}a{color:#fabd2f;text-decoration:none}a:hover{text-decoration:underline}img{display:block;width:100%;margin-top:12px}</style><h1>Kyle M. Anderson · Résumé designs</h1><a href="All-designs.pdf">Open all designs in one PDF ↗</a><div>${cards.join('')}</div></html>`,
  );
} finally {
  await browser.close();
}
