// Actual circuit selection, framing, texture readiness and resize checks.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {mkdir,writeFile} from 'node:fs/promises';
const output=process.env.PREVIEW_CHECK_OUTPUT??'scratch/circuit-preview-2026';
const base=process.env.TRACK_CHECK_URL??'http://127.0.0.1:5199';
await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[],reports=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&!m.location().url.endsWith('/favicon.ico'))errors.push(m.text());});
  await page.goto(base,{waitUntil:'networkidle'});
  const ids=await page.locator('.track-card').evaluateAll(cards=>cards.map(c=>c.dataset.track));
  for(const id of [...ids,ids[0]]){
    await page.locator(`.track-card[data-track="${id}"]`).focus();
    await page.waitForFunction(id=>{const p=document.querySelector('.track-viewer');return p.dataset.track===id&&p.dataset.ready==='true';},id);
    const label=await page.locator('.track-viewer-name').textContent(),size=await page.locator('.track-viewer canvas').boundingBox();
    assert(size.width>250&&size.height===340,`${id}: wrong preview framing`);
    reports.push({id,label,size});
    if(['monaco','spa','cota','jeddah'].includes(id))await page.locator('.menu-side').screenshot({path:`${output}/${id}.png`});
  }
  await page.setViewportSize({width:900,height:700});
  await page.locator('.track-card[data-track="spa"]').focus();
  await page.setViewportSize({width:1280,height:800});
  await page.waitForFunction(()=>{const p=document.querySelector('.track-viewer');return p.dataset.track==='spa'&&p.dataset.ready==='true';});
  await writeFile(`${output}/report.json`,JSON.stringify({reports,errors},null,2));
  assert.equal(errors.length,0,errors.join('\n'));
  console.log(JSON.stringify({reports,errors}));
}finally{await browser.close();}
