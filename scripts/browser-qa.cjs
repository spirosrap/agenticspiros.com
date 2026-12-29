#!/usr/bin/env node
'use strict'

const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const path = require('node:path')
const site = path.resolve(__dirname, '..')

async function launchBrowser(playwrightModule = 'playwright') {
  // Even the headless shell needs macOS services denied by Seatbelt.
  if (process.env.CODEX_SANDBOX === 'seatbelt') {
    const error = new Error('Browser checks did not run. This restricted Codex shell blocks macOS browser services. Run in a session with browser access.')
    error.code = 'BROWSER_ACCESS_REQUIRED'
    throw error
  }
  const { chromium } = require(playwrightModule)
  // Playwright selects the matching headless shell when no executable path is forced.
  return chromium.launch({ headless: true, chromiumSandbox: true, timeout: 15000 })
}

async function checkAnchor(page, id, route, width) {
  const reached = await page.locator('#' + id).evaluate(el => {
    const top = el.getBoundingClientRect().top
    const header = document.querySelector('.site-header').getBoundingClientRect()
    return el.matches(':target') && getComputedStyle(el).contentVisibility === 'visible' &&
      top >= header.bottom && top < header.bottom + 40
  })
  assert.ok(reached, route + ' missed the ' + id + ' anchor at ' + width + 'px')
}

async function checkHeaderOrder(page, route, width) {
  const expectFocus = async selector => {
    const visible = await page.locator(selector).evaluate(el => {
      const box = el.getBoundingClientRect()
      const style = getComputedStyle(el)
      return el === document.activeElement && el.matches(':focus-visible') &&
        style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2 &&
        box.top >= 0 && box.bottom <= innerHeight
    })
    assert.ok(visible, route + ' expected visible focus on ' + selector + ' at ' + width + 'px')
  }
  await page.locator('.wordmark').focus()
  if (width === 390) {
    for (const selector of ['.theme-toggle', '.language-menu summary', '.nav-toggle']) {
      await page.keyboard.press('Tab')
      await expectFocus(selector)
    }
    await page.keyboard.press('Enter')
  }
  await page.keyboard.press('Tab')
  await expectFocus('.nav-links a[href="#work"]')
  assert.equal(await page.locator('#updates').evaluate(el => getComputedStyle(el).contentVisibility), 'visible')
  await page.keyboard.press('Tab')
  await expectFocus('.nav-links a[href="#services"]')
  await page.keyboard.press('Shift+Tab')
  await expectFocus('.nav-links a[href="#work"]')
  if (width === 390) {
    await page.keyboard.press('Escape')
    await expectFocus('.nav-toggle')
    await page.keyboard.press('Enter')
    await page.locator('.mobile-contact').focus()
    const viewport = page.viewportSize()
    await page.setViewportSize({ ...viewport, width: 768 })
    await page.waitForFunction(() => document.activeElement.matches('.nav-contact'))
    await expectFocus('.nav-contact')
    await page.setViewportSize(viewport)
    await page.waitForFunction(() => document.activeElement.matches('.nav-toggle'))
    await expectFocus('.nav-toggle')
  }
}

async function checkServicesRow(page, route, width) {
  const toggle = page.locator('.nav-toggle')
  for (const edge of ['left', 'right']) {
    // Return to the top without clearing the fragment to test repeat navigation.
    await page.evaluate(() => window.scrollTo(0, 0))
    await toggle.click()
    const menu = await page.locator('.nav-links').boundingBox()
    const link = await page.locator('.nav-links a[href="#services"]').boundingBox()
    const x = edge === 'left' ? menu.x + 4 : menu.x + menu.width - 4
    await page.mouse.click(x, link.y + link.height / 2)
    assert.equal(await toggle.getAttribute('aria-expanded'), 'false')
    await checkAnchor(page, 'services', route, width)
  }
}

async function checkOffscreenCover(page, width) {
  // Place the screen edge just above Folio regardless of the local system font.
  await page.setViewportSize({ width, height: 844 })
  await page.evaluate(() => document.fonts.ready)
  const cover = page.locator('#folio .preview-image')
  // Crossing the short-screen breakpoint changes the hero padding.
  // Measure again at the new height so the cover really is offscreen.
  const height = Math.floor((await cover.boundingBox()).y) - 8
  await page.setViewportSize({ width, height })
  const adjusted = Math.floor((await cover.boundingBox()).y) - 8
  if (adjusted < height) await page.setViewportSize({ width, height: adjusted })
  await page.reload({ waitUntil: 'networkidle' })
  assert.ok((await cover.boundingBox()).y > page.viewportSize().height, 'Cover is already visible')
  const initial = await page.evaluate(() => ({
    hero: document.querySelector('.hero img').currentSrc,
    images: performance.getEntriesByType('resource').filter(r => /\.(avif|webp)$/.test(r.name)).map(r => r.name)
  }))
  assert.deepEqual(initial.images, [initial.hero], 'Offscreen preview competed with the hero at ' + width + 'px')
  await cover.scrollIntoViewIfNeeded()
  await page.waitForFunction(() => document.querySelector('#folio .preview-image img').naturalWidth > 0)
  await page.evaluate(() => window.scrollTo(0, 0))
}

async function checkStarfield(page) {
  const sky = page.locator('.skyfield')
  await sky.waitFor()
  const bounds = () => sky.locator('i').evaluateAll(stars => stars.map(star => {
    const { x, y, width, height } = star.getBoundingClientRect()
    return [x, y, width, height]
  }))
  const before = await bounds()
  assert.ok(before.length > 0)
  await page.mouse.move(1250, 180, { steps: 6 })
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  assert.deepEqual(await bounds(), before, 'Hover must not shift or resize the stars')
  const fades = await sky.evaluate(el => el.getAnimations({ subtree: true }).map(animation =>
    animation.effect.getKeyframes().map(frame => Number(frame.opacity))))
  assert.ok(fades.length > 0 && fades.every(values => Math.max(...values) - Math.min(...values) <= 0.2),
    'The stars should only change brightness subtly')
}

