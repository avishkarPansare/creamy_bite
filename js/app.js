
const API = 'http://localhost:8000/api/products';
const CATEGORIES = [
  { id: 'all',         label: 'All',         icon: '🍰' },
  { id: 'theme-cake',  label: 'Theme Cake',  icon: '🎂' },
  { id: 'cupcakes',    label: 'Cupcakes',    icon: '🧁' },
  { id: 'slice-cake',  label: 'Slice Cake',  icon: '🍰' },
  { id: 'jar-cakes',   label: 'Jar Cakes',   icon: '🎁' },
  { id: 'pinata-cake', label: 'Pinata Cake', icon: '💖' },
  { id: 'cookies',     label: 'Cookies',     icon: '🍪' },
  { id: 'chocolates',  label: 'Chocolates',  icon: '🍫' },
];

let products       = [];
let activeCategory = 'all';
let usingAPI       = false;
let currentPage    = 1;
const ITEMS_PER_PAGE = 9;

// ── Secret manager access ─────────────────────────────
// Method 1: Ctrl + Shift + M
// Method 2: URL hash #manage
let logoClickCount = 0, logoClickTimer = null;

function showAdminToast() {
  const t = document.getElementById('admin-toast');
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2200);
}

function secretOpen() {
  showAdminToast();
  setTimeout(openAdmin, 300);
}

// Keyboard shortcut
document.addEventListener('keydown', e => {
  if (e.ctrlKey && e.shiftKey && e.key === 'M') { e.preventDefault(); secretOpen(); }
  if (e.key === 'Escape') {
    closePopup();
    closeAdmin();
  }
});

// URL hash
if (window.location.hash === '#manage') {
  window.addEventListener('load', () => setTimeout(secretOpen, 600));
}

// Logo triple-click
document.addEventListener('DOMContentLoaded', () => {
  const logo = document.querySelector('.nav-logo');
  if (logo) logo.addEventListener('click', e => {
    e.preventDefault();
    logoClickCount++;
    clearTimeout(logoClickTimer);
    logoClickTimer = setTimeout(() => { logoClickCount = 0; }, 600);
    if (logoClickCount >= 3) { logoClickCount = 0; secretOpen(); }
  });
});

// ── Scroll nav shadow ─────────────────────────────────
window.addEventListener('scroll', () => {
  document.getElementById('nav').classList.toggle('scrolled', window.scrollY > 20);
});

// ── Data layer ────────────────────────────────────────
async function fetchProducts() {
  try {
    const res = await fetch(API, { signal: AbortSignal.timeout(2000) });
    if (!res.ok) throw new Error();
    products = await res.json();
    usingAPI = true;
  } catch {
    const raw = localStorage.getItem('cb_products');
    products = raw ? JSON.parse(raw) : getSampleProducts();
    usingAPI = false;
    if (!raw) saveLocal();
  }
}
async function apiAdd(product) {
  if (usingAPI) {
    const res = await fetch(API, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(product) });
    return res.json();
  } else {
    product.id = Date.now().toString(36);
    products.push(product); saveLocal(); return product;
  }
}
async function apiUpdate(id, product) {
  if (usingAPI) {
    const res = await fetch(`${API}/${id}`, { method:'PUT', headers:{'Content-Type':'application/json'}, body:JSON.stringify(product) });
    return res.json();
  } else {
    products = products.map(p => p.id === id ? { ...p, ...product } : p); saveLocal();
  }
}
async function apiDelete(id) {
  if (usingAPI) { await fetch(`${API}/${id}`, { method:'DELETE' }); }
  else { products = products.filter(p => p.id !== id); saveLocal(); }
}
function saveLocal() { localStorage.setItem('cb_products', JSON.stringify(products)); }

// ── Pills ──────────────────────────────────────────────
function renderPills() {
  document.getElementById('pills').innerHTML = CATEGORIES.map(cat => `
    <button class="pill ${cat.id === activeCategory ? 'active' : ''}" onclick="setCategory('${cat.id}')">
      ${cat.icon} ${cat.label}
    </button>`).join('');
}
function setCategory(id) {
  activeCategory = id;
  currentPage = 1;
  renderPills(); renderGrid();
  const el = document.getElementById('gallery');
  if (el) el.scrollIntoView({ behavior: 'smooth' });
}

