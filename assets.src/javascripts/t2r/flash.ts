enum Type {
  Notice = 'notice',
  Error = 'error',
  Warning = 'warning'
}

/**
 * Displays a rails-style flash message.
 */
function message(text: string, type: Type = Type.Notice): void {
  const html = text.trim()

  // Several requests can fail for the same reason, e.g. when importing many
  // entries; show each message only once.
  const normalized = $('<div />').html(html).html()
  const isShown = $(`#content > .flash.t2r.${type}`)
    .toArray()
    .some((el) => el.innerHTML === normalized)
  if (isShown) return

  $('#content').prepend(`<div class="flash t2r ${type}">${html}</div>`);
}

export function error(text: string): void {
  message(text, Type.Error)
}

export function warning(text: string): void {
  message(text, Type.Warning)
}

export function notice(text: string): void {
  message(text, Type.Notice)
}

/**
 * Clears all flash messages.
 */
export function clear(): void {
  $('.t2r.flash').remove();
}