async function checkFlight(context, origin) {
  const page = await context.newPage()
  try {
    page.setDefaultTimeout(5000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto(origin + '/#contact', { waitUntil: 'domcontentloaded' })
    const animations = () => page.evaluate(() => ['.hero-meta', '.contact-links'].map(selector =>
      ['::before', '::after'].map(part => getComputedStyle(document.querySelector(selector), part).animationName)))
    const waitForContactFlight = () => page.waitForFunction(() =>
      getComputedStyle(document.querySelector('.contact-links'), '::after').animationName === 'flight')
    const still = ['none', 'none']
    const moving = ['trail', 'flight']
    await waitForContactFlight()
    assert.deepEqual(await animations(), [moving, moving])
    await page.setViewportSize({ width: 390, height: 844 })
    assert.deepEqual(await animations(), [moving, still], 'Hidden contact artwork must not animate')
    const finishFlight = selector => page.locator(selector).evaluate(el => {
      const animation = document.getAnimations().find(a => a.effect.target === el && a.animationName === 'flight')
      const { duration, delay, iterations } = animation.effect.getTiming()
      animation.pause()
      animation.currentTime = delay + duration / 2
      const transform = () => getComputedStyle(el, '::after').transform
      const mid = transform()
      animation.finish()
      return iterations === 1 && delay + duration <= 5000 && mid !== 'none' && transform() === 'none'
    })
    assert.ok(await finishFlight('.hero-meta'), 'The hero plane must fly once and return to its original position')
    await page.setViewportSize({ width: 1440, height: 900 })

    // A fresh document without a fragment must also fly on an ordinary scroll.
    await page.evaluate(() => localStorage.setItem('portfolio-theme', 'dusk'))
    await page.goto(origin + '/?scroll')
    await checkStarfield(page)
    assert.deepEqual((await animations())[1], still, 'The contact plane started offscreen')
    await page.locator('.contact-links').scrollIntoViewIfNeeded()
    await waitForContactFlight()
    assert.deepEqual((await animations())[1], moving)
    assert.ok(await finishFlight('.contact-links'), 'The contact plane must fly once and settle')
    await page.waitForFunction(() =>
      getComputedStyle(document.querySelector('.contact-links'), '::after').animationName === 'none')
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.locator('.nav-contact').click()
    await page.waitForFunction(() => document.querySelector('#contact:target')?.getBoundingClientRect().top < innerHeight)
    assert.deepEqual((await animations())[1], still, 'Returning to Contact restarted the flight')

    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.reload()
    assert.deepEqual(await animations(), [still, still])
    assert.equal(await page.locator('.skyfield').evaluate(el => el.getAnimations({ subtree: true }).length), 0)
  } finally {
    await page.close()
  }
}

async function checkSolarSwitch(page) {
  const sun = page.locator('button.solar-switch')
  const header = page.locator('.theme-toggle')
  await sun.waitFor()
  const label = await header.getAttribute('aria-label')
  assert.ok(label)
  assert.equal(await sun.getAttribute('aria-label'), label)
  await page.locator('.hero-note').focus()
  await page.keyboard.press('Tab')
  assert.ok(await sun.evaluate(el => {
    const ring = getComputedStyle(el.querySelector('.solar-ring'))
    return el.matches(':focus-visible') && ring.opacity === '1' && ring.outlineStyle !== 'none'
  }), 'The sun must have a visible keyboard focus indicator')
  const theme = await page.locator('html').getAttribute('data-theme')
  for (const key of ['Enter', 'Space']) {
    await page.keyboard.press(key)
    const next = key === 'Enter' ? (theme === 'day' ? 'dusk' : 'day') : theme
    await page.waitForFunction(next => {
      const image = document.querySelector('.hero-scene img')
      return document.documentElement.dataset.theme === next && image.naturalWidth &&
        image.currentSrc.includes(next === 'day' ? 'thessaloniki-' : 'thermaic-')
    }, next)
    const current = await header.getAttribute('aria-label')
    assert.equal(current === label, next === theme)
    assert.equal(await sun.getAttribute('aria-label'), current)
  }
  assert.ok(!await page.locator('.harbour-water').isVisible(), 'Reduced motion must stop the water')
}

async function checkCoverPriority(context, origin) {
  const page = await context.newPage()
  try {
    await page.setViewportSize({ width: 1440, height: 1050 })
    await page.clock.install()
    await page.clock.pauseAt(new Date(Date.now() + 1000))
    await page.route(/\/(thermaic|thessaloniki)-/, () => {}) // Stall both sizes.
    const covers = page.locator('.preview-image img')
    for (const scroll of [false, true]) {
      await page.goto(origin, { waitUntil: 'domcontentloaded' })
      await page.clock.runFor(100)
      assert.ok((await page.locator('.preview-image').first().boundingBox()).y < 1050, 'Expected covers in view')
      assert.ok(await covers.evaluateAll(images => images.every(img => !img.currentSrc)),
        'Project screenshots competed with the pending hero')
      if (scroll) await page.evaluate(() => window.scrollBy(0, 50))
      await page.clock.runFor(scroll ? 100 : 1500)
      await page.waitForFunction(() => {
        const images = document.querySelectorAll('.preview-image img')
        return images.length === 3 && Array.from(images).every(img => img.complete && img.naturalWidth)
      }, null, { polling: 20, timeout: 3000 })
    }
  } finally {
    await page.close()
  }
}

async function checkHeroBudget(context, origin, route, width, connection, expected, initial = 'dusk') {
  const page = await context.newPage()
  try {
    await page.setViewportSize({ width, height: 844 })
    await page.addInitScript(({ value, initial }) => {
      Object.defineProperty(navigator, 'connection', { value })
      localStorage.setItem('portfolio-theme', initial)
    }, { value: connection, initial })
    const requests = []
    page.on('request', request => {
      if (/\/(thermaic|thessaloniki)-/.test(request.url())) requests.push(request.url())
    })
    await page.goto(origin + route)
    const images = []
    const themes = ['thermaic', 'thessaloniki']
    if (initial === 'day') themes.reverse()
    for (const theme of themes) {
      if (images.length) {
        await page.locator('.theme-toggle').click()
        // A view transition can swap the picture after the click has returned.
        await page.waitForFunction(previous => document.documentElement.dataset.theme !== previous, initial)
      }
      const image = await page.locator('.hero-scene img').evaluate(async img => {
        await img.decode()
        return img.currentSrc
      })
      assert.ok(image.includes('/' + theme + '-') && image.endsWith('-' + expected + '.avif'), image)
      if (!images.length) {
        const initiator = await page.evaluate(url => performance.getEntriesByName(url)[0]?.initiatorType, image)
        assert.equal(initiator, 'link', 'Expected the matching image to be preloaded on ' + route)
        const [preload, displayed] = await page.evaluate(() => {
          const link = document.querySelector('link[rel="preload"][as="image"]')
          const source = Array.from(document.querySelectorAll('.hero-scene picture source[type="image/avif"]'))
            .find(candidate => !candidate.media || matchMedia(candidate.media).matches)
          return [[link.imageSrcset, link.imageSizes], [source.srcset, source.sizes]]
        })
        assert.deepEqual(preload, displayed, 'Hero preload differs from picture on ' + route + ' at ' + width)
      }
      images.push(image)
      assert.deepEqual(requests, images, 'Unexpected hero request on ' + route)
    }
  } finally {
    await page.close()
  }
}

async function checkDelayedHero(context, origin, mobile) {
  const page = await context.newPage()
  const small = mobile ? 480 : 1120
  const regular = mobile ? 768 : 1560
  const theme = mobile ? 'day' : 'dusk'
  const requests = []
  try {
    await page.setViewportSize({ width: mobile ? 390 : 1440, height: 844 })
    await page.addInitScript(theme => {
      if (location.protocol === 'about:') return
      localStorage.setItem('portfolio-theme', theme)
      Object.defineProperty(navigator, 'connection', { value: { downlink: 10, rtt: 0 } })
      // Simulate the first-byte delay without holding up every QA run.
      const get = performance.getEntriesByType.bind(performance)
      const params = new URL(location.href).searchParams
      const delay = Number(params.get('delay'))
      performance.getEntriesByType = type => type === 'navigation'
        ? [{ fetchStart: 50, responseStart: 50 + delay }] : get(type)
      if (params.has('blocked')) {
        Object.defineProperty(window, 'sessionStorage', { get() { throw new Error('Blocked') } })
      }
    }, theme)
    page.on('request', r => {
      if (/\/(thermaic|thessaloniki)-/.test(r.url())) requests.push(r.url().split('-').pop())
    })
    const visit = async (url, expected, sizes = [expected]) => {
      requests.length = 0
      await page.goto(origin + url)
      await page.waitForFunction(end => {
        const img = document.querySelector('.hero-scene img')
        return img?.complete && img.naturalWidth && img.currentSrc.endsWith(end)
      }, '-' + expected + '.avif', { timeout: 3000 })
      assert.deepEqual(requests, sizes.map(n => n + '.avif'), url)
    }
    await visit('/zh/?delay=999', regular)
    await visit('/zh/?delay=1000', small)
    const until = () => page.evaluate(() => Number(sessionStorage.getItem(artKey)))
    const expiry = await until()
    assert.ok(expiry > 0)
    await visit('/fr/', small)
    assert.equal(await until(), expiry, 'Repeat visits must not keep extending the hint')
    await page.evaluate(() => sessionStorage.setItem(artKey, Date.now() - 1))
    await visit('/it/', regular)
    await visit('/de/?delay=1200&blocked', small)
    await visit('/es/?blocked', regular)
    // Avoid counting the previous document's responsive image on resize.
    await page.goto('about:blank')
    await page.setViewportSize({ width: mobile ? 600 : 1920, height: 844 })
    await visit('/ko/?delay=1100', mobile ? 768 : 1920)
    await page.goto('about:blank')
    await page.setViewportSize({ width: mobile ? 390 : 1440, height: 844 })
    await page.route('**/*-' + small + '.avif', r => r.abort('failed'))
    await visit('/ja/?delay=1100', regular, [small, regular])
    assert.equal(await until(), 0)
  } finally {
    await page.close()
  }
}

async function checkStalledHero(context, origin, width, preferred, fallback, connection, deadline, wait = 160) {
  const page = await context.newPage()
  try {
    await page.setViewportSize({ width, height: 844 })
    // Install the clock before supplying navigation timing: it replaces performance.
    await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
    await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'))
    await page.addInitScript(({ connection, wait }) => {
      Object.defineProperty(navigator, 'connection', { value: connection })
      const get = performance.getEntriesByType.bind(performance)
      performance.getEntriesByType = type => type === 'navigation'
        ? [{ fetchStart: 10, requestStart: 50, responseStart: 50 + wait }] : get(type)
    }, { connection, wait })
    let stalled
    // Leave the preferred request pending until the page closes.
    await page.route('**/*-' + preferred + '.avif', route => { stalled = route.request().url() })
    await page.goto(origin, { waitUntil: 'domcontentloaded' })
    assert.ok(stalled, 'Expected the larger illustration at ' + width + 'px')
    if (width === 600) {
      // Simulate dimensions discovered in the first bytes of an incomplete AVIF.
      await page.locator('.hero-scene img').evaluate(image => {
        const read = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'naturalWidth').get
        Object.defineProperty(image, 'naturalWidth', { get: () => image.complete ? read.call(image) : 600 })
      })
    }
    const expected = stalled.replace('-' + preferred + '.avif', '-' + fallback + '.avif')
    await page.clock.fastForward(deadline - 1)
    assert.equal(await page.evaluate(() => performance.getEntriesByType('resource')
      .filter(r => r.name.endsWith('.avif')).length), 0)
    const backup = page.waitForRequest(expected, { timeout: 3000 })
    await page.clock.fastForward(1)
    await backup
    await page.waitForFunction(expected => {
      const image = document.querySelector('.hero-scene img')
      return image.currentSrc === expected && image.complete && image.naturalWidth > 0
    }, expected, { timeout: 8000 })
    if (fallback > preferred) {
      assert.equal(await page.evaluate(() => sessionStorage.getItem(artKey)), null,
        'A larger backup should not set the small-image hint')
    }
  } finally {
    await page.close()
  }
}

