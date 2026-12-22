const COLORS = {
  ink: '#29271f',
  muted: '#777267',
  line: '#e8e1d6',
  paper: '#fffaf2',
  canvas: '#f4f0e9',
  orange: '#b94f2c',
  green: '#286b45',
}

export function escapeHtml(value: unknown) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]!)
}

export function emailLayout(content: string, preheader: string, siteUrl?: string) {
  const safePreheader = escapeHtml(preheader)
  const homeLink = siteUrl
    ? `<a href="${escapeHtml(siteUrl)}" style="color:${COLORS.ink};text-decoration:none">SETEMI Cakes &amp; Varieties</a>`
    : 'SETEMI Cakes &amp; Varieties'

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="x-apple-disable-message-reformatting"><title>${safePreheader}</title></head><body style="margin:0;padding:0;background:${COLORS.canvas};font-family:Arial,Helvetica,sans-serif;color:${COLORS.ink}"><div style="display:none;font-size:1px;color:${COLORS.canvas};line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden">${safePreheader}&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:${COLORS.canvas}"><tr><td align="center" style="padding:32px 14px"><table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:600px;background:${COLORS.paper};border:1px solid ${COLORS.line}"><tr><td style="padding:25px 32px;border-bottom:1px solid ${COLORS.line}"><div style="font-family:Georgia,'Times New Roman',serif;font-size:25px;line-height:1.1;letter-spacing:.02em;color:${COLORS.ink}">SETEMI</div><div style="padding-top:5px;font-size:10px;line-height:1.4;letter-spacing:2px;text-transform:uppercase;color:${COLORS.orange}">Cakes &amp; Varieties</div></td></tr><tr><td style="padding:32px">${content}</td></tr><tr><td style="padding:20px 32px;background:#f8f4ec;border-top:1px solid ${COLORS.line};font-size:12px;line-height:1.7;color:${COLORS.muted}">${homeLink}<br>Thoughtfully made, warmly shared.<br><span style="font-size:11px">This is an automated email. Please keep it for your records.</span></td></tr></table></td></tr></table></body></html>`
}

export function emailHeading(eyebrow: string, title: string, description = '') {
  return `<div style="margin-bottom:22px;font-size:10px;line-height:1.4;font-weight:bold;letter-spacing:1.8px;text-transform:uppercase;color:${COLORS.orange}">${escapeHtml(eyebrow)}</div><h1 style="margin:0 0 12px;font-family:Georgia,'Times New Roman',serif;font-size:30px;line-height:1.2;font-weight:normal;letter-spacing:-.3px;color:${COLORS.ink}">${escapeHtml(title)}</h1>${description ? `<p style="margin:0 0 24px;font-size:15px;line-height:1.7;color:${COLORS.muted}">${description}</p>` : ''}`
}

export function emailInfoRows(rows: Array<{ label: string; value: string }>) {
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:22px 0;border:1px solid ${COLORS.line};border-collapse:collapse">${rows.map(({ label, value }) => `<tr><td style="width:38%;padding:12px 14px;border-bottom:1px solid ${COLORS.line};font-size:12px;line-height:1.5;color:${COLORS.muted}">${escapeHtml(label)}</td><td style="padding:12px 14px;border-bottom:1px solid ${COLORS.line};font-size:13px;line-height:1.5;font-weight:bold;color:${COLORS.ink}">${value}</td></tr>`).join('')}</table>`
}

export function emailButton(label: string, href: string) {
  return `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:24px 0"><tr><td align="center" bgcolor="${COLORS.ink}" style="background:${COLORS.ink}"><a href="${escapeHtml(href)}" style="display:inline-block;padding:14px 22px;font-size:13px;line-height:1.2;font-weight:bold;color:#ffffff;text-decoration:none">${escapeHtml(label)}</a></td></tr></table>`
}

export function emailCallout(message: string, tone: 'info' | 'success' = 'info') {
  const color = tone === 'success' ? COLORS.green : COLORS.orange
  const background = tone === 'success' ? '#edf5ef' : '#f8f2e9'
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:20px 0;background:${background};border-left:3px solid ${color}"><tr><td style="padding:14px 16px;font-size:13px;line-height:1.65;color:${COLORS.ink}">${message}</td></tr></table>`
}

export function emailParagraph(message: string) {
  return `<p style="margin:0 0 16px;font-size:14px;line-height:1.75;color:${COLORS.ink}">${message}</p>`
}

export function emailFinePrint(message: string) {
  return `<p style="margin:20px 0 0;font-size:11px;line-height:1.7;color:${COLORS.muted}">${message}</p>`
}

export function emailStatus(value: string) {
  const label = escapeHtml(value.replaceAll('_', ' '))
  return `<span style="display:inline-block;padding:5px 9px;background:#f3eee5;color:${COLORS.ink};font-size:11px;font-weight:bold;text-transform:capitalize">${label}</span>`
}
