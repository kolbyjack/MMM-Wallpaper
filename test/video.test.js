const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function player(config = {}) {
  const timers = new Map();
  let definition, nextTimer = 0;
  class Element {
    constructor(tag) {
      this.tagName = tag.toUpperCase();
      this.children = [];
      this.style = { setProperty(name, value) { this[name] = value; } };
      this.className = '';
      this.attributes = {};
      this.classList = { add: name => { this.className += ` ${name}`; } };
      this.paused = true;
      this.loadCount = 0;
    }
    appendChild(child) { return this.insertBefore(child, null); }
    insertBefore(child, before) {
      if (child.parentNode) child.parentNode.removeChild(child);
      this.children.splice(before ? this.children.indexOf(before) : this.children.length, 0, child);
      child.parentNode = this;
      return child;
    }
    removeChild(child) { this.children.splice(this.children.indexOf(child), 1); child.parentNode = null; }
    setAttribute(name, value) { this.attributes[name] = value; }
    removeAttribute(name) { delete this.attributes[name]; if (name === 'src') this.src = ''; }
    querySelector(selector) {
      const matches = el => selector.startsWith('.') ? el.className.split(' ').includes(selector.slice(1)) : el.tagName === selector.toUpperCase();
      for (const child of this.children) {
        if (matches(child)) return child;
        const found = child.querySelector(selector);
        if (found) return found;
      }
      return null;
    }
    play() { this.paused = false; return this.playResult || Promise.resolve(); }
    pause() { this.paused = true; }
    load() { this.loadCount++; }
  }
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../MMM-Wallpaper.js'), 'utf8'), {
    Module: { register(name, value) { definition = value; } },
    document: { createElement: tag => new Element(tag), documentElement: {} },
    window: { innerWidth: 1080, innerHeight: 1920 },
    setTimeout(fn, delay) { const id = ++nextTimer; timers.set(id, { fn, delay }); return id; },
    clearTimeout(id) { timers.delete(id); }, setInterval() {}, clearInterval() {},
  });
  const app = Object.assign({}, definition, { config: { ...definition.defaults, ...config }, sendSocketNotification() {} });
  app.start();
  function advance(delay) {
    const entry = [...timers].find(([, timer]) => timer.delay === delay);
    assert.ok(entry, `Expected timer ${delay}ms; got ${[...timers.values()].map(t => t.delay)}`);
    timers.delete(entry[0]); entry[1].fn();
  }
  function playlist(...items) { app.images = items; app.loadNextImage(); }
  return { app, timers, advance, playlist };
}
const flush = () => new Promise(resolve => setImmediate(resolve));

// Exercise a complete photo -> video -> photo cycle, including source cleanup.
test('mixed signed URLs play inline and advance at video end', async () => {
  const { app, playlist } = player({ crossfade: false, videoLoop: false });
  playlist({ url: '/photo.jpg' }, { url: 'https://media.example/CLIP.MP4?token=example' }, { url: '/after.jpg' });
  app.nextSlide.querySelector('img').onload();
  app.loadNextImage();
  const video = app.nextSlide.querySelector('video');
  assert.ok(video);
  assert.equal(video.muted, true);
  assert.equal(video.defaultMuted, true);
  assert.equal(video.playsInline, true);
  video.onloadeddata(); await flush();
  assert.equal(app.currentSlide.querySelector('video'), video);
  assert.equal(video.paused, false);
  video.onended();
  app.nextSlide.querySelector('img').onload();
  assert.equal(app.imageIndex, 2);
  assert.equal(video.paused, true);
  assert.equal(video.src, '');
  assert.equal(video.loadCount, 1);
  assert.equal(video.onended, null);
});

test('play-once videos have a separate playback limit instead of the photo interval', async () => {
  const { app, playlist, timers, advance } = player({ crossfade: false, videoLoop: false, slideInterval: 100, videoMaxDuration: 5000 });
  playlist({ url: '/clip.webm' }, { url: '/photo.jpg' });
  app.nextSlide.querySelector('video').onloadeddata(); await flush();
  assert.deepEqual([...timers.values()].map(t => t.delay), [5000]);
  advance(5000);
  assert.equal(app.imageIndex, 1);
});

test('videos loop by default for the photo interval, then advance and release the player', async () => {
  const { app, playlist, timers, advance } = player({ crossfade: false, slideInterval: 60000, videoMaxDuration: 2000 });
  playlist({ url: '/short.mp4' }, { url: '/photo.jpg' });
  const video = app.nextSlide.querySelector('video');
  assert.equal(video.loop, true);
  video.onloadeddata(); await flush();
  video.onended();
  assert.equal(app.imageIndex, 0);
  assert.equal(video.paused, false);
  assert.deepEqual([...timers.values()].map(t => t.delay), [60000]);
  advance(60000);
  app.nextSlide.querySelector('img').onload();
  assert.equal(app.imageIndex, 1);
  assert.equal(video.paused, true);
  assert.equal(video.src, '');
});