// ── Grid ───────────────────────────────────────────────
function getCatLabel(id) {
  const c = CATEGORIES.find(c => c.id === id);
  return c ? `${c.icon} ${c.label}` : id;
}
function renderGrid() {
  const grid = document.getElementById('product-grid');
  const pgEl  = document.getElementById('pagination');

  // Filter + sort by priority (lower number = higher up; unprioritised goes last)
  let filtered = activeCategory === 'all' ? [...products] : products.filter(p => p.category === activeCategory);
  filtered.sort((a, b) => {
    const pa = a.priority != null ? Number(a.priority) : 9999;
    const pb = b.priority != null ? Number(b.priority) : 9999;
    return pa - pb;
  });

  if (filtered.length === 0) {
    grid.innerHTML = `<div class="empty"><div class="empty-icon">🧁</div><p>No items in this category yet.</p><p style="font-size:13px;margin-top:8px">Use <b>Ctrl+Shift+M</b> to add some!</p></div>`;
    pgEl.innerHTML = '';
    return;
  }

  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
  currentPage = Math.min(currentPage, totalPages);
  const start = (currentPage - 1) * ITEMS_PER_PAGE;
  const page  = filtered.slice(start, start + ITEMS_PER_PAGE);

  grid.innerHTML = page.map((p, i) => `
    <div class="card" style="animation:fadeUp .6s cubic-bezier(.22,1,.36,1) ${i * 0.06}s both" onclick="openPopup('${escHtml(p.id)}')">
      <div class="card-img-wrap">
        <div class="card-img-placeholder">🎂</div>
        <img src="${escHtml(p.image)}" alt="${escHtml(p.name)}"
             onload="this.closest('.card-img-wrap').classList.add('loaded')"
             onerror="this.closest('.card-img-wrap').classList.add('loaded');this.removeAttribute('src')">
        <div class="card-price-tag">₹${p.price}</div>
        <div class="card-cat-tag">${getCatLabel(p.category)}</div>
        ${p.priority != null ? `<div class="card-priority-badge">★ #${p.priority}</div>` : ''}
        <div class="card-overlay"></div>
        <div class="card-overlay-text">View Details</div>
      </div>
      <div class="card-body">
        <div class="card-name">${escHtml(p.name)}</div>
        <div class="card-desc">${escHtml(p.description)}</div>
        <div class="card-footer">
          <span style="font-size:11px;color:var(--muted)">${p.date ? p.date : ''}</span>
          <span class="card-order-link">
            View details
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
          </span>
        </div>
      </div>
    </div>`).join('');

  document.getElementById('stat-products').textContent = products.length + '+';

  // Pagination controls
  if (totalPages <= 1) { pgEl.innerHTML = ''; return; }

  let btns = '';
  btns += `<button class="pg-btn" onclick="goPage(${currentPage - 1})" ${currentPage === 1 ? 'disabled' : ''}>← Prev</button>`;
  for (let p = 1; p <= totalPages; p++) {
    btns += `<button class="pg-btn ${p === currentPage ? 'active' : ''}" onclick="goPage(${p})">${p}</button>`;
  }
  btns += `<button class="pg-btn" onclick="goPage(${currentPage + 1})" ${currentPage === totalPages ? 'disabled' : ''}>Next →</button>`;
  btns += `<span class="pg-info">Page ${currentPage} of ${totalPages}</span>`;
  pgEl.innerHTML = btns;
}

function goPage(p) {
  currentPage = p;
  renderGrid();
  document.getElementById('gallery').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ── Admin ──────────────────────────────────────────────
function openAdmin() {
  adminTab('products');
  renderAdminList();
  document.getElementById('modal-overlay').classList.add('open');
  document.body.style.overflow = 'hidden';
}
function closeAdmin() {
  document.getElementById('modal-overlay').classList.remove('open');
  document.body.style.overflow = '';
  cancelForm();
}
function handleOverlayClick(e) {
  if (e.target === document.getElementById('modal-overlay')) closeAdmin();
}
function renderAdminList() {
  document.getElementById('admin-list').innerHTML = products.map(p => `
    <div class="admin-item" id="ai-${p.id}">
      <img src="${escHtml(p.image)}" alt="" onerror="this.style.opacity='.3'">
      <div class="admin-item-info">
        <div class="admin-item-name">
          ${escHtml(p.name)}
          ${p.priority != null ? `<span class="admin-date-tag">★ #${p.priority}</span>` : ''}
        </div>
        <div class="admin-item-meta">${getCatLabel(p.category)} &nbsp;·&nbsp; ₹${p.price}${p.date ? ` &nbsp;·&nbsp; ${p.date}` : ''}</div>
      </div>
      <div class="admin-item-btns">
        <button class="btn-edit"   onclick="openEditForm('${p.id}')">Edit</button>
        <button class="btn-delete" onclick="deleteProduct('${p.id}')">Delete</button>
      </div>
    </div>`).join('');
}

// ── Form ───────────────────────────────────────────────
function openAddForm() {
  document.getElementById('form-title').textContent = 'Add New Product';
  document.getElementById('edit-id').value = '';
  clearForm();
  document.getElementById('add-form').classList.add('open');
  document.getElementById('btn-add-new').style.display = 'none';
}
function openEditForm(id) {
  const p = products.find(x => x.id === id);
  if (!p) return;
  document.getElementById('form-title').textContent = 'Edit Product';
  document.getElementById('edit-id').value  = id;
  document.getElementById('f-name').value   = p.name;
  document.getElementById('f-cat').value    = p.category;
  document.getElementById('f-price').value  = p.price;
  document.getElementById('f-image').value    = p.image;
  document.getElementById('f-desc').value     = p.description;
  document.getElementById('f-priority').value = p.priority != null ? p.priority : '';
  document.getElementById('f-date').value     = p.date || new Date().toISOString().slice(0, 10);
  previewImg(p.image);
  document.getElementById('add-form').classList.add('open');
  document.getElementById('btn-add-new').style.display = 'none';
}
function cancelForm() {
  document.getElementById('add-form').classList.remove('open');
  document.getElementById('btn-add-new').style.display = '';
  clearForm();
}
function clearForm() {
  ['f-name','f-price','f-image','f-desc','f-priority'].forEach(id => document.getElementById(id).value = '');
  document.getElementById('f-cat').value  = 'theme-cake';
  document.getElementById('f-date').value = new Date().toISOString().slice(0, 10);
  document.getElementById('img-preview-wrap').style.display = 'none';
}
async function submitForm() {
  const name     = document.getElementById('f-name').value.trim();
  const cat      = document.getElementById('f-cat').value;
  const price    = Number(document.getElementById('f-price').value);
  const image    = document.getElementById('f-image').value.trim();
  const desc     = document.getElementById('f-desc').value.trim();
  const priority = document.getElementById('f-priority').value !== '' ? Number(document.getElementById('f-priority').value) : null;
  const date     = document.getElementById('f-date').value || new Date().toISOString().slice(0, 10);
  const editId   = document.getElementById('edit-id').value;
  if (!name || !price || !image) { alert('Please fill in name, price, and image URL.'); return; }
  const data = { name, category: cat, price, image, description: desc, priority, date };
  if (editId) {
    await apiUpdate(editId, data);
    products = products.map(p => p.id === editId ? { ...p, ...data } : p);
  } else {
    const newP = await apiAdd(data);
    if (usingAPI) products.push(newP);
  }
  cancelForm(); renderAdminList(); renderGrid();
}
async function deleteProduct(id) {
  if (!confirm('Delete this product?')) return;
  await apiDelete(id);
  if (usingAPI) products = products.filter(p => p.id !== id);
  renderAdminList(); renderGrid();
}

// ── Image preview ──────────────────────────────────────
function previewImg(url) {
  const wrap = document.getElementById('img-preview-wrap');
  const img  = document.getElementById('img-preview');
  if (url && url.startsWith('http')) {
    img.src = url;
    img.onerror = () => { wrap.style.display = 'none'; };
    img.onload  = () => { wrap.style.display = 'block'; };
  } else {
    wrap.style.display = 'none';
  }
}

// ── Util ───────────────────────────────────────────────
function escHtml(str) {
  return String(str)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ── Sample data ────────────────────────────────────────
function getSampleProducts() {
  const d = (s) => s;
  return [
    { id:'1',  name:'Rose Garden Tier Cake',   category:'theme-cake',  price:1200, priority:1,  date:'2024-01-10', image:'https://images.unsplash.com/photo-1535254973040-607b474cb50d?w=400&h=400&fit=crop', description:'Two-tier black forest with handcrafted sugar roses' },
    { id:'2',  name:'Black Forest Classic',    category:'theme-cake',  price:650,  priority:2,  date:'2024-01-12', image:'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop', description:'Classic black forest with cherry topping and chocolate shavings' },
    { id:'3',  name:'Rainbow Cupcake Box',     category:'cupcakes',    price:450,  priority:3,  date:'2024-02-05', image:'https://images.unsplash.com/photo-1587668178277-295251f900ce?w=400&h=400&fit=crop', description:'Box of 6 rainbow frosted cupcakes' },
    { id:'4',  name:'Red Velvet Cupcakes',     category:'cupcakes',    price:400,  priority:4,  date:'2024-02-08', image:'https://images.unsplash.com/photo-1614707267537-b85aaf00c4b7?w=400&h=400&fit=crop', description:'Box of 6 red velvet with cream cheese frosting' },
    { id:'5',  name:'Truffle Pastry Slice',    category:'slice-cake',  price:120,  priority:5,  date:'2024-03-01', image:'https://images.unsplash.com/photo-1602351447937-745cb720612f?w=400&h=400&fit=crop', description:'Rich chocolate truffle pastry slice' },
    { id:'6',  name:'Jar Cake Trio',           category:'jar-cakes',   price:550,  priority:6,  date:'2024-03-10', image:'https://images.unsplash.com/photo-1563729784474-d77dbb933a9e?w=400&h=400&fit=crop', description:'Set of 3 layered jar cakes — chocolate, butterscotch, strawberry' },
    { id:'7',  name:'Heart Pinata Cake',       category:'pinata-cake', price:1500, priority:7,  date:'2024-03-15', image:'https://images.unsplash.com/photo-1621303837174-89787a7d4729?w=400&h=400&fit=crop', description:'Smashable heart-shaped pinata filled with treats' },
    { id:'8',  name:'Choco Chip Cookies',      category:'cookies',     price:250,  priority:8,  date:'2024-04-01', image:'https://images.unsplash.com/photo-1499636136210-6f4ee915583e?w=400&h=400&fit=crop', description:'Pack of 12 freshly baked chocolate chip cookies' },
    { id:'9',  name:'Assorted Chocolates Box', category:'chocolates',  price:600,  priority:9,  date:'2024-04-05', image:'https://images.unsplash.com/photo-1549007994-cb92caebd54b?w=400&h=400&fit=crop', description:'Premium box of 20 handmade assorted chocolates' },
    { id:'10', name:'Car Theme Kids Cake',     category:'theme-cake',  price:1400, priority:10, date:'2024-04-20', image:'https://images.unsplash.com/photo-1558301211-0d8c8ddee6ec?w=400&h=400&fit=crop', description:'Custom racing car fondant cake for kids' },
    { id:'11', name:'Mango Delight Cake',      category:'theme-cake',  price:800,  priority:11, date:'2024-05-01', image:'https://images.unsplash.com/photo-1565958011703-44f9829ba187?w=400&h=400&fit=crop', description:'Fresh mango cream cake with seasonal fruit topping' },
    { id:'12', name:'Butterscotch Crunch',     category:'slice-cake',  price:130,  priority:12, date:'2024-05-10', image:'https://images.unsplash.com/photo-1464349095431-e9a21285b5f3?w=400&h=400&fit=crop', description:'Butterscotch pastry with caramel crunch' },
  ];
}

// ── Product Popup ─────────────────────────────────────
function openPopup(id) {
  const p = products.find(x => x.id === id);
  if (!p) return;
  document.getElementById('popup-img').src = p.image;
  document.getElementById('popup-img').alt = p.name;
  document.getElementById('popup-cat').textContent = getCatLabel(p.category);
  document.getElementById('popup-price').textContent = '₹' + p.price;
  document.getElementById('popup-name').textContent = p.name;
  document.getElementById('popup-desc').textContent = p.description || 'A delicious handcrafted treat made with love.';
  document.getElementById('popup-price-sub').textContent = 'Starting at ₹' + p.price;
  const waMsg = `Hi! I'd like to order:\n\n*${p.name}*\nPrice: Rs.${p.price}\n\nPlease confirm availability and delivery. Thank you!`;
  document.getElementById('popup-wa-link').href =
    'https://wa.me/918888730933?text=' + encodeURIComponent(waMsg);
  document.getElementById('popup-overlay').classList.add('open');
  document.body.style.overflow = 'hidden';
}
function closePopup() {
  document.getElementById('popup-overlay').classList.remove('open');
  document.body.style.overflow = '';
}
function handlePopupOverlay(e) {
  if (e.target === document.getElementById('popup-overlay')) closePopup();
}

// ══════════════════════════════════════════════════════
// CAKE-THEMED ANIMATIONS
// ══════════════════════════════════════════════════════

// ══════════════════════════════════════════════════════
// FIRST-VISIT INTRO — canvas chocolate drip
// ══════════════════════════════════════════════════════
function runIntro() {
  if (sessionStorage.getItem('cb_intro_seen')) {
    document.getElementById('intro-splash').classList.add('hidden');
    document.body.classList.remove('intro-active');
    return;
  }

  const canvas = document.getElementById('choc-canvas');
  const ctx    = canvas.getContext('2d');
  const W = canvas.width  = window.innerWidth;
  const H = canvas.height = window.innerHeight;

  // ── Drip definitions ──────────────────────────────
  // Each drip: x position, width, target length, startDelay, speed, color, gloss
  const DRIPS = [];
  const chocColors = [
    { base:'#5C1020', gloss:'#8B1535' },
    { base:'#3D0B18', gloss:'#6B0F2A' },
    { base:'#6B0F2A', gloss:'#A01840' },
    { base:'#2A0810', gloss:'#4A0E20' },
  ];

  // Spread 14 drips across the width with random params
  for (let i = 0; i < 14; i++) {
    const xBase = (i / 13) * (W - 60) + 30;
    const c = chocColors[Math.floor(Math.random() * chocColors.length)];
    DRIPS.push({
      x:       xBase + (Math.random() - .5) * 30,
      w:       18 + Math.random() * 28,          // stem width
      target:  H * (.28 + Math.random() * .48),  // how far it drips
      cur:     0,                                  // current length
      speed:   1.4 + Math.random() * 2.2,        // px per frame
      delay:   i * 80 + Math.random() * 120,      // ms before starting
      started: false,
      done:    false,
      base:    c.base,
      gloss:   c.gloss,
      blobR:   12 + Math.random() * 12,           // blob radius at tip
      blobGrow:0,
    });
  }

  // Top chocolate pool height (fills in first)
  let poolH = 0;
  const poolTarget = H * .08;

  // ── Draw one frame ────────────────────────────────
  function drawPool() {
    // Dark background
    ctx.fillStyle = '#0D0408';
    ctx.fillRect(0, 0, W, H);

    // Chocolate pool at top
    const grad = ctx.createLinearGradient(0, 0, 0, poolH);
    grad.addColorStop(0,   '#3D0B18');
    grad.addColorStop(0.5, '#5C1020');
    grad.addColorStop(1,   '#6B0F2A');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.rect(0, 0, W, poolH);
    ctx.fill();

    // Sheen on pool
    if (poolH > 4) {
      const sheen = ctx.createLinearGradient(0, 0, W, poolH * .4);
      sheen.addColorStop(0,   'rgba(255,200,180,.12)');
      sheen.addColorStop(.5,  'rgba(255,180,160,.06)');
      sheen.addColorStop(1,   'rgba(0,0,0,0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(0, 0, W, poolH * .4);
    }
  }

  function drawDrip(d) {
    if (d.cur <= 0) return;

    const x = d.x, w = d.w, len = d.cur;

    // ── Stem ──
    // Base color fill
    const stemGrad = ctx.createLinearGradient(x - w/2, 0, x + w/2, 0);
    stemGrad.addColorStop(0,    'rgba(0,0,0,.3)');
    stemGrad.addColorStop(0.15, d.base);
    stemGrad.addColorStop(0.4,  d.gloss);
    stemGrad.addColorStop(0.65, d.base);
    stemGrad.addColorStop(1,    'rgba(0,0,0,.4)');
    ctx.fillStyle = stemGrad;

    // Rounded bottom stem using bezier
    const top = poolH;
    const bot = poolH + len;
    ctx.beginPath();
    ctx.moveTo(x - w/2, top);
    ctx.lineTo(x - w/2, bot - w * .5);
    ctx.quadraticCurveTo(x - w/2, bot, x, bot);
    ctx.quadraticCurveTo(x + w/2, bot, x + w/2, bot - w * .5);
    ctx.lineTo(x + w/2, top);
    ctx.closePath();
    ctx.fill();

    // Highlight stripe (makes it look shiny/3D)
    const hiX = x - w * .18;
    const hiGrad = ctx.createLinearGradient(hiX - w*.12, 0, hiX + w*.12, 0);
    hiGrad.addColorStop(0, 'rgba(255,255,255,0)');
    hiGrad.addColorStop(.5,'rgba(255,255,255,.18)');
    hiGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = hiGrad;
    ctx.beginPath();
    ctx.moveTo(hiX - w*.1, top);
    ctx.lineTo(hiX - w*.1, bot - w*.5);
    ctx.quadraticCurveTo(hiX - w*.1, bot - w*.15, hiX, bot - w*.1);
    ctx.quadraticCurveTo(hiX + w*.1, bot - w*.15, hiX + w*.1, bot - w*.5);
    ctx.lineTo(hiX + w*.1, top);
    ctx.closePath();
    ctx.fill();

    // ── Blob at tip ──
    if (d.blobGrow > 0) {
      const br = d.blobR * Math.min(d.blobGrow, 1);
      const blobGrad = ctx.createRadialGradient(x - br*.2, bot + br*.1, 0, x, bot, br);
      blobGrad.addColorStop(0,    d.gloss);
      blobGrad.addColorStop(0.4,  d.base);
      blobGrad.addColorStop(0.8,  d.base);
      blobGrad.addColorStop(1,    'rgba(0,0,0,.5)');
      ctx.fillStyle = blobGrad;
      ctx.beginPath();
      ctx.ellipse(x, bot + br * .55, br * .8, br, 0, 0, Math.PI * 2);
      ctx.fill();

      // Blob highlight
      ctx.fillStyle = 'rgba(255,255,255,.14)';
      ctx.beginPath();
      ctx.ellipse(x - br*.2, bot + br*.2, br*.3, br*.2, -0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // ── Animation loop ────────────────────────────────
  let startTime = null;
  let raf;

  function loop(ts) {
    if (!startTime) startTime = ts;
    const elapsed = ts - startTime;

    // Grow pool
    if (poolH < poolTarget) {
      poolH = Math.min(poolTarget, poolH + 1.8);
    }

    // Grow each drip
    DRIPS.forEach(d => {
      if (elapsed < d.delay) return;
      if (!d.started) d.started = true;
      if (d.cur < d.target) {
        d.cur = Math.min(d.target, d.cur + d.speed);
      } else {
        d.done = true;
        if (d.blobGrow < 1) d.blobGrow += 0.05;
      }
    });

    // Redraw
    drawPool();
    DRIPS.forEach(drawDrip);

    const allDone = DRIPS.every(d => d.done) && poolH >= poolTarget;

    if (!allDone) {
      raf = requestAnimationFrame(loop);
    } else {
      // All drips done — show cake then brand
      cancelAnimationFrame(raf);
      setTimeout(() => {
        document.getElementById('intro-cake-el').classList.add('risen');
      }, 200);
      setTimeout(() => {
        document.getElementById('intro-brand').classList.add('show');
      }, 1000);
      setTimeout(dismissIntro, 3600);
    }
  }

  // Start pool immediately, drips follow
  requestAnimationFrame(loop);
}

function dismissIntro() {
  const splash = document.getElementById('intro-splash');
  if (!splash || splash.classList.contains('exit')) return;
  splash.classList.add('exit');
  document.body.classList.remove('intro-active');
  sessionStorage.setItem('cb_intro_seen', '1');
  setTimeout(() => splash.classList.add('hidden'), 800);
}

// ── 1. Floating sprinkle particles in hero ────────────
function initSprinkles() {
  const canvas = document.getElementById('sprinkle-canvas');
  if (!canvas) return;
  const colors  = ['#D4365C','#C9A84C','#6B0F2A','#E8C97A','#EDD0D8','#fff','#F5E6EA'];
  const count   = 28;
  for (let i = 0; i < count; i++) {
    const el = document.createElement('div');
    el.className = 'sprinkle';
    const size    = Math.random() * 6 + 3;
    const left    = Math.random() * 100;
    const delay   = Math.random() * 6;
    const dur     = Math.random() * 5 + 5;
    const rotate  = Math.random() * 360;
    const color   = colors[Math.floor(Math.random() * colors.length)];
    const isRound = Math.random() > .5;
    el.style.cssText = `
      width:${size}px; height:${isRound ? size : size * 2.5}px;
      left:${left}%; bottom:${Math.random() * 30}%;
      background:${color}; opacity:${Math.random() * .5 + .3};
      border-radius:${isRound ? '50%' : '2px'};
      transform:rotate(${rotate}deg);
      animation: sprinkleFloat ${dur}s ${delay}s ease-in-out infinite;
    `;
    canvas.appendChild(el);
  }
}

// ── 2. Cursor sparkle trail ───────────────────────────
const sparkColors = ['#C9A84C','#D4365C','#6B0F2A','#E8C97A','#EDD0D8'];
let lastSparkTime = 0;
document.addEventListener('mousemove', e => {
  const now = Date.now();
  if (now - lastSparkTime < 60) return;
  lastSparkTime = now;
  const spark = document.createElement('div');
  spark.className = 'cursor-spark';
  spark.style.cssText = `
    left:${e.clientX - 5}px; top:${e.clientY - 5}px;
    background:${sparkColors[Math.floor(Math.random() * sparkColors.length)]};
    animation-duration:${Math.random() * .2 + .4}s;
  `;
  document.body.appendChild(spark);
  setTimeout(() => spark.remove(), 600);
});

// ── 3. Confetti burst on load ─────────────────────────
function launchConfetti() {
  const confColors = ['#D4365C','#C9A84C','#6B0F2A','#E8C97A','#EDD0D8','#fff','#FFB8C9'];
  for (let i = 0; i < 55; i++) {
    const c = document.createElement('div');
    c.className = 'confetti-piece';
    c.style.cssText = `
      left:${Math.random() * 100}vw;
      background:${confColors[Math.floor(Math.random() * confColors.length)]};
      width:${Math.random() * 6 + 5}px;
      height:${Math.random() * 10 + 8}px;
      border-radius:${Math.random() > .5 ? '50%' : '2px'};
      animation-duration:${Math.random() * 2 + 2}s;
      animation-delay:${Math.random() * 1.2}s;
      opacity:${Math.random() * .5 + .5};
      transform:rotate(${Math.random()*360}deg);
    `;
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 4000);
  }
}

// ── 4. Scroll-reveal via IntersectionObserver ─────────
function initReveal() {
  const targets = [
    { sel: '#features .feat-item',    cls: 'from-bottom', delay: 80  },
    { sel: '#gallery .section-header-center', cls: 'from-bottom', delay: 0 },
    { sel: '.pill',                   cls: 'from-bottom', delay: 40  },
    { sel: '.card',                   cls: 'from-bottom', delay: 60  },
    { sel: '.about-img',              cls: 'from-left',   delay: 0   },
    { sel: '.about-content',          cls: 'from-right',  delay: 0   },
    { sel: '.about-list li',          cls: 'from-bottom', delay: 100 },
    { sel: '#cta .cta-inner',         cls: 'from-zoom',   delay: 0   },
    { sel: '.footer-brand',           cls: 'from-bottom', delay: 0   },
    { sel: '.footer-col',             cls: 'from-bottom', delay: 80  },
  ];

  const obs = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      const el    = entry.target;
      const delay = Number(el.dataset.revealDelay || 0);
      setTimeout(() => el.classList.add('visible'), delay);
      obs.unobserve(el);
    });
  }, { threshold: 0.12 });

  targets.forEach(({ sel, cls, delay }) => {
    document.querySelectorAll(sel).forEach((el, i) => {
      el.classList.add('reveal', cls);
      el.dataset.revealDelay = i * delay;
      obs.observe(el);
    });
  });
}

