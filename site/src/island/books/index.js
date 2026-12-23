import './books.css'
import works from '../../data/works.json'
import { setupHero } from './stage.js'

const arrow = '<svg aria-hidden="true" viewBox="0 0 42 32" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="5"><path d="M5 18Q17 13 36 16M24 4L37 16 25 28"/></svg>'
const credit = work => [work.category, work.author].filter(Boolean).join(' · ')
const artwork = work => `<img src="${work.cover}" alt="" draggable="false" width="1440" height="810">`

function media(work) {
  if (work.category === 'AI短剧') {
    return `<video controls playsinline preload="metadata" poster="${work.cover}" aria-label="${work.title}" src="${work.url}"></video>`
  }
  if (work.category === '播客') {
    return `${artwork(work)}<audio controls preload="none" aria-label="${work.title}第一期" src="${work.audioUrl}"></audio>`
  }
  return artwork(work)
}

function openWork(dialog, work, card) {
  const details = dialog.querySelector('.bk-details')
  const target = work.playUrl || work.url
  const label = work.category === '播客' ? '在小宇宙收听' : work.action
  details.innerHTML = `
    <div class="bk-art">${media(work)}</div>
    <div class="bk-text">
      <small>${credit(work)}</small>
      ${work.coverNote ? `<small> · ${work.coverNote}</small>` : ""}<h2 id="bk-name">${work.title}</h2>
      <p>${work.description}</p>
      ${work.category === 'AI短剧' ? '' : `<a class="bk-button" href="${target}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`}
    </div>`
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const before = card.getBoundingClientRect()
  dialog.showModal()
  dialog.scrollTop = 0
  const after = dialog.getBoundingClientRect()
  const start = {
    transform: `translate(${before.left+before.width/2 - after.left-after.width/2}px, ${before.top+before.height/2-after.top-after.height/2}px) scale(${before.width / after.width},${before.height / after.height}) rotate(-4deg)`,
    opacity: 0
  }
  const end = {transform: 'none', opacity: 1}
  const options = {duration: reduced ? 0 : 340, easing: 'cubic-bezier(.24,.78,.18,1)'}
  const animation = dialog.animate([start, end], options)
  function close(event) {
    event.preventDefault()
    if (dialog.dataset.closing) return
    dialog.dataset.closing = 'true'
    details.querySelector('video,audio')?.pause()
    animation.cancel()
    dialog.animate([end,start], {...options,duration: reduced ? 0 : 230}).onfinish = () => {
      dialog.close()
      details.replaceChildren()
      delete dialog.dataset.closing
      if (card.isConnected) card.focus({preventScroll:true})
    }
  }
  dialog.oncancel = close
  dialog.onclick = event => {
    const rect = dialog.getBoundingClientRect()
    if (event.target.closest('.bk-back') || event.clientX < rect.left || event.clientX > rect.right ||
       event.clientY < rect.top || event.clientY > rect.bottom) close(event)
  }
}

export function mountBooks(container) {
  const shelf = document.createElement('section')
  shelf.className = 'bk-shelf'
  shelf.setAttribute('aria-label','学生作品书架')
  shelf.innerHTML = `
    <div class="bk-stage" data-stage>
      <img class="bk-plank" src="/img/plank.svg" aria-hidden="true" alt="">
      <canvas class="stage-canvas" data-stage-canvas aria-hidden="true"></canvas>
      <div class="stage-track" data-stage-track>
        ${works.map((work,i) => `
          <button class="slide" type="button" data-slide="${i}" ${i === 0 ? 'data-active' : 'tabindex="-1"'}
            aria-haspopup="dialog" aria-label="查看作品《${work.title}》">
            <span class="slide-cover">${artwork(work)}</span>
          </button>`).join('')}
      </div>
    </div>
    <div class="bk-nav">
      <button type="button" data-stage-prev aria-label="上一个作品">${arrow}</button>
      <span aria-hidden="true"><b data-current>01</b> / 07</span>
      <button type="button" data-stage-next aria-label="下一个作品">${arrow}</button>
    </div>
    <div class="bk-caption">
      ${works.map((work,i) => `
        <article data-info="${i}" ${i === 0 ? 'data-active' : ''}>
          <h3>${work.title}</h3>
          <small>${credit(work)}</small>
          <p>${work.description}</p>
        </article>`).join('')}
    </div>
    <button type="button" class="bk-button" data-stage-open aria-haspopup="dialog">打开作品 ${arrow}</button>
    <span class="bk-announcement" aria-live="polite" data-stage-live></span>`
  container.replaceChildren(shelf)
  const dialog = document.createElement('dialog')
  dialog.className = 'bk-dialog'
  dialog.setAttribute('aria-labelledby','bk-name')
  dialog.innerHTML = `<button type="button" autofocus class="bk-back">← 回到书架</button><div class="bk-details"></div>`
  document.body.append(dialog)
  const stage = setupHero(shelf, works)
  shelf.querySelectorAll('[data-slide]').forEach((slide,i) => {
    slide.onclick = () => {
      if (!slide.hasAttribute('data-active')) stage.goTo(i)
      else openWork(dialog, works[i], slide)
    }
  })
  return () => {
    stage.teardown()
    dialog.close()
    dialog.remove()
    shelf.remove()
  }
}
