// ── State ─────────────────────────────────────────────────────────────────────
let myLeads = {}       // { folderName: [ {url, title, date}, ... ] }
let folders  = []
let activeFolder = ""
let moveTargetIndex = -1

// ── DOM refs ──────────────────────────────────────────────────────────────────
const message         = document.getElementById("msg")
const inputEl         = document.getElementById("input_El")
const inputBtn        = document.getElementById("input_btn")
const deleteBtn       = document.getElementById("delete-btn")
const deleteFolderBtn = document.getElementById("delete-folder-btn")
const list            = document.getElementById("list")
const tabBtn          = document.getElementById("tab-btn")
const folderInput     = document.getElementById("folder_input")
const createFolderBtn = document.getElementById("create_folder_btn")
const folderSelect    = document.getElementById("folder_select")
const listHeader      = document.getElementById("list_header")
const linkCount       = document.getElementById("link-count")
const searchInput     = document.getElementById("search_input")
const themeBtn        = document.getElementById("theme-btn")
const exportBtn       = document.getElementById("export-btn")
const importInput     = document.getElementById("import-input")
const moveModal       = document.getElementById("move-modal")
const moveSelect      = document.getElementById("move-select")
const moveConfirmBtn  = document.getElementById("move-confirm-btn")
const moveCancelBtn   = document.getElementById("move-cancel-btn")

// ── Load ──────────────────────────────────────────────────────────────────────
function load() {
  // Dark mode
  if (localStorage.getItem("darkMode") === "true") {
    document.body.classList.add("dark")
    themeBtn.textContent = "☀️"
  }

  const savedData    = JSON.parse(localStorage.getItem("myLeads")   || "{}")
  const savedFolders = JSON.parse(localStorage.getItem("myFolders") || "[]")

  if (savedFolders.length) {
    folders  = savedFolders
    // Migrate old plain-string format to object format
    folders.forEach(f => {
      if (!savedData[f]) { savedData[f] = []; return }
      savedData[f] = savedData[f].map(item =>
        typeof item === "string" ? { url: item, title: "", date: "" } : item
      )
    })
    myLeads = savedData
    activeFolder = folders[0]
  }

  renderAll()
}

function persist() {
  localStorage.setItem("myLeads",   JSON.stringify(myLeads))
  localStorage.setItem("myFolders", JSON.stringify(folders))
}

// ── Render ────────────────────────────────────────────────────────────────────
function renderAll() {
  renderSelect()
  renderList()
}

function renderSelect() {
  folderSelect.innerHTML = `<option value="">-- Choose a folder --</option>`
  folders.forEach(f => {
    const opt = document.createElement("option")
    opt.value       = f
    opt.textContent = f + " (" + (myLeads[f] || []).length + ")"
    if (f === activeFolder) opt.selected = true
    folderSelect.appendChild(opt)
  })
}

function renderList() {
  if (!activeFolder) {
    list.innerHTML = ""
    listHeader.textContent = "Links"
    linkCount.textContent  = ""
    return
  }

  const query = searchInput.value.trim().toLowerCase()
  const links = (myLeads[activeFolder] || []).filter(item =>
    !query || item.url.toLowerCase().includes(query) ||
    (item.title && item.title.toLowerCase().includes(query))
  )

  listHeader.textContent = activeFolder
  linkCount.textContent  = links.length + " link" + (links.length !== 1 ? "s" : "")
  list.innerHTML = ""

  if (links.length === 0) {
    const li = document.createElement("li")
    li.style.cssText = "padding:14px;color:var(--muted);text-align:center;font-size:13px;"
    li.textContent   = query ? "No links match your search" : "No links in this folder yet"
    list.appendChild(li)
    return
  }

  // We need real indices into myLeads[activeFolder] for delete/move
  const allLinks = myLeads[activeFolder] || []

  links.forEach(item => {
    const realIndex = allLinks.indexOf(item)
    const li = document.createElement("li")

    // Favicon
    const favicon = document.createElement("img")
    favicon.className = "favicon"
    favicon.alt = ""
    try {
      const host = new URL(item.url).hostname
      favicon.src = "https://www.google.com/s2/favicons?domain=" + host + "&sz=32"
    } catch(e) {
      favicon.src = ""
      favicon.style.display = "none"
    }
    favicon.onerror = function() { this.style.display = "none" }

    // Link info (title + url + date)
    const linkInfo = document.createElement("div")
    linkInfo.className = "link-info"

    if (item.title) {
      const titleEl = document.createElement("span")
      titleEl.className   = "link-title"
      titleEl.textContent = item.title
      linkInfo.appendChild(titleEl)
    }

    const a = document.createElement("a")
    a.href      = item.url
    a.target    = "_blank"
    a.rel       = "noopener noreferrer"
    a.textContent = item.url
    a.title     = item.url
    linkInfo.appendChild(a)

    if (item.date) {
      const dateEl = document.createElement("span")
      dateEl.className   = "link-date"
      dateEl.textContent = item.date
      linkInfo.appendChild(dateEl)
    }

    // Action buttons
    const actions = document.createElement("div")
    actions.className = "link-actions"

    const moveBtn = document.createElement("button")
    moveBtn.textContent = "MOVE"
    moveBtn.className   = "btn-move"
    moveBtn.addEventListener("click", () => openMoveModal(realIndex))

    const delBtn = document.createElement("button")
    delBtn.textContent = "DELETE"
    delBtn.className   = "btn-delete"
    delBtn.addEventListener("click", () => deleteLink(realIndex))

    actions.appendChild(moveBtn)
    actions.appendChild(delBtn)

    li.appendChild(favicon)
    li.appendChild(linkInfo)
    li.appendChild(actions)
    list.appendChild(li)
  })
}