// ── 5. Animated number count-up for stats ─────────────
function countUp(el, target, duration = 1600) {
  const start = Date.now();
  const suffix = el.textContent.replace(/[0-9]/g, '');
  const tick = () => {
    const elapsed = Date.now() - start;
    const progress = Math.min(elapsed / duration, 1);
    const ease = 1 - Math.pow(1 - progress, 3);
    el.textContent = Math.floor(ease * target) + suffix;
    if (progress < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
function initCountUp() {
  const obs = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      const el  = entry.target;
      const raw = el.textContent.replace(/\D/g, '');
      if (raw) countUp(el, parseInt(raw));
      obs.unobserve(el);
    });
  }, { threshold: 0.5 });
  document.querySelectorAll('.stat-val').forEach(el => obs.observe(el));
}

// ══════════════════════════════════════════════════════
// ADMIN TAB SWITCHING
// ══════════════════════════════════════════════════════
function adminTab(tab) {
  ['products','menucard'].forEach(t => {
    const btn   = document.getElementById('atab-' + t);
    const panel = document.getElementById('apanel-' + t);
    const active = t === tab;
    btn.style.background    = active ? 'var(--maroon)' : '#fff';
    btn.style.color         = active ? '#fff' : 'var(--muted)';
    btn.style.borderColor   = active ? 'var(--maroon)' : 'var(--blush-mid)';
    panel.style.display     = active ? 'block' : 'none';
  });
  if (tab === 'menucard') renderMcAdminList();
}

