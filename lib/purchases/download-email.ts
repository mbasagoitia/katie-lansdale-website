import "server-only"

import type {DigitalDownload} from "@/lib/purchases/digital-downloads"
import type {Product} from "@/types/product"
import {groupDownloadRecordings} from "./download-email-groups"
import {creditLabels} from "./credits"

const contactUrl = "https://katielansdaleviolin.com/contact"
const helpText = `Questions about your purchase? Contact us: ${contactUrl}`
const helpHtml = `Questions about your purchase? <a href="${contactUrl}" style="color:#8a4c22">Contact us</a>.`

export async function sendPurchaseEmail({to, products, sessionId, orderNumber, amount, currency, paymentMethod, purchasedAt}: {to?: string | null; products: Product[]; sessionId: string; orderNumber: string; amount: number | null; currency: string | null; paymentMethod?: string; purchasedAt: number}) {
  const titles = products.map((product) => product.title)
  const subject = `Order #${orderNumber}: ${titles[0]}${titles.length > 1 ? ` and ${titles.length - 1} more` : ""}`
  const total = amount !== null && currency ? new Intl.NumberFormat("en-US", {style: "currency", currency: currency.toUpperCase()}).format(amount / 100) : "Unavailable"
  const date = new Intl.DateTimeFormat("en-US", {dateStyle: "long", timeZone: "America/New_York"}).format(new Date(purchasedAt * 1000))
  const payment = paymentMethod
  const productCredits = products.map((product) => creditLabels([product.work?.composer?.name, ...product.recordings.map((recording) => recording.work?.composer?.name)], [product.album?.artist, ...product.recordings.map((recording) => recording.artist)]))
  const text = `Thank you for your purchase.\n\nOrder #${orderNumber}\nPurchase date: ${date}\nTotal paid: ${total}${payment ? `\nPayment: ${payment}` : ""}\n\n${products.map((product, index) => [product.title, ...productCredits[index]].join("\n")).join("\n\n")}\n\nA download link(s) to your product(s) will be sent in a separate email.\n\n${helpText}\n\nKatie Lansdale`
  const items = products.map((product, index) => `<tr><td style="padding:12px 0;border-bottom:1px solid #eadacc;color:#5c3a21">${escapeHtml(product.title)}${productCredits[index].map((credit) => `<div style="padding-top:4px;font-size:14px;color:#68472f">${escapeHtml(credit)}</div>`).join("")}</td></tr>`).join("")
  const content = `<p style="margin:0 0 20px">Thank you for your purchase.</p><table role="presentation" style="width:100%;border-collapse:collapse;margin:0 0 24px;color:#68472f;font-size:14px"><tr><td style="padding:4px 0">Order</td><td style="padding:4px 0;text-align:right">#${escapeHtml(orderNumber)}</td></tr><tr><td style="padding:4px 0">Purchase date</td><td style="padding:4px 0;text-align:right">${escapeHtml(date)} (ET)</td></tr><tr><td style="padding:4px 0">Total paid</td><td style="padding:4px 0;text-align:right">${escapeHtml(total)}</td></tr>${payment ? `<tr><td style="padding:4px 0">Payment</td><td style="padding:4px 0;text-align:right">${escapeHtml(payment)}</td></tr>` : ""}</table><h2 style="font:normal 23px &quot;Cormorant Garamond&quot;,Georgia,serif;color:#7b583d;margin:0 0 8px">Your purchase</h2><table role="presentation" style="width:100%;border-collapse:collapse;margin-bottom:24px">${items}</table><p>A download link(s) to your product(s) will be sent in a separate email.</p>`
  await sendEmail({to, subject, text, html: emailLayout("Order confirmation", content), idempotencyKey: `purchase/${sessionId}`})
}

