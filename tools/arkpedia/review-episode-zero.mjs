// SPDX-License-Identifier: GPL-3.0-or-later
// Replay the regular story stages through the public player in landscape.
// Supply individual stage codes to run a subset. ARKPEDIA_REVIEW_OUT saves battle and result screenshots.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { episodeZeroPlans } from './episode-zero-plans.mjs';

const requested = process.argv.slice(2);
const stages = requested.length ? requested : Array.from({ length: 11 }, (_, i) => '0-' + (i + 1));
const executablePath = process.env.ARKPEDIA_REVIEW_CHROME;
assert.ok(executablePath, 'Set ARKPEDIA_REVIEW_CHROME to a Chrome executable.');
const origin = process.env.ARKPEDIA_REVIEW_ORIGIN ?? 'http://127.0.0.1:3182';
const out = process.env.ARKPEDIA_REVIEW_OUT;
if (out) await mkdir(out, { recursive: true });
const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--enable-unsafe-swiftshader'] });

async function play(page, stage, actions) {
  assert.ok(actions, 'Missing Episode 0 plan for ' + stage);
  const errors = [], failedAssets = new Set();
  page.on('response', response => {
    if (response.status() >= 400) failedAssets.add(response.status() + ' ' + response.url());
  });
  page.on('requestfailed', req => {
    const failure = req.failure()?.errorText;
    if (failure !== 'net::ERR_ABORTED') failedAssets.add(failure + ' ' + req.url());
  });
  page.on('console', msg => {
    if (/unavailable|could not load|preload failed/i.test(msg.text())) failedAssets.add(msg.text());
  });
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewport({ width: 1280, height: 800 });
  await page.goto(new URL('/arkpedia/?stage=' + stage, origin).href, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#start:not(:disabled)');
  await page.click('#start');
  await page.waitForSelector('#pause[aria-label="Start"]');
  await page.click('#speed');
  await page.waitForSelector('#speed[aria-label="Battle speed 2×"]');
  const total = await page.$eval('#enemy-count', e => Number(e.textContent.split('/')[1]));
  for (const [id, row, col, direction] of actions) {
    const card = '#deployment button[data-id="' + id + '"]';
    const cost = await page.$eval(card + ' .cost', el => Number(el.textContent));
    assert.ok(Number.isFinite(cost), 'Expected deployable card ' + id);
    const affordable = cost => Number(document.querySelector('#dp-count').textContent) >= cost;
    if (!await page.evaluate(affordable, cost)) {
      await page.click('#pause');
      await page.waitForFunction(affordable, { timeout: 90000 }, cost);
      await page.click('#pause');
    }
    await page.click(card);
    await page.click('.tile-hit[aria-label$="row ' + row + ', column ' + col + '"]');
    const facing = 'button[data-facing="' + direction + '"]';
    await page.waitForSelector(facing, { visible: true, timeout: 4000 });
    await page.click(facing);
    await page.waitForFunction(selector => document.querySelector(selector)?.textContent === 'IN',
      { timeout: 4000 }, card + ' .cost');
  }
  await page.click('#pause');
  // Sample the visible board with the squad deployed, outside button interaction.
  const frameStats = await page.evaluate(() => new Promise(resolve => {
    const intervals = [];
    const start = performance.now();
    let previous;
    function frame(now) {
      if (previous !== undefined) intervals.push(now - previous);
      previous = now;
      if (now - start < 3000) { requestAnimationFrame(frame); return; }
      intervals.sort((a, b) => a - b);
      resolve({ samples: intervals.length, p95Ms: intervals[Math.floor(intervals.length * 0.95)]?.toFixed(1) });
    }
    requestAnimationFrame(frame);
  }));
  if (out) await page.screenshot({ path: path.join(out, stage + '-battle.png') });
  await page.waitForSelector('.result', { timeout: 160000 });
  const result = await page.$eval('.result', el => ({ title: el.querySelector('h2').textContent, summary: el.querySelector('.help').textContent }));
  const time = await page.$eval('#battle-time', el => el.textContent);
  console.log(stage, time, result.title, result.summary, frameStats);
  if (failedAssets.size) console.warn(stage, 'asset diagnostics:', [...failedAssets]);
  if (out) await page.screenshot({ path: path.join(out, stage + '-result.png') });
  assert.deepEqual(errors, [], stage + ' reported a browser exception');
  assert.equal(result.title, 'Stage cleared', stage);
  assert.equal(result.summary, total + ' enemies defeated · 0 escaped', stage);
  const number = Number(stage.split('-')[1]);
  const next = number === 11 ? '1-1' : '0-' + (number + 1);
  await Promise.all([page.waitForNavigation({ waitUntil: 'domcontentloaded' }), page.click('.next-mission')]);
  await page.waitForSelector('#start:not(:disabled)');
  assert.equal(new URL(page.url()).searchParams.get('stage'), next, 'Next story stage after ' + stage);
}

try {
  for (const stage of stages) {
    const page = await browser.newPage();
    try { await play(page, stage, episodeZeroPlans[stage]); }
    catch (error) {
      console.error(stage, await page.$eval('body', e => e.innerText.slice(-1500)).catch(() => 'Page unavailable'));
      if (out) await page.screenshot({ path: path.join(out, stage + '-failure.png') }).catch(() => {});
      throw error;
    }
    finally { await page.close(); }
  }
} finally { await browser.close(); }