// ══════════════════════════════════════════════════════
// MENU CARD — localStorage store
// ══════════════════════════════════════════════════════
const MC_KEY = 'cb_menu_cards';
let mcFilter = 'all';

function loadMcItems() {
  try { return JSON.parse(localStorage.getItem(MC_KEY) || '[]'); } catch { return []; }
}
function saveMcItems(arr) { localStorage.setItem(MC_KEY, JSON.stringify(arr)); }

function getSampleMcItems() {
  return [
    { id:'mc1', name:'Butterscotch Cake',      weight:'1/2 KG',  category:'Cake',       price:750  },
    { id:'mc2', name:'Chocolate Truffle Cake',  weight:'1 KG',    category:'Cake',       price:1400 },
    { id:'mc3', name:'Vanilla Cream Cake',      weight:'1/2 KG',  category:'Cake',       price:650  },
    { id:'mc4', name:'Black Forest Cake',       weight:'1 KG',    category:'Cake',       price:1200 },
    { id:'mc5', name:'Assorted Chocolates Box', weight:'250 gms', category:'Chocolates', price:600  },
    { id:'mc6', name:'Dark Chocolate Bar',      weight:'100 gms', category:'Chocolates', price:180  },
    { id:'mc7', name:'Red Velvet Cupcakes',     weight:'6 pcs',   category:'Cup Cakes',  price:400  },
    { id:'mc8', name:'Rainbow Cupcakes',        weight:'6 pcs',   category:'Cup Cakes',  price:450  },
    { id:'mc9', name:'Pineapple Cake',          weight:'1/2 KG',  category:'Cake',       price:550  },
  ];
}

