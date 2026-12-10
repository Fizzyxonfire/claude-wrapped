import test from 'node:test';
import assert from 'node:assert/strict';
import { wholeSentences, shorten, chars } from '../web/js/fx.js';

test('wholeSentences keeps short text as it is', () => {
  assert.equal(wholeSentences('fix the login bug'), 'fix the login bug');
});

test('wholeSentences never stops halfway through a sentence', () => {
  const prompt = 'Build a production-ready mobile app called "ShiftFlow" for iOS and Android using React Native and Expo.\n'
    + 'MISSION:\nCreate the best shift calendar and earnings tracker for hourly workers, with a clean UI and many features.';
  assert.equal(wholeSentences(prompt), 'Build a production-ready mobile app called "ShiftFlow" for iOS and Android using React Native and Expo.');
});

test('wholeSentences keeps dots inside versions and domains', () => {
  assert.equal(wholeSentences('Update to v1.2 on example.com. Then deploy it.'), 'Update to v1.2 on example.com. Then deploy it.');
});

test('wholeSentences only adds an ellipsis when one sentence is too long to show', () => {
  const huge = `I want you to ${'really '.repeat(60)}help me. Second.`;
  const out = wholeSentences(huge, { hard: 280 });
  assert.ok(out.length <= 280);
  assert.ok(out.endsWith('really…'), out);
});

test('wholeSentences drops the unfinished end of text that was already cut', () => {
  assert.equal(wholeSentences('One sentence. Two sentence that was cut in the midd', { cut: true }), 'One sentence.');
});

test('shorten ends at a whole word', () => {
  assert.equal(shorten('How do I make sourdough bread at home', 26), 'How do I make sourdough…');
  assert.equal(shorten('weather_station_dashboard', 19), 'weather_station…');
  assert.equal(shorten('short', 10), 'short');
});

test('chars keeps each word in one unbreakable box', () => {
  const html = chars('Hey Tomáš.');
  assert.equal((html.match(/class="cw"/g) || []).length, 2);
  // "á" and "š" written with combining accents still becomes one letter.
  const decomposed = chars('Toma\u0301s\u030c');
  assert.ok(decomposed.includes('>á<') && decomposed.includes('>š<'));
});
