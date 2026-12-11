/**
 * Dashboard page – every widget is rendered from assets/static/data/data.json.
 * Swap DATA_URL for a real API endpoint and the rest keeps working.
 */
const DATA_URL = "assets/static/data/data.json"
const PRIMARY = "#435ebe"

const charts = {}
let state = null

// ---------- helpers ----------
const $ = (sel) => document.querySelector(sel)

/** Build an element safely (textContent only, so JSON values can't inject HTML). */
function el(tag, { className, text, attrs } = {}, children = []) {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text !== undefined) node.textContent = text
  if (attrs) Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v))
  children.forEach((c) => node.appendChild(c))
  return node
}

const nf = new Intl.NumberFormat("en-US")
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 })

function timeAgo(iso) {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.round(diff / 60000)
  if (mins < 1) return "just now"
  if (mins < 60) return `${mins} min ago`
  const hrs = Math.round(mins / 60)
  if (hrs < 24) return `${hrs} h ago`
  const days = Math.round(hrs / 24)
  if (days < 30) return `${days} d ago`
  return new Date(iso).toLocaleDateString()
}

// ---------- renderers ----------
function renderProfile({ profile }) {
  $("#profile-card").replaceChildren(
    el("div", { className: "avatar avatar-xl" }, [
      el("img", { attrs: { src: profile.avatar, alt: profile.name } }),
    ]),
    el("div", { className: "ms-3 name" }, [
      el("h5", { className: "font-bold", text: profile.name }),
      el("h6", { className: "text-muted mb-0", text: profile.handle }),
    ])
  )
}

function renderStats({ stats }) {
  const cols = stats.map((s) => {
    const up = s.change >= 0
    const badge = el("span", {
      className: `badge bg-light-${up ? "success" : "danger"} text-${up ? "success" : "danger"} ms-1`,
      text: `${up ? "▲" : "▼"} ${Math.abs(s.change)}%`,
    })
    const label = el("h6", { className: "text-muted font-semibold", text: s.label })
    const value = el("h6", { className: "font-extrabold mb-0", attrs: { title: nf.format(s.value) } }, [
      document.createTextNode(compact.format(s.value)),
      badge,
    ])
    const icon = el("div", { className: `stats-icon ${s.color} mb-2` }, [el("i", { className: s.icon })])
    return el("div", { className: "col-6 col-lg-3 col-md-6" }, [
      el("div", { className: "card stat-card" }, [
        el("div", { className: "card-body px-4 py-4-5" }, [
          el("div", { className: "row" }, [
            el("div", { className: "col-md-4 col-lg-12 col-xl-12 col-xxl-5 d-flex justify-content-start" }, [icon]),
            el("div", { className: "col-md-8 col-lg-12 col-xl-12 col-xxl-7" }, [label, value]),
          ]),
        ]),
      ]),
    ])
  })
  $("#stats-row").replaceChildren(...cols)
}

function renderComments({ comments }) {
  const rows = comments.map((c) =>
    el("tr", {}, [
      el("td", { className: "col-3" }, [
        el("div", { className: "d-flex align-items-center" }, [
          el("div", { className: "avatar avatar-md" }, [el("img", { attrs: { src: c.avatar, alt: c.name } })]),
          el("p", { className: "font-bold ms-3 mb-0", text: c.name }),
        ]),
      ]),
      el("td", { className: "col-auto" }, [el("p", { className: "mb-0", text: c.comment })]),
      el("td", { className: "text-nowrap text-muted" }, [
        el("small", { text: timeAgo(c.time), attrs: { title: new Date(c.time).toLocaleString() } }),
      ]),
    ])
  )
  $("#comments-body").replaceChildren(...rows)
}

function renderMessages({ messages }) {
  const items = messages.map((m) =>
    el("div", { className: "recent-message d-flex px-4 py-3", attrs: { role: "button", tabindex: "0", "data-handle": m.handle } }, [
      el("div", { className: "avatar avatar-lg" }, [el("img", { attrs: { src: m.avatar, alt: m.name } })]),
      el("div", { className: "name ms-4" }, [
        el("h5", { className: "mb-1", text: m.name }),
        el("h6", { className: "text-muted mb-0", text: m.handle }),
      ]),
    ])
  )
  $("#messages-list").replaceChildren(...items)
}

// ---------- chat ----------
let activeChat = null
let chatModal = null

function renderThread() {
  const box = $("#chat-thread")
  const bubbles = activeChat.thread.map((t) =>
    el("div", { className: `chat-bubble ${t.from === "me" ? "me" : "them"}`, text: t.text })
  )
  box.replaceChildren(...bubbles)
  box.scrollTop = box.scrollHeight
}

function openChat(handle) {
  activeChat = state.messages.find((m) => m.handle === handle) || state.messages[0]
  if (!activeChat) return
  $("#chatTitle").textContent = activeChat.name
  $("#chat-handle").textContent = activeChat.handle
  $("#chat-avatar").src = activeChat.avatar
  renderThread()
  chatModal = chatModal || new bootstrap.Modal($("#chatModal"))
  chatModal.show()
  setTimeout(() => $("#chat-input").focus(), 300)
}

