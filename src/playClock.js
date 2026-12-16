import {icon} from './icons.js'
import {CLOCK_MESSAGES, CLOCK_NOTICE_MS, clockLabel, finalNotice, playClockStage} from './playClockRules.js'
import {play as playSound} from './sound.js'
import './playClock.css'

// Countdown under the top-left avatar and its speech-bubble notices.
// update(state, visible) is driven by main.js#syncLimit, once per playLimit tick.
// The whole widget lives at the end of <body> as a manual popover, so it sits in
// the browser's top layer above page masks and panels.
export function createPlayClock() {
  const root = document.createElement('div')
  root.className = 'play-clock'
  root.hidden = true
  const hasPopover = typeof root.showPopover === 'function'
  if (hasPopover) root.setAttribute('popover', 'manual')
  root.innerHTML =
    '<span class="play-clock-chip" role="timer" aria-live="off">' + icon('clock') +
      '<span class="play-clock-text"></span></span>' +
    '<div class="play-bubble" role="status" aria-live="polite" hidden></div>'
  document.body.append(root)

  const chip = root.querySelector('.play-clock-chip')
  const label = root.querySelector('.play-clock-text')
  const bubble = root.querySelector('.play-bubble')

  let key = ''
  let stage = -1
  let timer = 0
  let kind = ''
  let visible = false
  let baseRemaining = 0
  let baseAt = 0
  let raf = 0
  let shownText = ''
  let shownRoot = false
  let popoverOpen = false

  // Re-entering the top layer last puts the clock above any dialog/backdrop
  // that was opened after it. Manual popovers do not light-dismiss.
  function promote() {
    if (!hasPopover) return
    try {
      if (popoverOpen) root.hidePopover()
      root.showPopover()
      popoverOpen = true
    } catch { popoverOpen = false }
  }

  function setRootShown(show) {
    if (show === shownRoot) return
    shownRoot = show
    if (show) {
      root.hidden = false
      promote()
    } else {
      if (hasPopover && popoverOpen) {
        try { root.hidePopover() } catch {}
        popoverOpen = false
      }
      root.hidden = true
    }
  }

  function hideBubble() {
    if (timer) { clearTimeout(timer); timer = 0 }
    bubble.hidden = true
    bubble.classList.remove('show', 'final')
    bubble.textContent = ''
    kind = ''
  }

  function showNotice(text, nextKind) {
    if (timer) { clearTimeout(timer); timer = 0 }
    playSound('remind')
    bubble.textContent = text
    bubble.hidden = false
    bubble.classList.toggle('final', nextKind === 'final')
    // Restart the pop/shake animation even when a later stage replaces the bubble.
    bubble.classList.remove('show')
    void bubble.offsetWidth
    bubble.classList.add('show')
    promote()
    kind = nextKind
    if (nextKind === 'milestone') {
      timer = setTimeout(() => {
        timer = 0
        if (kind === 'milestone') hideBubble()
      }, CLOCK_NOTICE_MS)
    }
  }

  function paint(remaining) {
    const text = clockLabel(remaining)
    if (text !== shownText) {
      shownText = text
      label.textContent = '剩余 ' + text
      chip.setAttribute('aria-label', '今天剩余游玩时间 ' + text)
    }
    root.classList.toggle('warning', remaining <= 60 * 1000)
    root.classList.toggle('final', remaining <= 10 * 1000)
  }

  function apply(remaining) {
    paint(remaining)
    const next = playClockStage(remaining)
    if (next > stage) {
      stage = next
      if (next === 4) showNotice(finalNotice(remaining), 'final')
      else if (next > 0) showNotice(CLOCK_MESSAGES[next], 'milestone')
    } else if (next < stage) {
      stage = next
      hideBubble()
    } else if (next === 4 && kind === 'final') {
      // Update the digits every second without restarting the pop-in or chime.
      // If a dialog was opened meanwhile, re-enter the top layer so the bubble
      // stays above its backdrop.
      const text = finalNotice(remaining)
      if (bubble.textContent !== text) {
        bubble.textContent = text
        if (document.querySelector('dialog[open]')) promote()
      }
    }
  }

  // The playLimit store only ticks about once a second. Estimate between ticks
  // with rAF so the last-ten-seconds digits step 10, 9, 8 ... without skipping.
  function loop() {
    raf = 0
    if (!visible) return
    const remaining = Math.max(0, baseRemaining - (performance.now() - baseAt))
    apply(remaining)
    raf = requestAnimationFrame(loop)
  }

  function stopLoop() {
    if (raf) { cancelAnimationFrame(raf); raf = 0 }
  }

  function reset() {
    stage = -1
    hideBubble()
  }

  // A dialog opening later would otherwise sit above the popover. Dialogs fire
  // `toggle` when their open state changes; re-enter the top layer last.
  document.addEventListener('toggle', ev => {
    const target = ev.target
    if (shownRoot && target?.tagName === 'DIALOG' && target.open) promote()
  }, true)

  function update(state, show) {
    visible = Boolean(show && state && state.storageOk && !state.locked)
    if (!visible) {
      setRootShown(false)
      stopLoop()
      if (key || stage !== -1) { key = ''; reset() }
      return
    }
    setRootShown(true)
    baseRemaining = Math.max(0, state.remainingMs)
    baseAt = performance.now()
    const nextKey = (state.day || '') + '|' + (state.limit ?? '')
    if (nextKey !== key) {
      key = nextKey
      reset()
    }
    apply(baseRemaining)
    if (!raf) raf = requestAnimationFrame(loop)
  }

  return {update, root}
}
