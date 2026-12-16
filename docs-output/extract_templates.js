const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const outDir = 'E:\\gamedev-platform\\docs-output';
const tmpRoot = path.join(outDir, '_tmp_extract');
const outPath = path.join(outDir, 'templates_extracted.txt');

fs.mkdirSync(tmpRoot, { recursive: true });

function unzip(srcFile, targetSubDir) {
  const dst = path.join(tmpRoot, targetSubDir);
  fs.rmSync(dst, { recursive: true, force: true });
  fs.mkdirSync(dst, { recursive: true });
  execFileSync('tar', ['-xf', srcFile, '-C', dst], { stdio: 'pipe' });
  return dst;
}

function decodeXml(s) {
  return String(s || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'");
}

const lines = [];

// 1. XLSX
const xlsxPath = 'C:\\Users\\youmi\\Downloads\\기능명세서 예시.xlsx';
lines.push('==================== [1] XLSX: 기능명세서 예시.xlsx ====================');
if (fs.existsSync(xlsxPath)) {
  try {
    const dir = unzip(xlsxPath, 'xlsx');
    const shared = [];
    const ssPath = path.join(dir, 'xl', 'sharedStrings.xml');
    if (fs.existsSync(ssPath)) {
      const ssXml = fs.readFileSync(ssPath, 'utf8');
      const siList = ssXml.match(/<si[\s>][\s\S]*?<\/si>/g) || [];
      for (const si of siList) {
        const ts = [...si.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((m) => decodeXml(m[1]));
        shared.push(ts.join(''));
      }
    }
    const wbPath = path.join(dir, 'xl', 'workbook.xml');
    const wbXml = fs.existsSync(wbPath) ? fs.readFileSync(wbPath, 'utf8') : '';
    const sheetNames = [...wbXml.matchAll(/<sheet[^>]*name="([^"]+)"/g)].map((m) => decodeXml(m[1]));
    const wsDir = path.join(dir, 'xl', 'worksheets');
    const sheetFiles = fs.existsSync(wsDir)
      ? fs.readdirSync(wsDir).filter((f) => /^sheet\d+\.xml$/.test(f)).sort((a, b) => {
          return Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]);
        })
      : [];
    sheetFiles.forEach((sf, idx) => {
      lines.push(`--- Sheet ${idx + 1}: ${sheetNames[idx] || sf} ---`);
      const sXml = fs.readFileSync(path.join(wsDir, sf), 'utf8');
      const rows = sXml.match(/<row[\s>][\s\S]*?<\/row>/g) || [];
      for (const row of rows) {
        const rNum = (row.match(/r="(\d+)"/) || [])[1] || '?';
        const cells = row.match(/<c[\s>][\s\S]*?<\/c>/g) || [];
        const vals = [];
        for (const c of cells) {
          const ref = (c.match(/r="([A-Z]+\d+)"/) || [])[1] || '';
          const type = (c.match(/t="([^"]+)"/) || [])[1] || '';
          let v = '';
          if (type === 's') {
            const vm = c.match(/<v>(\d+)<\/v>/);
            if (vm) v = shared[Number(vm[1])] || '';
          } else if (type === 'inlineStr') {
            const ts = [...c.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((m) => decodeXml(m[1]));
            v = ts.join('');
          } else {
            const vm = c.match(/<v>([\s\S]*?)<\/v>/);
            if (vm) v = decodeXml(vm[1]);
          }
          v = v.replace(/[\r\n]+/g, ' ').trim();
          if (v) vals.push(`${ref}:${v}`);
        }
        if (vals.length > 0) lines.push(`Row ${rNum}: ${vals.join(' | ')}`);
      }
    });
  } catch (e) {
    lines.push('ERROR reading XLSX: ' + e.message);
  }
} else {
  lines.push('NOT FOUND: ' + xlsxPath);
}

// 2. PPTX
const pptxPath = 'C:\\Users\\youmi\\Downloads\\화면설계서 예시.pptx';
lines.push('');
lines.push('==================== [2] PPTX: 화면설계서 예시.pptx ====================');
if (fs.existsSync(pptxPath)) {
  try {
    const dir = unzip(pptxPath, 'pptx');
    const slidesDir = path.join(dir, 'ppt', 'slides');
    const slideFiles = fs.existsSync(slidesDir)
      ? fs.readdirSync(slidesDir).filter((f) => /^slide\d+\.xml$/.test(f)).sort((a, b) => {
          return Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]);
        })
      : [];
    for (const sf of slideFiles) {
      const sXml = fs.readFileSync(path.join(slidesDir, sf), 'utf8');
      const texts = [...sXml.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g)]
        .map((m) => decodeXml(m[1]).trim())
        .filter(Boolean);
      lines.push(`--- ${sf} ---`);
      lines.push(texts.join(' | '));
    }
  } catch (e) {
    lines.push('ERROR reading PPTX: ' + e.message);
  }
} else {
  lines.push('NOT FOUND: ' + pptxPath);
}

// 3. DOCX
const docxPath = 'C:\\Users\\youmi\\Downloads\\기말 프로젝트 개인보고서 양식.docx';
lines.push('');
lines.push('==================== [3] DOCX: 기말 프로젝트 개인보고서 양식.docx ====================');
if (fs.existsSync(docxPath)) {
  try {
    const dir = unzip(docxPath, 'docx');
    const docXmlPath = path.join(dir, 'word', 'document.xml');
    if (fs.existsSync(docXmlPath)) {
      const dXml = fs.readFileSync(docXmlPath, 'utf8');
      const paras = dXml.match(/<w:p[\s>][\s\S]*?<\/w:p>/g) || [];
      let n = 0;
      for (const p of paras) {
        const ts = [...p.matchAll(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g)].map((m) => decodeXml(m[1]));
        const txt = ts.join('').trim();
        if (txt) {
          n++;
          lines.push(`P${n}: ${txt}`);
        }
      }
    }
  } catch (e) {
    lines.push('ERROR reading DOCX: ' + e.message);
  }
} else {
  lines.push('NOT FOUND: ' + docxPath);
}

fs.writeFileSync(outPath, lines.join('\n'), 'utf8');
console.log('SUCCESS! Wrote ' + lines.length + ' lines to ' + outPath);