function initChat() {
  $("#btn-start-chat").addEventListener("click", () => state && openChat(state.messages[0]?.handle))
  $("#messages-list").addEventListener("click", (e) => {
    const row = e.target.closest("[data-handle]")
    if (row) openChat(row.dataset.handle)
  })
  $("#messages-list").addEventListener("keydown", (e) => {
    const row = e.target.closest("[data-handle]")
    if (row && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openChat(row.dataset.handle) }
  })
  $("#chat-form").addEventListener("submit", (e) => {
    e.preventDefault()
    const input = $("#chat-input")
    const text = input.value.trim()
    if (!text || !activeChat) return
    activeChat.thread.push({ from: "me", text })
    input.value = ""
    renderThread()
    setTimeout(() => {
      activeChat.thread.push({ from: "them", text: "Thanks for your message! I'll get back to you soon." })
      renderThread()
    }, 900)
  })
}

function renderRegions({ regions }) {
  const blocks = regions.map((r, i) => {
    const dot = el("span", { className: "region-dot", attrs: { style: `background:${r.color}` } })
    const head = el("div", { className: "row" }, [
      el("div", { className: "col-7" }, [
        el("div", { className: "d-flex align-items-center" }, [dot, el("h5", { className: "mb-0 ms-3", text: r.name })]),
      ]),
      el("div", { className: "col-5" }, [el("h5", { className: "mb-0 text-end", text: nf.format(r.total) })]),
      el("div", { className: "col-12" }, [el("div", { attrs: { id: `chart-region-${i}` } })]),
    ])
    return head
  })
  $("#regions-body").replaceChildren(...blocks)

  regions.forEach((r, i) => {
    const key = `region-${i}`
    charts[key]?.destroy()
    charts[key] = new ApexCharts($(`#chart-region-${i}`), {
      series: [{ name: r.name, data: r.trend }],
      chart: { height: 80, type: "area", toolbar: { show: false }, sparkline: { enabled: false } },
      colors: [r.color],
      stroke: { width: 2 },
      grid: { show: false },
      dataLabels: { enabled: false },
      xaxis: {
        categories: state.profileVisit.categories,
        axisBorder: { show: false },
        axisTicks: { show: false },
        labels: { show: false },
      },
      yaxis: { labels: { show: false } },
    })
    charts[key].render()
  })
}

function renderProfileVisit({ profileVisit }, selected) {
  const select = $("#series-select")
  if (!select.options.length) {
    profileVisit.series.forEach((s, i) => select.add(new Option(s.name, i)))
    select.value = String(profileVisit.series.length - 1)
    select.addEventListener("change", () => renderProfileVisit(state, Number(select.value)))
  }
  const idx = selected ?? Number(select.value)
  const s = profileVisit.series[idx]

  charts.visit?.destroy()
  charts.visit = new ApexCharts($("#chart-profile-visit"), {
    annotations: { position: "back" },
    dataLabels: { enabled: false },
    chart: { type: "bar", height: 300 },
    fill: { opacity: 1 },
    series: [{ name: s.name, data: s.data }],
    colors: [PRIMARY],
    plotOptions: { bar: { borderRadius: 4 } },
    xaxis: { categories: profileVisit.categories },
  })
  charts.visit.render()
}

function renderVisitors({ visitors }) {
  charts.visitors?.destroy()
  charts.visitors = new ApexCharts($("#chart-visitors-profile"), {
    series: visitors.series,
    labels: visitors.labels,
    colors: [PRIMARY, "#55c6e8"],
    chart: { type: "donut", width: "100%", height: "350px" },
    legend: { position: "bottom" },
    plotOptions: { pie: { donut: { size: "30%" } } },
  })
  charts.visitors.render()
}

// ---------- loading ----------
function setLoading(on) {
  $("#btn-refresh").disabled = on
  $("#btn-refresh").classList.toggle("is-loading", on)
}

function showError(msg) {
  const box = $("#data-error")
  box.textContent = msg
  box.classList.toggle("d-none", !msg)
}

async function load() {
  setLoading(true)
  showError("")
  try {
    const res = await fetch(`${DATA_URL}?t=${Date.now()}`, { cache: "no-store" })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    state = await res.json()

    renderProfile(state)
    renderStats(state)
    renderComments(state)
    renderMessages(state)
    renderProfileVisit(state)
    renderRegions(state)
    renderVisitors(state)
    $("#last-updated").textContent = `Last updated ${new Date().toLocaleTimeString()}`
  } catch (err) {
    console.error(err)
    showError(`Could not load dashboard data (${err.message}). If you opened the file directly, run it through "npm run dev" instead.`)
  } finally {
    setLoading(false)
  }
}

document.addEventListener("DOMContentLoaded", () => {
  $("#btn-refresh").addEventListener("click", load)
  initChat()
  load()
})