// ── Save link ─────────────────────────────────────────────────────────────────
function save(url) {
  url = (url || inputEl.value).trim()
  if (!url) { flash("Please enter a link", "err"); return }
  if (!folderSelect.value) { flash("CHOOSE A FOLDER FIRST!", "err"); return }

  // Auto-add https if missing
  if (!/^https?:\/\//i.test(url)) url = "https://" + url

  activeFolder = folderSelect.value
  if (!myLeads[activeFolder]) myLeads[activeFolder] = []

  // Duplicate check
  const exists = myLeads[activeFolder].some(item => item.url === url)
  if (exists) { flash("Link already exists in this folder!", "err"); return }

  const now  = new Date()
  const date = now.toLocaleDateString("en-GB", { day:"2-digit", month:"short", year:"numeric" })

  myLeads[activeFolder].push({ url, title: "", date })
  persist()
  renderAll()
  inputEl.value = ""
  flash("SAVED SUCCESSFULLY")

  // Try to fetch page title in background
  fetchTitle(url, myLeads[activeFolder].length - 1)
}

// ── Fetch page title ──────────────────────────────────────────────────────────
function fetchTitle(url, index) {
  // Use a CORS proxy to get page title
  const proxyUrl = "https://api.allorigins.win/get?url=" + encodeURIComponent(url)
  fetch(proxyUrl)
    .then(r => r.json())
    .then(data => {
      const match = data.contents && data.contents.match(/<title[^>]*>([^<]+)<\/title>/i)
      if (match && match[1]) {
        const title = match[1].trim().substring(0, 60)
        if (myLeads[activeFolder] && myLeads[activeFolder][index]) {
          myLeads[activeFolder][index].title = title
          persist()
          renderList()
        }
      }
    })
    .catch(() => {}) // silently fail — title just won't show
}

// ── Delete link ───────────────────────────────────────────────────────────────
function deleteLink(index) {
  myLeads[activeFolder].splice(index, 1)
  persist()
  renderAll()
}

// ── Delete all links in folder ────────────────────────────────────────────────
deleteBtn.addEventListener("click", function() {
  if (!activeFolder) return
  if (!confirm('Delete ALL links in "' + activeFolder + '"?')) return
  myLeads[activeFolder] = []
  persist()
  renderAll()
})

// ── Delete folder ─────────────────────────────────────────────────────────────
deleteFolderBtn.addEventListener("click", function() {
  if (!activeFolder) { flash("Choose a folder first", "err"); return }
  if (folders.length === 1) { flash("You need at least one folder!", "err"); return }
  if (!confirm('Delete folder "' + activeFolder + '" and ALL its links?')) return
  delete myLeads[activeFolder]
  folders = folders.filter(f => f !== activeFolder)
  activeFolder = folders[0] || ""
  persist()
  renderAll()
  flash('Folder deleted')
})

// ── Create folder ─────────────────────────────────────────────────────────────
createFolderBtn.addEventListener("click", function() {
  const name = folderInput.value.trim()
  if (!name) return
  if (folders.includes(name)) { flash("FOLDER ALREADY EXISTS!", "err"); return }
  folders.push(name)
  myLeads[name] = []
  activeFolder  = name
  folderInput.value = ""
  persist()
  renderAll()
  flash('FOLDER "' + name.toUpperCase() + '" CREATED!')
})

folderInput.addEventListener("keydown", e => {
  if (e.key === "Enter") createFolderBtn.click()
})

// ── Save Tab ──────────────────────────────────────────────────────────────────
tabBtn.addEventListener("click", function() {
  chrome.tabs.query({ active: true, lastFocusedWindow: true }, function(tabs) {
    if (!tabs[0] || !tabs[0].url) return
    if (!folderSelect.value) { flash("CHOOSE A FOLDER FIRST!", "err"); return }

    const url   = tabs[0].url
    const title = tabs[0].title || ""
    const now   = new Date()
    const date  = now.toLocaleDateString("en-GB", { day:"2-digit", month:"short", year:"numeric" })

    activeFolder = folderSelect.value
    if (!myLeads[activeFolder]) myLeads[activeFolder] = []

    const exists = myLeads[activeFolder].some(item => item.url === url)
    if (exists) { flash("Tab already saved in this folder!", "err"); return }

    myLeads[activeFolder].push({ url, title: title.substring(0, 60), date })
    persist()
    renderAll()
    flash("TAB SAVED!")
  })
})

// ── Move link modal ───────────────────────────────────────────────────────────
function openMoveModal(index) {
  moveTargetIndex = index
  moveSelect.innerHTML = ""
  folders
    .filter(f => f !== activeFolder)
    .forEach(f => {
      const opt = document.createElement("option")
      opt.value = f; opt.textContent = f
      moveSelect.appendChild(opt)
    })
  if (!moveSelect.options.length) {
    flash("No other folders to move to!", "err"); return
  }
  moveModal.classList.remove("hidden")
}

moveConfirmBtn.addEventListener("click", function() {
  const dest = moveSelect.value
  if (!dest || moveTargetIndex < 0) return
  const item = myLeads[activeFolder].splice(moveTargetIndex, 1)[0]
  if (!myLeads[dest]) myLeads[dest] = []
  myLeads[dest].push(item)
  moveTargetIndex = -1
  persist()
  renderAll()
  moveModal.classList.add("hidden")
  flash('Link moved to "' + dest + '"')
})

moveCancelBtn.addEventListener("click", function() {
  moveTargetIndex = -1
  moveModal.classList.add("hidden")
})

// ── Search ────────────────────────────────────────────────────────────────────
searchInput.addEventListener("input", renderList)

// ── Folder select change ──────────────────────────────────────────────────────
folderSelect.addEventListener("change", function() {
  if (folderSelect.value) {
    activeFolder = folderSelect.value
    searchInput.value = ""
    renderList()
  }
})

// ── Input events ──────────────────────────────────────────────────────────────
inputBtn.addEventListener("click", () => save())
inputEl.addEventListener("keydown", e => { if (e.key === "Enter") save() })
inputEl.addEventListener("input",   () => { message.textContent = "" })

// ── Dark mode ─────────────────────────────────────────────────────────────────
themeBtn.addEventListener("click", function() {
  const isDark = document.body.classList.toggle("dark")
  themeBtn.textContent = isDark ? "☀️" : "🌙"
  localStorage.setItem("darkMode", isDark)
})

// ── Export ────────────────────────────────────────────────────────────────────
exportBtn.addEventListener("click", function() {
  const data = { folders, myLeads }
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })
  const url  = URL.createObjectURL(blob)
  const a    = document.createElement("a")
  a.href     = url
  a.download = "linksafex-backup.json"
  a.click()
  URL.revokeObjectURL(url)
  flash("EXPORTED!")
})

// ── Import ────────────────────────────────────────────────────────────────────
importInput.addEventListener("change", function() {
  const file = importInput.files[0]
  if (!file) return
  const reader = new FileReader()
  reader.onload = function(e) {
    try {
      const data = JSON.parse(e.target.result)
      if (data.folders && data.myLeads) {
        // Merge: add folders/links that don't already exist
        data.folders.forEach(f => {
          if (!folders.includes(f)) {
            folders.push(f)
            myLeads[f] = data.myLeads[f] || []
          }
        })
        if (!activeFolder && folders.length) activeFolder = folders[0]
        persist()
        renderAll()
        flash("IMPORTED SUCCESSFULLY!")
      } else {
        flash("Invalid backup file!", "err")
      }
    } catch(err) {
      flash("Failed to read file!", "err")
    }
  }
  reader.readAsText(file)
  importInput.value = ""
})

// ── Flash message ─────────────────────────────────────────────────────────────
function flash(text, type) {
  message.textContent  = text
  message.style.color  = type === "err" ? "var(--msg-err)" : "var(--msg-ok)"
  setTimeout(() => { message.textContent = "" }, 2500)
}

// ── Start ─────────────────────────────────────────────────────────────────────
load()
