export const htmlToDom = (html: string) => {
  const templateDom = document.createElement('template')
  templateDom.innerHTML = html
  window.document.body.appendChild(templateDom.content)
}

/**
 * Phone or tablet. Chrome on Android tablets often sends a desktop user agent,
 * so a touch screen as the main pointer also counts.
 */
export const isMobile =
  /Android|webOS|iPhone|iPad|iPod|BlackBerry/i.test(navigator.userAgent) ||
  (navigator.maxTouchPoints > 0 &&
    !!window.matchMedia &&
    window.matchMedia('(pointer: coarse)').matches)
