import {useEffect, useState} from "react"
import {Button, Card, Container, Stack, Text} from "@sanity/ui"
import {useClient} from "sanity"

type Transaction = {
  _id: string
  sessionId: string
  orderNumber: string
  mode: "test" | "live"
  purchasedAt: string
  email?: string
  customerName?: string
  amountTotal?: number
  currency?: string
  deliveryStatus?: string
  items?: { _key: string; title: string; quantity: number; amountTotal: number }[]
}

export default function Transactions() {
  const client = useClient({apiVersion: "2026-07-24"})
  const [transactions, setTransactions] = useState<Transaction[] | null>(null)
  const [error, setError] = useState(false)
  const [sending, setSending] = useState<string | null>(null)
  const [message, setMessage] = useState<{id: string; text: string} | null>(null)

  async function resend(order: Transaction) {
    const token = client.config().token
    if (!token) {setMessage({id: order._id, text: "Your Studio session is unavailable. Reload and sign in again."}); return}
    setSending(order._id)
    setMessage(null)
    try {
      const response = await fetch("/api/transactions/resend", {method: "POST", headers: {"Content-Type": "application/json", Authorization: `Bearer ${token}`}, body: JSON.stringify({sessionId: order.sessionId})})
      const result = await response.json() as {error?: string; email?: string}
      if (!response.ok) throw new Error(result.error || "Could not resend downloads.")
      setMessage({id: order._id, text: `Fresh download links were sent to ${result.email || "the customer's checkout email"}.`})
    } catch (cause) {
      setMessage({id: order._id, text: cause instanceof Error ? cause.message : "Could not resend downloads."})
    } finally {setSending(null)}
  }

  useEffect(() => {
    let active = true
    client.withConfig({perspective: "raw", useCdn: false}).fetch<Transaction[]>(
      '*[_type == "musicTransaction" && _id in path("transactions.**")] | order(purchasedAt desc)[0...100]'
    ).then((items) => {if (active) setTransactions(items)}).catch(() => {if (active) setError(true)})
    return () => {active = false}
  }, [client])

  return <Container width={2} padding={5}><Stack space={4}>
    <Text size={3} weight="bold">Transactions</Text>
    <Text size={1}>The most recent 100 paid orders. Test orders are labeled. These records are read-only.</Text>
    {error && <Text>Could not load transactions. Check your Sanity access and try again.</Text>}
    {!error && !transactions && <Text>Loading transactions…</Text>}
    {transactions?.length === 0 && <Text>No transactions yet.</Text>}
    {transactions?.map((order) => <Card key={order._id} padding={4} radius={2} shadow={1}><Stack space={3}>
      <Text weight="semibold">Order #{order.orderNumber} {order.mode === "test" ? "(test)" : ""}</Text>
      <Text size={1}>{new Date(order.purchasedAt).toLocaleString()} · {order.amountTotal != null && order.currency ? new Intl.NumberFormat("en-US", {style: "currency", currency: order.currency.toUpperCase()}).format(order.amountTotal / 100) : "Amount unavailable"}</Text>
      <Text size={1}>{[order.customerName, order.email].filter(Boolean).join(" · ") || "Customer details unavailable"}</Text>
      <Text size={1}>Download delivery: {order.deliveryStatus === "delivered" ? "sent" : "pending"}</Text>
      {order.items?.map((item) => <Text key={item._key} size={1}>{item.title}{item.quantity > 1 ? ` × ${item.quantity}` : ""} · {order.currency ? new Intl.NumberFormat("en-US", {style: "currency", currency: order.currency.toUpperCase()}).format(item.amountTotal / 100) : item.amountTotal / 100}</Text>)}
      <Button text={sending === order._id ? "Sending…" : "Resend download links"} disabled={sending !== null} onClick={() => void resend(order)} />
      {message?.id === order._id && <Text size={1}>{message.text}</Text>}
    </Stack></Card>)}
  </Stack></Container>
}