async function checkShowcase(page, route) {
  const labels = await page.locator('.preview').evaluateAll(links => links.map(link => {
    const label = link.querySelector('.preview-link').innerText.trim()
    const benefit = link.querySelector('.preview-benefit')
    return label && link.getAttribute('aria-label').includes(label) &&
      benefit.innerText.trim() && link.getAttribute('aria-describedby') === benefit.id
  }))
  assert.deepEqual(labels, [true, true, true], route + ' missing a project label or benefit')
  assert.equal(await page.locator('.project-brief dd').count(), 9)
  assert.equal(await page.locator('.service summary .service-use:visible').count(), 4)

  // Chromium can skip offscreen Services text under content-visibility: auto.
  await page.locator('#services .service-case').scrollIntoViewIfNeeded()
  await page.waitForFunction(() =>
    document.querySelector('#services .service-case p').checkVisibility({ contentVisibilityAuto: true })
  )
  const example = page.locator('#services').getByRole('article', { name: /Italian Coach/ })
  assert.ok(await example.getByRole('heading', { level: 3, name: /Italian Coach/ }).isVisible(), route)
  const facts = (await example.locator('p').innerText()).replace(/\s/g, '').replaceAll(',', '.')
  assert.match(facts, /PNG.*WebP/, route)
  assert.match(facts, /2\.33M[Bo].*242K[Bo]/, route)
  assert.match(facts, /1672\u00d7941/, route)
  assert.match(facts, /89\.6%/, route)

  // A deferred dialog close must not steal focus from the next project.
  await page.locator('#folio .preview').click()
  const retained = await page.evaluate(async () => {
    const dialog = document.querySelector('.project-dialog')
    const next = document.querySelector('#fleetlight .preview')
    const closed = new Promise(resolve => dialog.addEventListener('close', resolve, { once: true }))
    dialog.close()
    next.focus()
    await closed
    return document.activeElement === next
  })
  assert.ok(retained, route + ' moved focus after closing the preview')
}