// ── Render table on page ──────────────────────────────
const CAT_ICONS = { 'Cake':'🎂', 'Chocolates':'🍫', 'Cup Cakes':'🧁' };

function mcSetFilter(cat) {
  mcFilter = cat;
  document.querySelectorAll('.mc-filter').forEach(b => {
    const match = (cat === 'all' && b.textContent.trim() === 'All Items') ||
                  b.textContent.includes(cat.split(' ')[0]);
    b.classList.toggle('active', (cat === 'all' ? b.textContent.includes('All') : b.textContent.includes(cat)));
  });
  renderMcTable();
}

function renderMcTable() {
  const items = loadMcItems();
  const rows  = mcFilter === 'all' ? items : items.filter(i => i.category === mcFilter);
  const tbody = document.getElementById('mc-tbody');
  if (!tbody) return;

  if (rows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" class="mc-empty" style="padding:48px;text-align:center;color:var(--muted);">No items in this category yet.</td></tr>`;
    return;
  }
  tbody.innerHTML = rows.map((item, idx) => `
    <tr style="animation:fadeUp .4s ease ${idx * 0.04}s both">
      <td><span class="mc-name">${escHtml(item.name)}</span></td>
      <td><span class="mc-weight">${escHtml(item.weight)}</span></td>
      <td>
        <span class="mc-cat-pill">
          ${CAT_ICONS[item.category] || ''} ${escHtml(item.category)}
        </span>
      </td>
      <td>₹${item.price}</td>
    </tr>`).join('');
}

