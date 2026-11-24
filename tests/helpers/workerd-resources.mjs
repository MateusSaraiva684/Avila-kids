import { readFile, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'

/** Linux, somente teste local: CPU/RSS do processo workerd próprio, não CPU faturada por isolate. */
export async function resourceSampler(rootPid) {
  if (process.platform !== 'linux') throw new Error('Local resource sampling requires Linux')
  const ticksPerSecond = Number(execFileSync('getconf', ['CLK_TCK'], { encoding: 'utf8' }).trim())
  if (!Number.isFinite(ticksPerSecond) || ticksPerSecond <= 0) throw new Error('Clock tick resolution unavailable')
  async function find(pid) {
    try {
      const argv0 = (await readFile(`/proc/${pid}/cmdline`, 'utf8')).split('\0')[0]
      if (argv0?.split('/').at(-1) === 'workerd') return pid
      const childText = await readFile(`/proc/${pid}/task/${pid}/children`, 'utf8')
      for (const child of childText.trim().split(/\s+/).filter(Boolean)) { const target = await find(Number(child)); if (target) return target }
    }
    catch { /* Only inspect the owned subprocess tree. */ }
  }
  const pid = await find(rootPid)
  if (!pid) throw new Error('Owned workerd process not found')
  const records = []
  let requestPeak = 0
  async function snapshot() {
    const [stat, status] = await Promise.all([readFile(`/proc/${pid}/stat`, 'utf8'), readFile(`/proc/${pid}/status`, 'utf8')])
    const fields = stat.slice(stat.lastIndexOf(')') + 2).trim().split(/\s+/)
    const ticks = Number(fields[11]) + Number(fields[12])
    const rssBytes = Number(status.match(/^VmRSS:\s+(\d+)/m)?.[1] ?? 0) * 1024
    requestPeak = Math.max(requestPeak, rssBytes)
    return { ticks, rssBytes }
  }
  return {
    async measure(path, operation) {
      requestPeak = 0
      const before = await snapshot()
      const started = performance.now()
      const sampler = setInterval(() => { snapshot().catch(() => {}) }, 10)
      try {
        const response = await operation()
        await response.clone().arrayBuffer()
        const after = await snapshot()
        records.push({ path, status: response.status, workerdProcessCpuMs: (after.ticks - before.ticks) * 1000 / ticksPerSecond, wallMs: Math.round((performance.now() - started) * 100) / 100, workerdProcessPeakRssBytes: requestPeak })
        return response
      }
      finally { clearInterval(sampler) }
    },
    async save(path) {
      const report = { method: 'Linux /proc process CPU user+system and RSS, own workerd child only', cpuTickResolutionMs: 1000 / ticksPerSecond, memorySamplingMs: 10, scope: 'full Nuxt Workers build plus emulated D1/internal workerd isolates; sequential requests', cloudflareBilledCpu: false, isolatedHeapMeasurement: false, approvalForWorkersFree: false, realEmailsSent: false, remoteRequests: false, records }
      await writeFile(path, JSON.stringify(report, null, 2) + '\n')
      return { samples: records.length, cpuTickResolutionMs: report.cpuTickResolutionMs, remoteFreeApproved: false }
    },
  }
}