async function checkBackupExample(page, route, width) {
  await page.locator('.work-links a[href="#process"]').press('Enter')
  await checkAnchor(page, 'process', route, width)
  await page.waitForFunction(() => document.querySelector('.nav-links a[aria-current]')?.hash === '#process')
  const report = page.locator('#process .job-report')
  const caption = await report.locator('caption').innerText()
  assert.ok(caption.includes('Fleetlight') && caption.includes('Linux'), route + ' missing test case label')
  assert.equal(await report.locator('th[scope="row"]').count(), 3)
  // Fleetlight's test_systemd_jobs_end_to_end fixture, not a customer incident.
  assert.equal(await report.locator('tr:nth-child(2) td').innerText(), '2')
  assert.equal(await report.locator('samp[lang="en"]').innerText(), 'rsync: connection refused')
  const fits = await report.evaluate(el => [el, ...el.querySelectorAll('th,td')].every(
    cell => cell.scrollWidth <= cell.clientWidth + 1
  ))
  assert.ok(fits, route + ' clipped backup example at ' + width + 'px')
}

async function checkWorkflowReview(page, route, width) {
  assert.equal(await page.locator('#process .steps > li').count(), 4)
  const button = page.locator('#process .steps + .workflow-review a.button-primary')
  assert.equal(await button.getAttribute('href'), '#contact')
  if (width === 390) await button.click()
  else await button.press('Enter')
  const target = new URL(page.url())
  assert.equal(target.pathname + target.hash, route + '#contact')
  await page.locator('#contact:target #contact-title').waitFor({ state: 'visible' })
  assert.ok(await page.locator('#contact-title').evaluate(title => {
    const box = title.getBoundingClientRect()
    return box.top >= document.querySelector('.site-header').getBoundingClientRect().bottom &&
      box.bottom <= innerHeight
  }), route + ' missed the contact heading at ' + width + 'px')
}

