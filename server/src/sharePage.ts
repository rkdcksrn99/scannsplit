import type { ShareData } from "./shareStore";

const fmt = (cents: number) => `$${(cents / 100).toFixed(2)}`;

export function renderSharePage(data: ShareData): string {
  const peopleHTML = data.people
    .map((p, idx) => {
      const total = p.subtotalCents + p.taxCents + (p.tipCents ?? 0);
      const itemsHTML = p.items
        .map((it) => {
          const splitInfo =
            it.splitWith.length > 0
              ? `<div class="split-tag">&#9702; Split 1/${it.splitWith.length + 1} with ${it.splitWith.join(", ")}</div>`
              : "";
          return `<div class="item-row">
            <div class="item-left">
              <div class="item-name">${esc(it.name)}</div>
              ${splitInfo}
            </div>
            <div class="item-amount">${fmt(it.shareCents)}</div>
          </div>`;
        })
        .join("");

      const taxRow =
        p.taxCents > 0
          ? `<div class="summary-row"><span>Tax</span><span>${fmt(p.taxCents)}</span></div>`
          : "";

      const tipRow =
        (p.tipCents ?? 0) > 0
          ? `<div class="summary-row"><span>Tip</span><span>${fmt(p.tipCents)}</span></div>`
          : "";

      return `<div class="person-card" id="person-${idx}">
        <div class="person-header" onclick="toggle(${idx})">
          <div class="person-avatar" style="background:${p.color}20;color:${p.color}">${esc(p.name.charAt(0).toUpperCase())}</div>
          <div class="person-info">
            <div class="person-name">${esc(p.name)}</div>
            <div class="person-sub">${p.items.length} item${p.items.length !== 1 ? "s" : ""}${p.taxCents > 0 ? ` + ${fmt(p.taxCents)} tax` : ""}${(p.tipCents ?? 0) > 0 ? ` + ${fmt(p.tipCents)} tip` : ""}</div>
          </div>
          <div class="person-total">${fmt(total)}</div>
          <div class="chevron" id="chev-${idx}">&#9662;</div>
        </div>
        <div class="person-detail" id="detail-${idx}">
          ${itemsHTML}
          <div class="divider"></div>
          <div class="summary-row"><span>Subtotal</span><span>${fmt(p.subtotalCents)}</span></div>
          ${taxRow}
          ${tipRow}
          <div class="summary-row total-row"><span>Total</span><span>${fmt(total)}</span></div>
        </div>
      </div>`;
    })
    .join("");

  const taxInfo =
    data.taxRate > 0
      ? `<div class="hero-chip">${data.taxRate}% tax</div>`
      : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<meta name="theme-color" content="#050506">
<title>Receipt Split — ${fmt(data.grandTotalCents)}</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
:root{
  --bg:#050506;--surface:#141416;--surfaceEl:#1C1C1F;
  --border:rgba(255,255,255,0.06);--borderL:rgba(255,255,255,0.10);
  --text:#fff;--textSec:#8E8E93;--textTer:#48484A;
  --primary:#818CF8;--gradA:#6366F1;--gradB:#8B5CF6;
}
body{
  font-family:-apple-system,BlinkMacSystemFont,'SF Pro Display','Segoe UI',Roboto,sans-serif;
  background:var(--bg);color:var(--text);
  min-height:100vh;padding:0;
  -webkit-font-smoothing:antialiased;
}

/* Hero */
.hero{
  background:linear-gradient(135deg,var(--gradA),var(--gradB));
  padding:32px 24px;text-align:center;
  border-radius:0 0 24px 24px;margin-bottom:24px;
}
.hero-label{
  font-size:11px;font-weight:700;letter-spacing:1.5px;
  color:rgba(255,255,255,0.6);margin-bottom:4px;
}
.hero-amount{
  font-size:48px;font-weight:800;letter-spacing:-1.5px;
  color:#fff;line-height:1.1;
}
.hero-chips{
  display:flex;gap:10px;justify-content:center;margin-top:16px;flex-wrap:wrap;
}
.hero-chip{
  background:rgba(255,255,255,0.15);
  padding:5px 12px;border-radius:999px;
  font-size:12px;font-weight:600;color:rgba(255,255,255,0.85);
}

/* Content */
.content{padding:0 16px 32px}
.section-label{
  font-size:11px;font-weight:700;letter-spacing:1px;
  color:var(--textTer);margin-bottom:14px;
}

/* Person Card */
.person-card{
  background:var(--surface);border:1px solid var(--border);
  border-radius:16px;margin-bottom:10px;overflow:hidden;
  transition:border-color 0.2s;
}
.person-card.open{border-color:var(--borderL)}
.person-header{
  display:flex;align-items:center;gap:12px;
  padding:16px;cursor:pointer;
  -webkit-tap-highlight-color:transparent;
  user-select:none;
}
.person-avatar{
  width:44px;height:44px;border-radius:22px;
  display:flex;align-items:center;justify-content:center;
  font-size:20px;font-weight:700;flex-shrink:0;
}
.person-info{flex:1;min-width:0}
.person-name{font-size:16px;font-weight:700;color:var(--text)}
.person-sub{font-size:13px;color:var(--textSec);margin-top:2px}
.person-total{
  font-size:18px;font-weight:800;letter-spacing:-0.3px;
  color:var(--text);flex-shrink:0;
}
.chevron{
  color:var(--textTer);font-size:14px;
  transition:transform 0.25s ease;flex-shrink:0;
}
.person-card.open .chevron{transform:rotate(180deg)}

/* Detail (collapsed by default) */
.person-detail{
  max-height:0;overflow:hidden;
  transition:max-height 0.35s cubic-bezier(0.4,0,0.2,1),
             padding 0.35s cubic-bezier(0.4,0,0.2,1);
  padding:0 16px;
}
.person-card.open .person-detail{
  max-height:600px;padding:0 16px 16px;
}

/* Items */
.item-row{
  display:flex;justify-content:space-between;align-items:flex-start;
  padding:10px 0;gap:12px;
}
.item-left{flex:1;min-width:0}
.item-name{font-size:15px;font-weight:500;color:var(--text)}
.split-tag{
  font-size:12px;color:var(--primary);font-weight:500;margin-top:4px;
}
.item-amount{font-size:15px;font-weight:600;color:var(--text);flex-shrink:0}
.divider{height:1px;background:var(--border);margin:10px 0}
.summary-row{
  display:flex;justify-content:space-between;padding:6px 0;
  font-size:15px;color:var(--textSec);font-weight:500;
}
.total-row{
  margin-top:4px;padding-top:10px;
}
.total-row span{font-size:17px;font-weight:800;color:var(--text)}
.total-row span:last-child{font-size:20px;letter-spacing:-0.3px}

/* Footer */
.footer{
  text-align:center;padding:24px 16px 40px;
  color:var(--textTer);font-size:12px;
}
.footer a{color:var(--primary);text-decoration:none;font-weight:600}

/* Animations */
@keyframes fadeUp{
  from{opacity:0;transform:translateY(12px)}
  to{opacity:1;transform:translateY(0)}
}
.person-card{animation:fadeUp 0.4s ease both}
${data.people.map((_, i) => `.person-card:nth-child(${i + 2}){animation-delay:${i * 0.06}s}`).join("\n")}
</style>
</head>
<body>

<div class="hero">
  <div class="hero-label">RECEIPT SPLIT</div>
  <div class="hero-amount">${fmt(data.grandTotalCents)}</div>
  <div class="hero-chips">
    <div class="hero-chip">${data.people.length} people</div>
    <div class="hero-chip">${data.people.reduce((s, p) => s + p.items.length, 0)} items</div>
    ${taxInfo}
  </div>
</div>

<div class="content">
  <div class="section-label">BREAKDOWN</div>
  ${peopleHTML}
</div>

<div class="footer">
  Split with <a href="#">Receipt Scanner</a>
</div>

<script>
function toggle(idx){
  const card=document.getElementById('person-'+idx);
  card.classList.toggle('open');
}
// Open first person by default
if(document.querySelector('.person-card'))document.querySelector('.person-card').classList.add('open');
</script>
</body>
</html>`;
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
