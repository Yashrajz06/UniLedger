import { useEffect, useState } from 'react'
import { useWallet } from '@txnlab/use-wallet-react'
import { AlgorandClient } from '@algorandfoundation/algokit-utils'
import { LedgerClient } from '../contracts/Ledger'
import { getAlgodConfigFromViteEnvironment } from '../utils/network/getAlgoClientConfigs'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { toast } from 'sonner'

interface Ticket {
    eventId: bigint
    title: string
    date: bigint
    quantity: bigint
}

export default function MyTickets() {
    const { activeAddress } = useWallet()
    const [tickets, setTickets] = useState<Ticket[]>([])
    const [loading, setLoading] = useState(false)
    const [appId] = useState<number>(Number(import.meta.env.VITE_APP_ID) || 0)

    const algodConfig = getAlgodConfigFromViteEnvironment()
    const algorand = AlgorandClient.fromConfig({ algodConfig })

    useEffect(() => {
        const fetchTickets = async () => {
            if (!activeAddress || !appId) return

            try {
                setLoading(true)
                const client = new LedgerClient({
                    appId: BigInt(appId),
                    algorand,
                })

                const counter = await client.state.box.eventsCounter.value("counter") || BigInt(0)
                const fetchedTickets: Ticket[] = []

                for (let i = 0; i < Number(counter); i++) {
                    const eventId = BigInt(i)
                    // Construct key for BoxMap
                    // The client expects the struct object
                    const key = {
                        eventId: eventId,
                        owner: activeAddress
                    }

                    const ticketCount = await client.state.box.tickets.value(key)

                    if (ticketCount && ticketCount > BigInt(0)) {
                        const event = await client.state.box.events.value(eventId)
                        if (event) {
                            fetchedTickets.push({
                                eventId: eventId,
                                title: event.title,
                                date: event.date,
                                quantity: ticketCount
                            })
                        }
                    }
                }
                setTickets(fetchedTickets)
            } catch (error) {
                console.error("Error fetching tickets:", error)
                toast.error("Failed to load tickets")
            } finally {
                setLoading(false)
            }
        }

        fetchTickets()
    }, [activeAddress, appId])

    const formatDate = (timestamp: bigint) => {
        return new Date(Number(timestamp) * 1000).toLocaleDateString()
    }

    if (!activeAddress) {
        return <div className="text-center p-10">Please connect your wallet to view tickets.</div>
    }

    if (loading) {
        return <div className="text-center p-10">Loading tickets...</div>
    }

    return (
        <div className="space-y-6">
            <h2 className="text-3xl font-bold tracking-tight">My Tickets</h2>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {tickets.map((ticket) => (
                    <Card key={Number(ticket.eventId)} className="bg-secondary/10 border-secondary/20">
                        <CardHeader>
                            <CardTitle>{ticket.title}</CardTitle>
                            <CardDescription>{formatDate(ticket.date)}</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="flex justify-between items-center">
                                <span className="text-muted-foreground">Quantity Owned:</span>
                                <span className="text-2xl font-bold text-primary">{Number(ticket.quantity)}</span>
                            </div>
                        </CardContent>
                    </Card>
                ))}
                {tickets.length === 0 && (
                    <div className="col-span-full text-center text-muted-foreground p-10">
                        You haven't purchased any tickets yet.
                    </div>
                )}
            </div>
        </div>
    )
}
