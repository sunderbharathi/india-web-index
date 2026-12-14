#!/usr/bin/env node
// Estimate the share of letters written in Indian scripts.
import { realpathSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const SCRIPTS = ['Devanagari', 'Bengali', 'Gurmukhi', 'Gujarati', 'Oriya', 'Tamil', 'Telugu', 'Kannada',
  'Malayalam', 'Ol_Chiki', 'Meetei_Mayek'].map((name) => [name, new RegExp(`\\p{Script=${name}}`, 'u')]);

export const stripHtml = (s) => s.replace(/<!--[\s\S]*?(?:-->|$)/g, ' ')
  .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ')
  .replace(/<[^>]*>/g, ' ').replace(/&[#a-z0-9]+;/gi, ' ');

export function indicShare(text) {
  let letters = 0;
  let indic = 0;
  const scripts = {};
  for (const [ch] of text.normalize('NFC').matchAll(/\p{L}/gu)) {
    letters++;
    const hit = SCRIPTS.find(([, re]) => re.test(ch));
    if (!hit) continue;
    indic++;
    scripts[hit[0]] = (scripts[hit[0]] ?? 0) + 1;
  }
  return { letters, indic, share: letters ? indic / letters : null, scripts };
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const files = process.argv.slice(2);
  if (!files.length) {
    console.error('Usage: node src/indic.js <file> [file...]');
    process.exit(1);
  }
  console.log('file,letters,indic_letters,indic_share,scripts');
  for (const file of files) {
    let text = await readFile(file, 'utf8');
    if (/\.html?$/i.test(file)) text = stripHtml(text);
    const r = indicShare(text);
    const scripts = Object.entries(r.scripts).map(([k, v]) => `${k}:${v}`).join(' ');
    const name = /[",]/.test(file) ? `"${file.replaceAll('"', '""')}"` : file;
    console.log(`${name},${r.letters},${r.indic},${r.share === null ? '' : r.share.toFixed(3)},${scripts}`);
  }
}