export async function sendDownloadEmail({to, downloads, sessionId}: {to?: string | null; downloads: DigitalDownload[]; sessionId?: string}) {
  if (!downloads.length) return {sent: false, reason: "no-downloads" as const}
  const sections = downloads.map((download) => {
    const groups = groupDownloadRecordings(download)
    const groupHtml = groups.map(({title, recordings}) => {const credits = creditLabels(recordings.map((recording) => recording.composer), recordings.map((recording) => recording.performer)); return `${title ? `<h3 style="margin:20px 0 8px;font:normal 19px &quot;Cormorant Garamond&quot;,Georgia,serif;color:#7b583d">${escapeHtml(title)}</h3>` : ""}${credits.map((credit) => `<div style="padding-top:6px;font-size:14px;color:#68472f">${escapeHtml(credit)}</div>`).join("")}${recordings.map((recording) => `<table role="presentation" style="width:100%;border-collapse:collapse"><tr><td style="padding:11px 0;border-bottom:1px solid #eadacc">${escapeHtml(recording.displayTitle)}</td><td style="padding:11px 0;border-bottom:1px solid #eadacc;text-align:right"><a href="${escapeAttribute(recording.url)}" style="color:#8a4c22;font-weight:bold">Download</a></td></tr></table>`).join("")}`}).join("")
    const groupText = groups.map(({title, recordings}) => [title, ...creditLabels(recordings.map((recording) => recording.composer), recordings.map((recording) => recording.performer)), ...recordings.map((recording) => `${recording.displayTitle ? `${recording.displayTitle}\n` : ""}${recording.url}`)].filter(Boolean).join("\n")).join("\n\n")
    const zipHtml = download.zipUrl ? `<p style="margin:16px 0"><a href="${escapeAttribute(download.zipUrl)}" style="color:#8a4c22;font-weight:bold">Download all as a ZIP</a></p>` : ""
    return {html: `<div style="padding:20px;margin:0 0 20px;background:#fbf5ef;border:1px solid #eadacc"><h2 style="margin:0;font:normal 24px &quot;Cormorant Garamond&quot;,Georgia,serif;color:#5c3a21">${escapeHtml(download.productTitle)}</h2>${zipHtml}${groupHtml}</div>`, text: `${download.productTitle}\n${download.zipUrl ? `Download all as a ZIP: ${download.zipUrl}\n` : ""}${groupText}`}
  })
  await sendEmail({to, subject: "Your digital downloads", text: `Your digital downloads are ready. The links are available for seven days.\n\n${sections.map((section) => section.text).join("\n\n")}\n\n${helpText}\n\nKatie Lansdale`, html: emailLayout("Your digital downloads", `<p>Your digital downloads are ready. The links are available for seven days.</p>${sections.map((section) => section.html).join("")}`), ...(sessionId ? {idempotencyKey: `download/${sessionId}`} : {})})
  return {sent: true as const}
}

export async function sendDeliveryProblemEmail({to, sessionId, orderNumber}: {to?: string | null; sessionId: string; orderNumber: string}) {
  const message = `We are sorry, but there was an error completing your order #${orderNumber}. Please contact us for assistance.`
  await sendEmail({to, subject: `Help with your order #${orderNumber}`, text: `${message}\n\n${helpText}\n\nKatie Lansdale`, html: emailLayout("We’re sorry", `<p>We are sorry, but there was an error completing your order #${escapeHtml(orderNumber)}. Please <a href="${contactUrl}" style="color:#8a4c22">contact us</a> for assistance.</p>`), idempotencyKey: `delivery-problem/${sessionId}`})
}

async function sendEmail({to, subject, text, html, idempotencyKey}: {to?: string | null; subject: string; text: string; html: string; idempotencyKey?: string}) {
  const apiKey = process.env.RESEND_API_KEY
  const from = process.env.ORDER_FROM_EMAIL || process.env.CONTACT_FROM_EMAIL
  if (!apiKey || !from) throw new Error("Email delivery is not configured.")
  if (!to) throw new Error("No customer email was provided for delivery.")
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", ...(idempotencyKey ? {"Idempotency-Key": idempotencyKey} : {})},
    body: JSON.stringify({from, to: [to], subject, text, html}),
  })
  if (!response.ok) throw new Error(`Email delivery failed (status ${response.status}).`)
}

function emailLayout(heading: string, content: string) {
  return `<!doctype html><html><head><link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500&amp;family=Inter:wght@400;700&amp;display=swap" rel="stylesheet"></head><body style="margin:0;padding:24px 12px;background:#f4ebe3;color:#68472f;font:16px/1.6 Inter,Arial,sans-serif"><table role="presentation" style="width:100%;border-collapse:collapse;background:#fffaf5"><tr><td style="padding:36px 32px"><p style="margin:0 0 24px;color:#a86c34;font-size:13px;font-weight:bold;letter-spacing:2px;text-transform:uppercase">Katie Lansdale</p><h1 style="margin:0 0 24px;color:#7b583d;font:normal 32px &quot;Cormorant Garamond&quot;,Georgia,serif">${escapeHtml(heading)}</h1>${content}<p style="margin:30px 0 0;padding-top:22px;border-top:1px solid #eadacc;font-size:14px">${helpHtml}</p></td></tr></table></body></html>`
}

function escapeHtml(value: string) {
  return value.replace(/[&<>\"]/g, (character) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"})[character] || character)
}

function escapeAttribute(value: string) {
  return escapeHtml(value).replace(/'/g, "&#39;")
}
