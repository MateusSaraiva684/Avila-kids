export function requirePrivateTerminal() {
  if (!process.stdin.isTTY || !process.stdout.isTTY || !process.stderr.isTTY) throw new Error('Use seu terminal privado, sem redirecionamento de entrada ou saída.')
}
export async function privatePrompt(label, hidden = false) {
  requirePrivateTerminal()
  process.stderr.write(label + ': ')
  process.stdin.setRawMode(true); process.stdin.setEncoding('utf8'); process.stdin.resume()
  return new Promise((resolve, reject) => {
    let value = ''
    const finish = () => { process.stdin.off('data', read); process.stdin.setRawMode(false); process.stdin.pause(); process.stderr.write('\n') }
    function read(chunk) {
      for (const c of chunk) {
        if (c === '\u0003' || c === '\u0004') { finish(); reject(new Error('Cancelado.')); return }
        if (c === '\r' || c === '\n') { finish(); resolve(value); return }
        if (c === '\u007f' || c === '\b') { if (value.length) { value = value.slice(0, -1); if (!hidden) process.stderr.write('\b \b') } }
        else if (c >= ' ') { value += c; if (!hidden) process.stderr.write(c) }
      }
    }
    process.stdin.on('data', read)
  })
}
