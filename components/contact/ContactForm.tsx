"use client"

import {FormEvent, useState} from "react"
import styles from "./ContactForm.module.css"

type FormStatus = "idle" | "sending" | "success" | "error"

export default function ContactForm({heading = "Send a note", unavailable = false}: {heading?: string; unavailable?: boolean}) {
  const [status, setStatus] = useState<FormStatus>("idle")
  const [message, setMessage] = useState("")

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (unavailable) return
    const form = event.currentTarget
    const formData = new FormData(form)
    setStatus("sending")
    setMessage("")

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify(Object.fromEntries(formData)),
      })
      const body = await response.json().catch(() => null) as {message?: string} | null
      if (!response.ok) throw new Error(body?.message || "We could not send your message. Please try again.")

      form.reset()
      setStatus("success")
      setMessage("Thank you—your message has been sent.")
    } catch (error) {
      setStatus("error")
      setMessage(error instanceof Error ? error.message : "We could not send your message. Please try again.")
    }
  }

  return <form className={styles.form} onSubmit={submit}>
    <div className={styles.formHeading}>
      <p>{heading || "Send a note"}</p>
    </div>
    <div className={styles.fieldRow}>
      <label><span className={styles.fieldLabel}>Name <b aria-hidden="true">*</b></span><input name="name" autoComplete="name" placeholder="Your name" required maxLength={120} /></label>
      <label><span className={styles.fieldLabel}>Email <b aria-hidden="true">*</b></span><input name="email" type="email" autoComplete="email" placeholder="you@example.com" required maxLength={254} /></label>
    </div>
    <label><span className={styles.fieldLabel}>Subject</span><input name="subject" placeholder="Subject" maxLength={180} /></label>
    <label><span className={styles.fieldLabel}>Message <b aria-hidden="true">*</b></span><textarea name="message" required rows={7} maxLength={5000} /></label>
    <label className={styles.honeypot} aria-hidden="true">Company<input name="company" tabIndex={-1} autoComplete="off" /></label>
    <button type="submit" disabled={unavailable || status === "sending"} aria-describedby={unavailable ? "contact-unavailable" : undefined}>{status === "sending" ? "Sending…" : "Send message"}</button>
    {unavailable ? <p id="contact-unavailable" className={styles.notice}>The contact form is temporarily unavailable. Please check back soon.</p> : <p className={`${styles.status} ${status === "error" ? styles.error : ""}`} aria-live="polite">{message}</p>}
  </form>
}