test('disabled slide timing keeps a video looping until manually advanced', async () => {
  const { app, playlist, timers } = player({ crossfade: false, slideInterval: 0 });
  playlist({ url: '/clip.mp4' }, { url: '/photo.jpg' });
  const video = app.nextSlide.querySelector('video');
  video.onloadeddata(); await flush();
  assert.equal(video.loop, true);
  assert.equal(timers.size, 0);
  video.onended();
  assert.equal(app.imageIndex, 0);
  app.loadNextImage();
  app.nextSlide.querySelector('img').onload();
  assert.equal(app.imageIndex, 1);
  assert.equal(video.paused, true);
});

test('autoplay rejection and decoder errors skip without blocking the playlist', async () => {
  const { app, playlist, advance } = player({ crossfade: false });
  playlist({ url: '/blocked.mp4' }, { url: '/broken.mov' }, { url: '/photo.jpg' });
  const blocked = app.nextSlide.querySelector('video');
  blocked.playResult = Promise.reject(new Error('NotAllowedError'));
  blocked.onloadeddata(); await flush();
  advance(1000);
  const broken = app.nextSlide.querySelector('video');
  broken.onerror(); advance(1000);
  app.nextSlide.querySelector('img').onload();
  assert.equal(app.imageIndex, 2);
  assert.equal(app.currentSlide.querySelector('img').src, '/photo.jpg');
  assert.equal(blocked.src, '');
  assert.equal(broken.src, '');
});

test('late events and pending play promises cannot revive a discarded video', async () => {
  const { app, playlist, advance } = player({ crossfade: false, videoLoop: false, mediaLoadTimeout: 2000 });
  playlist({ url: '/slow.mp4' }, { url: '/photo.jpg' });
  const video = app.nextSlide.querySelector('video');
  let resolvePlay;
  video.playResult = new Promise(resolve => { resolvePlay = resolve; });
  video.onloadeddata(); await flush();
  const staleEnded = video.onended;
  advance(2000);
  app.nextSlide.querySelector('img').onload();
  const current = app.currentSlide;
  resolvePlay(); await flush(); staleEnded();
  assert.equal(app.currentSlide, current);
  assert.equal(app.imageIndex, 1);
  assert.equal(video.paused, true);
});

test('crossfade disposes the previous video and keeps the new frame visible', async () => {
  const { app, playlist, advance } = player();
  playlist({ url: '/clip.m4v' }, { url: '/photo.jpg' });
  const video = app.nextSlide.querySelector('video');
  video.onloadeddata(); await flush();
  app.loadNextImage();
  app.nextSlide.querySelector('img').onload();
  assert.equal(video.paused, true);
  advance(1000);
  assert.equal(video.src, '');
  assert.equal(app.currentSlide.querySelector('img').src, '/photo.jpg');
});

test('extensionless video metadata, animated images and empty refreshes', () => {
  const { app } = player();
  assert.equal(app.isVideo({ mediaType: 'video' }, '/asset/123'), true);
  assert.equal(app.isVideo({ mimeType: 'video/mp4' }, '/asset/123'), true);
  assert.equal(app.isVideo({}, '/animation.gif'), false);
  assert.equal(app.isVideo({}, '/animation.webp'), false);
  app.images = [];
  app.loadPreviousImage(); app.loadNextImage();
  assert.equal(app.nextSlide, null);
});

test('iCloud forwards video type and poster, ignores unresolved derivatives', () => {
  const context = { module: { exports: {} }, exports: {}, __dirname: path.join(__dirname, '..'), fetch() {}, console,
    require(name) { return ['express', 'flickr-sdk', 'node-cache'].includes(name) ? function () {} : require(name); } };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../wallpaper_sources.js'), 'utf8'), context);
  const source = context.module.exports.createSource({}, { source: 'icloud:Example' }, 'test');
  source.state = 'webasseturls';
  source.photos = [
    { mediaAssetType: 'video', derivatives: { '720p': { width: '1280', height: '720', checksum: 'movie' }, PosterFrame: { width: '1280', height: '720', checksum: 'poster' }, missing: { width: '1920', height: '1080', checksum: 'absent' } } },
    { derivatives: { PosterFrame: { width: '100', height: '100', checksum: 'poster' } } },
    {},
  ];
  const items = source.processResponse(JSON.stringify({ items: { movie: { url_location: 'cdn', url_path: '/asset/123' }, poster: { url_location: 'cdn', url_path: '/poster.jpg' } }, locations: { cdn: { scheme: 'https', hosts: ['media.example.invalid'] } } }), { status: 200 });
  assert.equal(items.length, 1);
  assert.equal(items[0].mediaType, 'video');
  assert.equal(items[0].url, 'https://media.example.invalid/asset/123');
  assert.equal(items[0].poster, 'https://media.example.invalid/poster.jpg');
  assert.equal(items[0].variants.length, 1);
});