// ── Admin list ────────────────────────────────────────
function renderMcAdminList() {
  const items = loadMcItems();
  const list  = document.getElementById('mc-admin-list');
  if (!list) return;
  if (items.length === 0) {
    list.innerHTML = `<div style="text-align:center;padding:32px;color:var(--muted);font-size:14px;">No items yet. Click + Add above.</div>`;
    return;
  }
  list.innerHTML = items.map(item => `
    <div style="display:flex;align-items:center;gap:12px;padding:11px 14px;border-radius:12px;border:1px solid var(--blush-mid);background:#fff;margin-bottom:8px;">
      <div style="flex:1;min-width:0;">
        <div style="font-size:13.5px;font-weight:600;color:var(--deep);">${escHtml(item.name)}</div>
        <div style="font-size:11.5px;color:var(--muted);margin-top:3px;">
          ${CAT_ICONS[item.category]||''} ${escHtml(item.category)} &nbsp;·&nbsp; ${escHtml(item.weight)} &nbsp;·&nbsp; ₹${item.price}
        </div>
      </div>
      <button class="btn-edit"   onclick="mcOpenEdit('${escHtml(item.id)}')">Edit</button>
      <button class="btn-delete" onclick="mcDelete('${escHtml(item.id)}')">Delete</button>
    </div>`).join('');
}