async function checkUpdates(page, route) {
  const updates = page.locator('#updates')
  const qa = page.locator('#browser-qa')
  const stories = updates.locator('.notes-list > .note details.note-detail')
  const archive = updates.locator('.earlier')
  const visible = updates.locator('.note:visible')
  assert.equal(await visible.count(), 4, route + ' expected four recent notes')
  assert.equal(await stories.count(), 4)
  const process = updates.locator('#workflow-repair a[href="#process"]')
  assert.equal(await process.count(), 1, route + ' missing workflow example link')
  assert.equal(await updates.locator('.note-detail[open]').count(), 0)
  assert.ok(await qa.evaluate(el => !el.open))
  for (const story of await stories.all()) {
    const summary = story.locator('summary')
    await summary.press('Enter')
    assert.ok(await story.locator('p').isVisible(), route + ' release notes failed to open')
    await summary.press('Enter')
  }
  await archive.locator('summary').press('Enter')
  for (const [id, href] of [
    ['epigraphy-research', 'https://github.com/spirosrap/ai-assisted-greek-epigraphy'],
    ['prime-pair-research', 'https://github.com/spirosrap/affine-prime-pairs'],
  ]) {
    const note = archive.locator('#' + id)
    assert.equal(await note.count(), 1, route + ' missing research note ' + id)
    await note.locator('p').scrollIntoViewIfNeeded()
    await note.locator('p').waitFor({ state: 'visible' })
    assert.ok(await note.locator('p').isVisible(), route + ' research summary hidden')
    assert.equal(await note.locator('a[href="' + href + '"]').count(), 1)
    assert.equal(await page.locator('#systems .project-index a[href="' + href + '"]').count(), 1)
  }
  assert.equal(await archive.locator('time[datetime="2026-12-21"]:visible').count(), 4)
  await archive.locator('a[href="#browser-qa"]').first().press('Enter')
  await qa.locator('.qa-links a').first().waitFor({ state: 'visible' })
  await qa.locator('summary').press('Enter')
  await archive.locator('summary').press('Enter')
  assert.equal(await visible.count(), 4, route + ' archive did not collapse')
}

async function checkProjectServices(page) {
  const project = page.url()
  const links = page.locator('.service-links a')
  const destinations = await links.evaluateAll(anchors => anchors.map(a => a.href))
  assert.ok(destinations.length, project + ' has no related service')
  for (const [index, url] of destinations.entries()) {
    await links.nth(index).press('Enter')
    await page.waitForURL(url)
    const summary = page.locator('.service[open]:has(> p:target) summary')
    await summary.waitFor({ state: 'visible' })
    const visible = await summary.evaluate(async el => {
      await document.fonts.ready
      const box = el.getBoundingClientRect()
      return box.top >= document.querySelector('.site-header').getBoundingClientRect().bottom &&
        box.bottom <= innerHeight
    })
    assert.ok(visible, url + ' obscures the service heading at ' + page.viewportSize().width + 'px')
    await page.goto(project)
  }
}

async function checkServicesAfterClose(page, route, width) {
  await page.locator('#folio .preview').click()
  await page.evaluate(async () => {
    const dialog = document.querySelector('.project-dialog')
    const toggle = document.querySelector('.nav-toggle')
    const services = document.querySelector('.nav-links a[href="#services"]')
    const closed = new Promise(resolve => dialog.addEventListener('close', resolve, { once: true }))
    // Navigate in the same task, before the browser delivers the close event.
    dialog.close()
    if (!toggle.hidden) toggle.click()
    services.focus()
    services.click()
    await closed
  })
  const context = route + ' after closing Folio at ' + width + 'px'
  assert.equal(new URL(page.url()).hash, '#services', context)
  await checkAnchor(page, 'services', route, width)
  assert.equal(await page.locator('#folio .case-study').count(), 1, context)
  await page.keyboard.press('Tab')
  assert.ok(await page.locator('.service summary').first().evaluate(el => document.activeElement === el), context)
}

async function checkBackToTop(page, route) {
  // Repeat the same fragment after changing the motion preference in place.
  for (const reducedMotion of ['no-preference', 'reduce']) {
    await page.emulateMedia({ reducedMotion })
    const { from, immediately } = await page.locator('.back-top').evaluate(link => {
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })
      const from = window.scrollY
      link.click()
      return { from, immediately: window.scrollY }
    })
    assert.ok(from > 0, route + ' did not start below the fold')
    assert.equal(new URL(page.url()).hash, '#top')
    if (reducedMotion === 'reduce') {
      assert.equal(immediately, 0, route + ' animated with reduced motion')
    } else {
      assert.ok(immediately > 0, route + ' skipped the return animation')
      // Allow time for the browser to paint the final frame after the 200 ms cap.
      await page.waitForFunction(() => window.scrollY === 0, null, { timeout: 400 })
    }
  }
}

async function checkEarlyHeroFailure(context, origin, html) {
  const page = await context.newPage()
  try {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'connection', { value: { downlink: 10 } })
      localStorage.setItem('portfolio-theme', 'dusk')
    })
    // Block the parser after the preload. The smaller file must start before
    // the body exists, and the eventual picture must reuse that same request.
    const body = html.replace('</script>', '</script><script src="/hold.js"></script>')
    await page.route(origin + '/zh/', route => route.fulfill({ contentType: 'text/html;charset=utf-8', body }))
    let release
    const blocked = new Promise(resolve => { release = resolve })
    await page.route('**/hold.js', async route => {
      await blocked
      await route.fulfill({ contentType: 'text/javascript', body: '' })
    })
    const requests = []
    page.on('request', request => {
      if (/\/(thermaic|thessaloniki)-/.test(request.url())) requests.push(new URL(request.url()).pathname)
    })
    await page.route('**/*-1560.avif', route => route.abort('failed'))
    const small = '/assets/thermaic-v2011-1120.avif'
    await page.goto(origin + '/zh/', { waitUntil: 'commit' })
    // The blocked document need not produce animation frames yet.
    await page.waitForFunction(() => typeof recoveredArt === 'string', null, { polling: 25, timeout: 5000 })
    assert.equal(await page.locator('.hero-scene').count(), 0)
    release()
    await page.waitForLoadState('load')
    await page.waitForFunction(url => {
      const img = document.querySelector('.hero-scene img')
      return img?.complete && img.naturalWidth && img.currentSrc === url
    }, origin + small, { timeout: 5000 })
    assert.deepEqual(requests, ['/assets/thermaic-v2011-1560.avif', small])
    assert.equal(await page.evaluate(() => {
      const source = document.querySelector('.hero-scene picture source[type]:not([media])')
      return source.srcset.split(',').length
    }), 1)
    assert.equal(await page.evaluate(() => {
      const template = document.querySelector('#dusk').content
      return template.querySelector('source[type]:not([media])').srcset.split(',').length
    }), 3)
  } finally {
    await page.close()
  }
}

