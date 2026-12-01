// "My year in psy": a 1080 × 1920 story picture of the profile's year card, drawn in the browser (like storyImage.js)
const W = 1080
const H = 1920
const BG = '#05040d'
const FG = '#e9e6ff'
const MUTED = '#8f88c4'
const ACCENT = '#3ee6c4'
const GRADIENT = ['#ff9d2e', '#c86bff', '#7aa2ff']
const DISPLAY = "'Unbounded', system-ui, sans-serif"
const MONO = "'JetBrains Mono', ui-monospace, monospace"

export async function yearImage(stats) {
    await Promise.all([`700 120px ${DISPLAY}`, `400 40px ${MONO}`].map(f => document.fonts.load(f).catch(() => {})))
    const canvas = document.createElement('canvas')
    canvas.width = W
    canvas.height = H
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = BG
    ctx.fillRect(0, 0, W, H)
    const glow = ctx.createRadialGradient(W * 0.3, H * 0.3, 0, W * 0.3, H * 0.3, W)
    glow.addColorStop(0, 'rgba(62, 230, 196, 0.22)')
    glow.addColorStop(1, 'rgba(5, 4, 13, 0)')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, W, H)
    let seed = 11
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < 160; i++) {
        ctx.fillStyle = `rgba(233, 230, 255, ${0.2 + random() * 0.6})`
        ctx.beginPath()
        ctx.arc(random() * W, random() * H, random() * 2.2 + 0.4, 0, Math.PI * 2)
        ctx.fill()
    }
    const left = 96
    ctx.font = `700 64px ${DISPLAY}`
    const brand = ctx.createLinearGradient(left, 0, left + ctx.measureText('MAP OF PSY').width, 0)
    GRADIENT.forEach((c, i) => brand.addColorStop(i / (GRADIENT.length - 1), c))
    ctx.fillStyle = brand
    ctx.fillText('MAP OF PSY', left, 170)
    ctx.font = `400 38px ${MONO}`
    ctx.fillStyle = ACCENT
    ctx.fillText(`// MY ${stats.year} IN PSY`, left, 290)

    // The big numbers
    let y = 470
    for (const [n, label] of [[stats.events, stats.events === 1 ? 'event' : 'events'], [stats.countries, stats.countries === 1 ? 'country' : 'countries'], [stats.km.toLocaleString('en'), 'km between them']]) {
        ctx.font = `700 150px ${DISPLAY}`
        ctx.fillStyle = FG
        ctx.fillText(String(n), left, y)
        ctx.font = `400 40px ${MONO}`
        ctx.fillStyle = MUTED
        ctx.fillText(label.toUpperCase(), left, y + 66)
        y += 290
    }
    // Top genres and artists
    const list = (title, items, colorOf) => {
        if (!items.length) return
        ctx.font = `400 34px ${MONO}`
        ctx.fillStyle = ACCENT
        ctx.fillText(title, left, y)
        y += 70
        for (const item of items) {
            ctx.font = `700 52px ${DISPLAY}`
            ctx.fillStyle = colorOf ? colorOf(item) : FG
            ctx.fillText(item.name, left, y)
            y += 76
        }
        y += 40
    }
    list('TOP SOUNDS', stats.genres, g => g.color)
    list('SEEN THE MOST', stats.artists)
    ctx.font = `400 32px ${MONO}`
    ctx.fillStyle = MUTED
    ctx.fillText('mapofpsy.com', left, H - 120)
    return new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
}
