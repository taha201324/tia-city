import fs from 'node:fs/promises';
import path from 'node:path';

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

export async function writeVisualReport(report, outputDirectory) {
  const rows = report.scenarios.map(item => {
    const status = item.passed ? 'PASS' : 'FAIL';
    const screenshot = item.screenshot
      ? `<a href="screenshots/${encodeURIComponent(item.screenshot)}"><img loading="lazy" src="screenshots/${encodeURIComponent(item.screenshot)}" alt="${escapeHtml(item.name)}"></a>`
      : '<span class="missing">Screenshot unavailable</span>';
    const diff = item.regression
      ? `<div>Pixel difference: ${(item.regression.changedPixelRatio * 100).toFixed(2)}%</div>`
      : '<div>Baseline: not established</div>';
    return `<article class="scenario ${item.passed ? 'pass' : 'fail'}"><div class="scenario-heading"><strong>${escapeHtml(item.name)}</strong><span>${status}</span></div>${screenshot}<p>${escapeHtml(item.details || '')}</p>${diff}${item.errors?.length ? `<ul>${item.errors.map(error => `<li>${escapeHtml(error)}</li>`).join('')}</ul>` : ''}</article>`;
  }).join('');

  const failed = report.scenarios.filter(item => !item.passed).length;
  const regressionFailures = report.scenarios.filter(item => item.regression && !item.regression.passed).length;
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TIA CITY Visual QA</title>
<style>
*{box-sizing:border-box}body{margin:0;padding:28px;background:#101722;color:#edf2f7;font:14px/1.5 system-ui,sans-serif}
header{max-width:1400px;margin:0 auto 24px}h1{font-size:26px;margin:0 0 8px}p{color:#b8c5d2}
.summary{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:22px 0}
.metric{padding:14px;border:1px solid #ffffff20;border-radius:12px;background:#1a2735}.metric strong{display:block;font-size:24px}.metric span{color:#b8c5d2}
.grid{max-width:1400px;margin:auto;display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px}
.scenario{padding:12px;background:#1a2735;border:1px solid #ffffff1c;border-radius:14px;min-width:0}
.scenario.pass{border-color:#3a8b6c66}.scenario.fail{border-color:#de5a5a}
.scenario-heading{display:flex;justify-content:space-between;margin-bottom:10px}.pass .scenario-heading span{color:#75e0a9}.fail .scenario-heading span{color:#ff8585}
img{display:block;width:100%;aspect-ratio:16/10;object-fit:contain;background:#080d13;border-radius:8px}
.scenario p,.scenario div{font-size:12px;color:#bac7d3}.scenario ul{color:#ff9e9e}.missing{display:block;padding:70px 10px;text-align:center;background:#080d13}
footer{max-width:1400px;margin:26px auto;color:#8998a7;font-size:12px}
</style></head>
<body><header><h1>TIA CITY VISUAL QA REPORT</h1><p>Automated browser run, DOM assertions, WebGL monitoring, image-health inspection and optional pixel regression comparison.</p>
<div class="summary">
<div class="metric"><strong>${report.buildStatus}</strong><span>Build Status</span></div>
<div class="metric"><strong>${report.browserStatus}</strong><span>Visual Browser Status</span></div>
<div class="metric"><strong>${report.smokeStatus || 'not-run'}</strong><span>Smoke Test Status</span></div>
<div class="metric"><strong>${report.screenshotCount}</strong><span>Screenshots</span></div>
<div class="metric"><strong>${failed}</strong><span>Failed Scenarios</span></div>
<div class="metric"><strong>${report.consoleErrors.length}</strong><span>Console Errors</span></div>
<div class="metric"><strong>${regressionFailures}</strong><span>Regression Failures</span></div>
<div class="metric"><strong>${report.performance?.fps ?? 'N/A'}</strong><span>Observed FPS</span></div>
<div class="metric"><strong>${report.performance?.drawCalls ?? 'N/A'}</strong><span>WebGL Draw Calls</span></div>
</div>
<p>Missing assets: ${escapeHtml(report.missingAssets.join(', ') || 'None detected')}<br>Rendering problems: ${escapeHtml(report.renderingProblems.join(' | ') || 'None detected')}</p>
${report.consoleErrors.length ? `<h2>Console errors</h2><ul>${report.consoleErrors.map(error => `<li>${escapeHtml(error)}</li>`).join('')}</ul>` : ''}
</header>
<main class="grid">${rows}</main>
<footer>Generated at ${escapeHtml(report.generatedAt)} · ${escapeHtml(report.commit || 'Local run')} · Visual baselines: ${escapeHtml(report.baselineStatus)}</footer>
</body></html>`;

  await fs.writeFile(path.join(outputDirectory, 'index.html'), html, 'utf8');
  await fs.writeFile(path.join(outputDirectory, 'report.json'), JSON.stringify(report, null, 2), 'utf8');
}