async function checkFailedHero(context, origin, width, preferred, fallback) {
  const page = await context.newPage()
  try {
    await page.setViewportSize({ width, height: 900 })
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'connection', { value: { downlink: 10 } })
      localStorage.setItem('portfolio-theme', 'day')
    })
    // An explicit error should recover without waiting for the stall timer.
    await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
    await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'))
    const requests = []
    page.on('request', request => {
      if (/\/(thermaic|thessaloniki)-/.test(request.url())) requests.push(new URL(request.url()).pathname)
    })
    await page.route('**/*-' + preferred + '.avif', route => route.abort('failed'))
    const prefix = width <= 760 ? '/assets/thessaloniki-mobile-v2011-' : '/assets/thessaloniki-v2011-'
    const expected = prefix + fallback + '.avif'
    await page.goto(origin + '/es/')
    await page.waitForFunction(expected => {
      const hero = document.querySelector('.hero-scene img')
      return hero.complete && hero.naturalWidth > 0 && hero.currentSrc.endsWith(expected)
    }, expected, { timeout: 5000 })
    assert.deepEqual(requests, [prefix + preferred + '.avif', expected])
  } finally {
    await page.close()
  }
}

async function checkInterruptedHero(context, origin, persistent) {
  const page = await context.newPage()
  try {
    await page.setViewportSize({ width: 600, height: 844 })
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'connection', { value: { downlink: 10, rtt: 100 } })
      Object.defineProperty(navigator, 'onLine', { configurable: true, value: false })
      localStorage.setItem('portfolio-theme', 'dusk')
    })
    const requests = []
    await page.route('**/*-mobile-*.avif', route => {
      requests.push(new URL(route.request().url()).pathname)
      return persistent || requests.length < 3 ? route.abort('failed') : route.fallback()
    })
    await page.goto(origin + '/ko/')
    const primary = '/assets/thermaic-mobile-v2011-768.avif'
    const small = '/assets/thermaic-mobile-v2011-480.avif'
    assert.deepEqual(requests, [primary], 'Recovery should wait for the connection')
    let attempts = 0
    const retry = page.waitForRequest(request => request.url().endsWith(small) && ++attempts === 2,
      { timeout: 3000 })
    await page.evaluate(() => {
      delete navigator.onLine
      window.dispatchEvent(new Event('online'))
    })
    await retry
    if (persistent) {
      // Allow another retry interval to pass to catch unbounded requests.
      await page.waitForTimeout(650)
    } else {
      await page.waitForFunction(small => {
        const image = document.querySelector('.hero-scene img')
        return image.complete && image.naturalWidth > 0 && image.currentSrc.endsWith(small)
      }, small, { timeout: 3000 })
    }
    assert.deepEqual(requests, [primary, small, small])
  } finally {
    await page.close()
  }
}

async function checkLanguageIntent(context, origin) {
  const page = await context.newPage()
  try {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'connection', { value: { effectiveType: '4g', downlink: 10 } })
    })
    await page.goto(origin)
    const menu = page.locator('.language-menu')
    const marked = menu.locator('a[data-prefetch]')
    await menu.locator('summary').focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('Tab')
    await page.waitForTimeout(320)
    assert.equal(await marked.count(), 0, 'Current language should not be prefetched')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    await marked.waitFor({ timeout: 2500 })
    assert.equal(await marked.count(), 1)
    assert.equal(await marked.getAttribute('hreflang'), 'it')
    await page.keyboard.press('Escape')
    assert.equal(await marked.count(), 0, 'Leaving the menu should clear the hint')
    await page.evaluate(() => { navigator.connection.saveData = true })
    await page.keyboard.press('Enter')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    await page.waitForTimeout(320)
    assert.equal(await page.evaluate(() => document.activeElement.hreflang), 'el')
    assert.equal(await marked.count(), 0, 'Data Saver should suppress keyboard prefetch')
    await page.evaluate(() => Object.assign(navigator.connection, { saveData: false, downlink: 2 }))
    await page.keyboard.press('Tab')
    await page.waitForTimeout(320)
    assert.equal(await page.evaluate(() => document.activeElement.hreflang), 'it')
    assert.equal(await marked.count(), 0, 'Slow links should suppress keyboard prefetch')
  } finally {
    await page.close()
  }
}

