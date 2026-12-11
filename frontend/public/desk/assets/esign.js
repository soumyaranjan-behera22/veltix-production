/* Veltix e-sign: shared by the desk (/desk) and the client signing page (/sign).
   Puts the client's signature into the frozen agreement, builds the signing
   certificate, and turns both into one PDF. Needs html2canvas + jsPDF for PDFs. */
(function () {
  "use strict";

  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // shared look for the signed parts (both pages already have the paper styles)
  const CSS = `
.sig-blank .sig-client{height:78px;width:auto;max-width:calc(100% - 100px);display:block}
.sig-blank.has-sig{display:flex;align-items:flex-end}
.esig-ok{color:#2d7d4c!important}
.esig-note{display:block;margin-top:3px;font-family:var(--f-mono,monospace);font-size:10.5px;letter-spacing:.02em;color:#2d7d4c}
.cert-intro{margin:14px 0 4px;color:#2b2925}
.cert{display:grid;grid-template-columns:190px minmax(0,1fr);gap:0;margin-top:14px;border-top:1px solid #151515}
.cert dt,.cert dd{padding:9px 0;border-bottom:1px dashed #c8c1b4;margin:0}
.cert dt{font-family:var(--f-mono,monospace);font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#66625b;padding-right:12px}
.cert dd{font-size:13px;min-width:0}
.cert .cert-mono{font-family:var(--f-mono,monospace);font-size:12px}
.cert-sig{background:#fff;border:1px solid #e2dbcd;border-radius:8px;padding:8px 12px;display:block;width:max-content;max-width:100%}
.cert-sig img{height:64px;width:auto;display:block}
.cert-seal{display:flex;gap:10px;align-items:center;margin-top:18px;padding:12px 14px;border:1.5px solid #4aa874;border-radius:10px;color:#24603d;background:rgba(108,194,143,.08);font-size:12.5px}
.cert-seal b{font-family:var(--f-display,sans-serif);font-size:14px}
@media (max-width:560px){.cert{grid-template-columns:1fr}.cert dt{border-bottom:0;padding-bottom:0}}`;
  function injectCss() {
    if (document.getElementById("vx-esign-css")) return;
    const st = document.createElement("style"); st.id = "vx-esign-css"; st.textContent = CSS; document.head.appendChild(st);
  }

  // Only the safe parts of the agreement HTML: no scripts, frames, handlers or javascript: links.
  function sanitize(html) {
    const doc = new DOMParser().parseFromString(`<div id="r">${html}</div>`, "text/html");
    const root = doc.getElementById("r");
    root.querySelectorAll("script,iframe,object,embed,link,meta,base,form,input,button,textarea,select,style").forEach(n => n.remove());
    root.querySelectorAll("*").forEach(el => {
      [...el.attributes].forEach(a => {
        const n = a.name.toLowerCase(), v = String(a.value || "").trim().toLowerCase();
        if (n.startsWith("on")) el.removeAttribute(a.name);
        else if ((n === "href" || n === "src" || n === "xlink:href") && !(v.startsWith("data:image/") || v.startsWith("/") || v.startsWith("https://") || v.startsWith("#"))) el.removeAttribute(a.name);
      });
    });
    return root.innerHTML;
  }

  async function sha256(text) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
  }

  // Date and time in India Standard Time
  function ist(ts) {
    if (!ts) return "—";
    const d = new Date(ts);
    return d.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true }) + " IST";
  }
  function istDate(ts) {
    return ts ? new Date(ts).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" }) : "—";
  }

  function device(ua) {
    ua = String(ua || "");
    if (!ua) return "—";
    const os = /iPhone|iPad/.test(ua) ? "iPhone/iPad" : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "Unknown system";
    const br = /Edg\//.test(ua) ? "Edge" : /SamsungBrowser/.test(ua) ? "Samsung Internet" : /OPR\//.test(ua) ? "Opera" : /CriOS|Chrome\//.test(ua) ? "Chrome" : /FxiOS|Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Browser";
    return `${br} on ${os}`;
  }

  // Put the agreement into `paper`, with the client's signature filled in when signed.
  function renderAgreement(paper, req) {
    injectCss();
    const snap = req.snapshot || {};
    paper.innerHTML = sanitize(snap.html || "");
    if (req.state !== "signed" || !req.signature) return;
    const slot = paper.querySelector("[data-client-sig]");
    if (slot) {
      slot.classList.add("has-sig");
      const img = document.createElement("img");
      img.className = "sig-client"; img.alt = "Client signature"; img.src = req.signature;
      slot.replaceChildren(img);
    }
    const line = paper.querySelector("[data-client-line]");
    if (line && line.classList.contains("ag-sline")) { // v3 agreement design
      const b = snap.client && snap.client.business ? `, ${snap.client.business}` : "";
      line.innerHTML = `<div class="ag-sname">${esc(req.signer_name)}${esc(b)}</div><div class="ag-sdate esig-ok">✓ Signed electronically · ${esc(ist(req.signed_at))}</div>`;
      const seal = paper.querySelector(".ag-seal");
      if (seal) { seal.classList.add("ok"); seal.innerHTML = "SIGNED<br>&amp;<br>SEALED"; }
    } else if (line) {
      const biz = snap.client && snap.client.business ? ` for ${snap.client.business}` : "";
      line.innerHTML = `Signed, ${esc(req.signer_name)}${esc(biz)} · ${esc(istDate(req.signed_at))}<span class="esig-note">✓ Signed electronically · ${esc(ist(req.signed_at))}</span>`;
    }
  }

  // The signing certificate, as a second "paper".
  function certificateHtml(req) {
    injectCss();
    const s = req.snapshot || {}, ag = s.agency || {}, c = s.client || {};
    const rows = [
      ["Agreement", `${esc(req.agreement_no)}${s.project ? " · " + esc(s.project) : ""}`],
      ["Between", `Veltix (${esc(ag.owner || "Veltix")}) and ${esc(c.business || c.name || "the client")}`],
      ["Veltix signed", `${esc(ag.owner || "Veltix")}${ag.title ? ", " + esc(ag.title) : ""} · ${esc(s.issued || istDate(req.created_at))}`],
      ["Link sent", esc(ist(req.created_at))],
      ["First opened", esc(ist(req.viewed_at))],
      ["Signed by", `<b>${esc(req.signer_name)}</b>`],
      ["Signer email", esc(req.signer_email)],
      ["Signed at", `<b>${esc(ist(req.signed_at))}</b>`],
      ["IP address", `<span class="cert-mono">${esc(req.signed_ip || "not recorded")}</span>`],
      ["Device", `${esc(device(req.signed_ua))}<div class="cert-mono" style="font-size:10.5px;color:#66625b;margin-top:2px">${esc(String(req.signed_ua || "").replace(/(\S{40})(?=\S)/g, "$1 "))}</div>`],
      ["Signature", req.signature ? `<div class="cert-sig"><img src="${esc(req.signature)}" alt="Client signature"></div>` : "—"],
      ["Consent given", esc(req.consent_text || "")],
      ["Document fingerprint", `<span class="cert-mono">SHA-256<br>${esc(String(req.doc_hash||"").replace(/(.{8})(?=.)/g,"$1 "))}</span>`],
      ["Record ID", `<span class="cert-mono">${esc(req.id)}</span>`]
    ];
    return `
  <div class="p-head blk"><div class="p-brand">VELTIX</div><div class="p-kicker">Signing certificate</div></div>
  <div class="blk"><h1 class="p-title">Electronically signed</h1>
  <div class="p-meta"><span>${esc(req.agreement_no)}</span><span>Signed ${esc(istDate(req.signed_at))}</span></div></div>
  <p class="cert-intro blk">This certificate is part of agreement ${esc(req.agreement_no)}. It records who signed, when, and from where. The fingerprint below is calculated from the exact agreement the client saw: if even one character of the agreement were changed, the fingerprint would no longer match.</p>
  <dl class="cert blk">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>
  <div class="cert-seal blk"><span style="font-size:20px">✓</span><div><b>Accepted and signed electronically</b><br>Both parties agreed to sign electronically. A contract formed this way is valid under Section 10A of the Information Technology Act, 2000, and this record may be produced as evidence of it.</div></div>
  <div class="p-foot blk"><span>veltix.in</span><span>${esc(req.agreement_no)} · certificate</span></div>`;
  }

  /* ---------- PDF: each paper starts on a new A4 page, split between blocks ---------- */
  const PAGE_W = 794, PAGE_H = 1123, M = 40;
  async function buildPdf(papers, label) {
    if (!window.html2canvas || !window.jspdf) throw new Error("libs");
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ unit: "px", format: [PAGE_W, PAGE_H], hotfixes: ["px_scaling"], orientation: "portrait" });
    const pages = [];
    const host = document.createElement("div"); host.className = "pdf-host";
    host.style.cssText = "position:fixed;left:-10000px;top:0;width:794px";
    document.body.appendChild(host);
    try {
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      for (const src of papers) {
        const clone = src.cloneNode(true);
        clone.removeAttribute("id"); clone.style.animation = "none"; clone.style.display = "block";
        host.replaceChildren(clone);
        await Promise.all([...clone.querySelectorAll("img")].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r })));
        const base = clone.getBoundingClientRect().top, H = clone.offsetHeight;
        const cuts = [...clone.querySelectorAll(".blk, .tick, tr, dt")].map(el => Math.round(el.getBoundingClientRect().top - base)).filter(t => t > 0).sort((a, b) => a - b);
        const canvas = await html2canvas(clone, { scale: 2, backgroundColor: "#F1EDE5", useCORS: true, logging: false });
        const room = PAGE_H - 2 * M, sc = canvas.width / clone.offsetWidth;
        let start = 0, first = true;
        while (start < H) {
          let end = start + room;
          if (end >= H) end = H; else { const c = cuts.filter(t => t > start + 120 && t <= end); if (c.length) end = c.at(-1); }
          const c = document.createElement("canvas"); c.width = canvas.width; c.height = Math.ceil((end - start) * sc);
          const g = c.getContext("2d"); g.fillStyle = "#F1EDE5"; g.fillRect(0, 0, c.width, c.height);
          g.drawImage(canvas, 0, Math.floor(start * sc), canvas.width, c.height, 0, 0, c.width, c.height);
          pages.push({ img: c.toDataURL("image/jpeg", 0.92), top: first ? 0 : M, h: end - start });
          first = false; start = end;
        }
      }
    } finally { host.remove(); }
    pages.forEach((p, i) => {
      if (i) pdf.addPage([PAGE_W, PAGE_H], "portrait");
      pdf.setFillColor(241, 237, 229); pdf.rect(0, 0, PAGE_W, PAGE_H, "F");
      pdf.addImage(p.img, "JPEG", 0, p.top, PAGE_W, p.h);
      pdf.setFontSize(9); pdf.setTextColor(120, 116, 108);
      pdf.text(`${label}  ·  page ${i + 1} of ${pages.length}`, PAGE_W - 48, PAGE_H - 18, { align: "right" });
    });
    pdf.setProperties({ title: label, subject: "Signed agreement", creator: "Veltix" });
    return pdf;
  }

  // One call: the signed agreement + certificate as a PDF, saved to the device.
  async function downloadSigned(req) {
    const a = document.createElement("article"); a.className = "paper"; renderAgreement(a, req);
    const c = document.createElement("article"); c.className = "paper"; c.innerHTML = certificateHtml(req);
    const who = String((req.snapshot && req.snapshot.client && (req.snapshot.client.business || req.snapshot.client.name)) || "client").replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-");
    const pdf = await buildPdf([a, c], `${req.agreement_no} · signed`);
    const name = `${req.agreement_no}_${who}_signed.pdf`;
    pdf.save(name);
    return name;
  }

  // Friendly text for errors raised by the database functions (esign:<code>)
  function errorText(err) {
    const m = String((err && (err.message || err.details)) || err || "");
    const code = (m.match(/(?:esign|docs|pay):(\w+)/) || [])[1];
    return ({
      invalid: "This signing link isn't valid. Ask Veltix for a new one.",
      expired: "This signing link has expired. Ask Veltix for a new one.",
      closed: "This agreement can't be signed any more: it was already signed, declined or replaced.",
      consent: "Tick the box to confirm you agree to sign electronically.",
      name: "Type your full name.",
      email: "Enter a valid email address.",
      signature: "Draw or type your signature first.",
      changed: "The agreement changed while you had it open. Reload the page and check it again.",
      note: "Write a short note (at least a few words).",
      not_allowed: "Your account can't send signing links. Ask the owner to add your email to esign.sql.",
      no_deal: "Save this deal first (type a client name), then try again.",
      bad_snapshot: "The agreement is empty. Fill in the deal first.",
      not_signed: "The agreement isn't signed yet.",
      bad_invoice: "The invoice is empty. Fill in the deal first.",
      upi: "This UPI ID isn't approved. Pick an approved one in the payment panel.",
      amount: "Enter an amount."
    })[code] || (/fetch|network|load failed/i.test(m) ? "Can't reach the server. Check your internet and try again." : /does not exist|schema cache|function/i.test(m) ? "This isn't set up yet: run the desk-setup SQL files (esign.sql, short-links.sql, final-docs.sql) in Supabase." : "Something went wrong. Please try again.");
  }

  window.VXSign = { esc, sanitize, sha256, ist, istDate, device, renderAgreement, certificateHtml, buildPdf, downloadSigned, errorText };
})();