// ── Form ──────────────────────────────────────────────
function mcOpenAdd() {
  document.getElementById('mc-form-title').textContent = 'Add Menu Card Item';
  document.getElementById('mc-edit-id').value = '';
  ['mc-name','mc-weight','mc-price'].forEach(id => document.getElementById(id).value = '');
  document.getElementById('mc-cat').value = 'Cake';
  document.getElementById('mc-add-form').classList.add('open');
  document.getElementById('btn-mc-add').style.display = 'none';
}

function mcOpenEdit(id) {
  const item = loadMcItems().find(x => x.id === id);
  if (!item) return;
  document.getElementById('mc-form-title').textContent = 'Edit Item';
  document.getElementById('mc-edit-id').value   = id;
  document.getElementById('mc-name').value      = item.name;
  document.getElementById('mc-weight').value    = item.weight;
  document.getElementById('mc-cat').value       = item.category;
  document.getElementById('mc-price').value     = item.price;
  document.getElementById('mc-add-form').classList.add('open');
  document.getElementById('btn-mc-add').style.display = 'none';
}

function mcCancelForm() {
  document.getElementById('mc-add-form').classList.remove('open');
  document.getElementById('btn-mc-add').style.display = '';
}

function mcSubmit() {
  const name     = document.getElementById('mc-name').value.trim();
  const weight   = document.getElementById('mc-weight').value.trim();
  const category = document.getElementById('mc-cat').value;
  const price    = Number(document.getElementById('mc-price').value);
  const editId   = document.getElementById('mc-edit-id').value;

  if (!name || !weight || !price) { alert('Please fill in name, weight/quantity, and price.'); return; }

  let items = loadMcItems();
  if (editId) {
    items = items.map(i => i.id === editId ? { ...i, name, weight, category, price } : i);
  } else {
    items.push({ id: 'mc' + Date.now().toString(36), name, weight, category, price });
  }
  saveMcItems(items);
  mcCancelForm();
  renderMcAdminList();
  renderMcTable();
}

function mcDelete(id) {
  if (!confirm('Delete this menu card item?')) return;
  saveMcItems(loadMcItems().filter(i => i.id !== id));
  renderMcAdminList();
  renderMcTable();
}

// ── Boot ───────────────────────────────────────────────
(async () => {
  runIntro();
  initSprinkles();
  launchConfetti();
  renderPills();
  await fetchProducts();
  renderPills();
  renderGrid();
  // Menu card — seed sample data on first load
  if (!localStorage.getItem(MC_KEY)) saveMcItems(getSampleMcItems());
  renderMcTable();
  setTimeout(initReveal, 200);
  initCountUp();
})();