async function checkSite(playwrightModule) {
  const browser = await launchBrowser(playwrightModule)
  try {
    const files = JSON.parse(execFileSync('python3', ['-B', '-c', [
      'from scripts.deploy import collect, PUBLIC_PAGES, PROJECT_PAGES',
      'import json',
      'files = collect()',
      'pages = {"/"+route: dict(language=lang, html=files[name].decode(), project=name in PROJECT_PAGES)',
      '         for name, (lang, route) in PUBLIC_PAGES.items()}',
      'print(json.dumps({"pages": pages,',
      '                  "assets": ["/"+name for name in files if name.startswith("assets/")]}))'
    ].join('\n')], { cwd: site, maxBuffer: 8 * 1024 * 1024 }))
    const context = await browser.newContext({ reducedMotion: 'reduce', serviceWorkers: 'block' })
    const origin = 'https://portfolio.test'
    const assets = new Set(files.assets)
    const errors = []
    const serve = route => {
      const { origin: source, pathname } = new URL(route.request().url())
      if (source === origin && Object.hasOwn(files.pages, pathname)) {
        return route.fulfill({ contentType: 'text/html;charset=utf-8', body: files.pages[pathname].html })
      }
      if (source === origin && assets.has(pathname)) {
        return route.fulfill({ path: path.join(site, pathname) })
      }
      errors.push('Blocked unexpected request to ' + source + pathname)
      return route.abort()
    }
    await context.route('**/*', serve)
    const widths = [1440, 1024, 900, 768, 390, 360, 320]
    let checked = 0
    for (const [route, { language, project }] of Object.entries(files.pages)) {
      const page = await context.newPage()
      await page.setViewportSize({ width: 390, height: 844 })
      page.setDefaultTimeout(8000)
      page.on('pageerror', error => errors.push(language + ' ' + error.message))
      page.on('request', request => {
        if (request.resourceType() === 'font') {
          errors.push(route + ' requested ' + request.url() + ' at ' + page.viewportSize().width + 'px')
        }
      })
      await page.goto(origin + route)
      assert.equal(await page.locator('html').getAttribute('lang'), language)
      if (!project) {
        assert.equal(await page.locator('#updates').evaluate(el => getComputedStyle(el).contentVisibility), 'auto')
        await checkOffscreenCover(page, 390)
        if (language === 'zh') await checkOffscreenCover(page, 1440)
        await checkShowcase(page, route)
        const clock = page.locator('.local-time time[datetime]')
        await clock.waitFor({ state: 'visible' })
        const [stamp, time] = await clock.evaluate(el => [el.dateTime, el.textContent])
        assert.equal(time, new Date(stamp).toLocaleTimeString('en-GB', {
          timeZone: 'Europe/Athens', hour: '2-digit', minute: '2-digit'
        }), route + ' shows the wrong local time')
      }
      for (const width of widths) {
        await page.setViewportSize({ width, height: width < 768 ? 844 : 900 })
        const images = project ? '.case-study img' : '.hero img'
        await page.waitForFunction(selector => {
          const elements = Array.from(document.querySelectorAll(selector))
          return elements.length > 0 && elements.every(img => img.complete && img.naturalWidth > 0)
        }, images)
        const overflow = await page.evaluate(async () => {
          await document.fonts.ready
          return document.documentElement.scrollWidth - innerWidth
        })
        assert.ok(overflow <= 1, route + ' overflows at ' + width + 'px')
        // Clipping the decorative corners must not hide a translated label.
        const clipped = await page.locator('.button:visible, .nav-contact:visible').evaluateAll(links =>
          links.filter(a => a.scrollWidth > a.clientWidth + 1 || a.scrollHeight > a.clientHeight + 1)
            .map(a => a.textContent.trim()))
        assert.deepEqual(clipped, [], route + ' clipped button at ' + width + 'px')
        if (!project) {
          const covers = await page.locator('.preview').evaluateAll(links => links.map(link => {
            const box = selector => link.querySelector(selector).getBoundingClientRect()
            const image = box('.preview-image')
            return image.height > 0 && box('.preview-label').bottom <= image.top + 1 &&
              image.bottom <= box('.preview-benefit').top + 1
          }))
          assert.deepEqual(covers, [true, true, true], route + ' project cover layout at ' + width + 'px')
        }
        if (project && width === 320) await checkProjectServices(page)
        if (width === 390 || width === 1440) {
          assert.ok((await page.screenshot()).length > 0)
          if (project) {
            assert.equal(await page.locator('.project-brief dd:visible').count(), 3)
            await page.locator('.theme-toggle').click()
          } else {
            await checkSolarSwitch(page)
            await checkHeaderOrder(page, route, width)
            await checkBackupExample(page, route, width)
            await checkWorkflowReview(page, route, width)
            const [id, slug] = width === 390 ? ['plex', 'plex-open'] : ['folio', 'folio']
            const preview = page.locator('#' + id + ' .preview')
            assert.equal(await preview.getAttribute('href'), slug + '/')
            await preview.click()
            await page.locator('.project-dialog[open]').waitFor()
            assert.equal(new URL(page.url()).hash, '#' + id)
            assert.equal(await page.locator('.project-dialog .project-links a').first().getAttribute('href'), slug + '/')
            await page.keyboard.press('Escape')
            await page.locator('.project-dialog[open]').waitFor({ state: 'detached' })
            if (width === 390) await page.locator('.nav-toggle').click()
            await page.locator('.nav-links a[href="#updates"]').click()
            await checkAnchor(page, 'updates', route, width)
            await checkUpdates(page, route)
            await checkServicesAfterClose(page, route, width)
            await page.goto(origin + route)
            if (width === 390) await checkServicesRow(page, route, width)
          }
        }
        checked++
      }
      await checkBackToTop(page, route)
      await page.locator('.language-menu summary').click()
      // Include any faces added dynamically for accented language names.
      const faces = await page.evaluate(async () => (await document.fonts.ready).size)
      assert.equal(faces, 0, route + ' registered web fonts')
      if (project) {
        const slug = route.split('/').at(-2)
        await page.locator('.language-menu a:not([aria-current])').first().click()
        assert.ok(page.url().endsWith('/' + slug + '/'))
        assert.notEqual(await page.locator('html').getAttribute('lang'), language)
      }
      await page.close()
    }
    await checkLanguageIntent(context, origin)
    await checkHeroBudget(context, origin, '/ko/', 1440, { downlink: 1 }, 1120)
    await checkHeroBudget(context, origin, '/el/', 1440, { downlink: 2 }, 1120)
    await checkHeroBudget(context, origin, '/ja/', 600, { downlink: 1.5 }, 480)
    await checkHeroBudget(context, origin, '/zh/', 1440, { downlink: 2.1 }, 1560)
    await checkHeroBudget(context, origin, '/', 1440, { downlink: 3, effectiveType: '3g' }, 1120)
    await checkHeroBudget(context, origin, '/es/', 600, { downlink: 3, effectiveType: '3g' }, 480)
    await checkHeroBudget(context, origin, '/fr/', 600, { effectiveType: '2g' }, 480)
    await checkHeroBudget(context, origin, '/ja/', 600, { effectiveType: 'slow-2g' }, 480)
    await checkHeroBudget(context, origin, '/it/', 600, { downlink: 3, effectiveType: '4g' }, 768)
    await checkHeroBudget(context, origin, '/fr/', 1440, { downlink: 4, rtt: 150 }, 1120, 'day')
    await checkHeroBudget(context, origin, '/fr/', 1440, { downlink: 4.1, rtt: 150 }, 1560)
    await checkHeroBudget(context, origin, '/es/', 1440, { downlink: 4, rtt: 100 }, 1560)
    await checkHeroBudget(context, origin, '/de/', 1920, { downlink: 3, rtt: 200 }, 1920)
    await checkHeroBudget(context, origin, '/es/', 600, { downlink: 3, rtt: 200 }, 768)
    const retina = await browser.newContext({ deviceScaleFactor: 3, isMobile: true })
    await retina.route('**/*', serve)
    await checkHeroBudget(retina, origin, '/es/', 390, { downlink: 3, rtt: 200 }, 480)
    await checkHeroBudget(retina, origin, '/zh/', 390, { downlink: 3, rtt: 100 }, 768, 'day')
    await checkDelayedHero(retina, origin, true)
    await checkStalledHero(retina, origin, 390, 768, 480, { downlink: 10, rtt: 150 }, 300)
    await retina.close()
    await checkDelayedHero(context, origin, false)
    await checkHeroBudget(context, origin, '/de/', 1440, { saveData: true, downlink: 10 }, 1120)
    await checkHeroBudget(context, origin, '/it/', 600, { downlink: 0.5 }, 480)
    await checkHeroBudget(context, origin, '/fr/', 600, { saveData: true }, 480)
    await checkHeroBudget(context, origin, '/zh/', 760, { downlink: 10 }, 768, 'day')
    await checkHeroBudget(context, origin, '/de/', 600, { saveData: true }, 480, 'day')
    await checkHeroBudget(context, origin, '/fr/', 761, undefined, 1120, 'day')
    await checkHeroBudget(context, origin, '/ja/', 1440, { downlink: 10 }, 1560, 'day')
    await checkHeroBudget(context, origin, '/es/', 1920, { downlink: 10 }, 1920, 'day')
    await checkHeroBudget(context, origin, '/el/', 1920, { saveData: true }, 1120, 'day')
    await checkHeroBudget(context, origin, '/', 1440, undefined, 1560)
    await checkHeroBudget(context, origin, '/', 600, { downlink: 0 }, 768)
    // Run the real-time retries before the stall tests pause the shared context's clock.
    await checkEarlyHeroFailure(context, origin, files.pages['/zh/'].html)
    await checkInterruptedHero(context, origin, false)
    await checkInterruptedHero(context, origin, true)
    await checkFlight(context, origin)
    await checkCoverPriority(context, origin)
    await checkStalledHero(context, origin, 600, 768, 480, { downlink: 10, rtt: 150 }, 450)
    await checkStalledHero(context, origin, 1440, 1560, 1120, { downlink: 5, rtt: 0 }, 300, 200)
    await checkStalledHero(context, origin, 1440, 1560, 1120, { downlink: 5, rtt: 0 }, 450, 201)
    await checkStalledHero(context, origin, 1440, 1560, 1120, { downlink: 5, rtt: 0 }, 450, 0)
    await checkStalledHero(context, origin, 390, 480, 768, { downlink: 10, rtt: 0 }, 1000)
    await checkStalledHero(context, origin, 1024, 1120, 1560, { downlink: 10, rtt: 0 }, 1000)
    await checkStalledHero(context, origin, 600, 768, 480, { downlink: 3, rtt: 100 }, 600)
    await checkStalledHero(context, origin, 1440, 1560, 1120, { downlink: 5, rtt: 200 }, 600)
    await checkStalledHero(context, origin, 1440, 1560, 1120, { downlink: 10, rtt: 300 }, 1000)
    await checkStalledHero(context, origin, 600, 768, 480, undefined, 1000)
    await checkFailedHero(context, origin, 1440, 1560, 1120)
    await checkFailedHero(context, origin, 390, 480, 768)
    await checkFailedHero(context, origin, 1024, 1120, 1560)
    assert.deepEqual(errors, [])
    console.log('Passed ' + checked + ' layouts across ' + Object.keys(files.pages).length + ' pages in Chromium ' + browser.version())
  } finally {
    await browser.close()
  }
}

async function main(playwrightModule) {
  try {
    await checkSite(playwrightModule)
  } catch (error) {
    console.error(error.message)
    process.exitCode = error.code === 'BROWSER_ACCESS_REQUIRED' ? 77 : 1
  }
}

module.exports = { launchBrowser, main }
if (require.main === module) main()
