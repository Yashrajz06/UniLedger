import { useEffect, useState } from 'react'
import { useWallet } from '@txnlab/use-wallet-react'
import { AlgorandClient } from '@algorandfoundation/algokit-utils'
import { AlgoAmount } from '@algorandfoundation/algokit-utils/types/amount'
import { LedgerClient } from '../contracts/Ledger'
import { getAlgodConfigFromViteEnvironment } from '../utils/network/getAlgoClientConfigs'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { toast } from 'sonner'

interface Event {
    id: bigint
    title: string
    date: bigint
    capacity: bigint
    fee: bigint
    sold: bigint
}

export default function EventsList() {
    const { activeAddress, transactionSigner } = useWallet()
    const [events, setEvents] = useState<Event[]>([])
    const [loading, setLoading] = useState(true)
    const [selectedEvent, setSelectedEvent] = useState<Event | null>(null)
    const [ticketsToBuy, setTicketsToBuy] = useState<number>(1)
    const [buying, setBuying] = useState(false)
    const [appId] = useState<number>(Number(import.meta.env.VITE_APP_ID) || 0)

    const algodConfig = getAlgodConfigFromViteEnvironment()
    const algorand = AlgorandClient.fromConfig({ algodConfig })

    // Create client instance (read-only mostly, but needed for fetching)
    // We'll recreate it with signer for transactions
    const getClient = () => {
        return new LedgerClient({
            appId: BigInt(appId),
            algorand,
        })
    }

    const fetchEvents = async () => {
        try {
            setLoading(true)
            const client = getClient()

            const counter = await client.state.box.eventsCounter.value("counter") || BigInt(0)

            const fetchedEvents: Event[] = []
            for (let i = 0; i < Number(counter); i++) {
                const event = await client.state.box.events.value(BigInt(i))
                if (event) {
                    fetchedEvents.push({
                        id: BigInt(i),
                        title: event.title,
                        date: event.date,
                        capacity: event.capacity,
                        fee: event.fee,
                        // @ts-ignore: sold field might be missing in type def if generation lagged or struct update issue?
                        sold: (event as any).sold || BigInt(0)
                    })
                }
            }
            setEvents(fetchedEvents)
        } catch (error) {
            console.error("Error fetching events:", error)
            toast.error("Failed to load events")
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        if (appId) {
            fetchEvents()
        }
    }, [appId])

    const handleBuy = async () => {
        if (!selectedEvent || !activeAddress || !transactionSigner) {
            toast.error("Please connect wallet")
            return
        }

        try {
            setBuying(true)
            algorand.setDefaultSigner(transactionSigner)
            const client = new LedgerClient({
                appId: BigInt(appId),
                algorand,
                defaultSender: activeAddress,
                defaultSigner: transactionSigner,
            })

            const quantity = BigInt(ticketsToBuy)
            const fee = selectedEvent.fee
            const paymentAmount = Number(fee) * Number(quantity) // Fee is already in microAlgos

            await client.send.buyTicket({
                args: {
                    eventId: selectedEvent.id,
                    quantity: quantity,
                    payment: await algorand.createTransaction.payment({
                        sender: activeAddress,
                        receiver: client.appAddress,
                        amount: AlgoAmount.MicroAlgos(Number(paymentAmount))
                    })
                }
            })

            toast.success(`Successfully bought ${ticketsToBuy} tickets!`)
            setSelectedEvent(null)
            fetchEvents() // Refresh lists
        } catch (error) {
            console.error("Error buying tickets:", error)
            toast.error("Failed to buy tickets")
        } finally {
            setBuying(false)
        }
    }

    const formatDate = (timestamp: bigint) => {
        return new Date(Number(timestamp) * 1000).toLocaleDateString()
    }

    if (loading) {
        return <div className="text-center p-10">Loading events...</div>
    }

    return (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
                <Card key={event.id} className="flex flex-col">
                    <CardHeader>
                        <CardTitle>{event.title}</CardTitle>
                        <CardDescription>{formatDate(event.date)}</CardDescription>
                    </CardHeader>
                    <CardContent className="flex-1">
                        <div className="space-y-2">
                            <div className="flex justify-between text-sm">
                                <span className="text-muted-foreground">Price:</span>
                                <span className="font-medium">{Number(event.fee) / 1_000_000} Algo</span>
                            </div>
                            <div className="flex justify-between text-sm">
                                <span className="text-muted-foreground">Capacity:</span>
                                <span className="font-medium">{Number(event.sold)} / {Number(event.capacity)}</span>
                            </div>
                        </div>
                    </CardContent>
                    <CardFooter>
                        <Dialog>
                            <DialogTrigger asChild>
                                <Button
                                    className="w-full"
                                    onClick={() => {
                                        setSelectedEvent(event)
                                        setTicketsToBuy(1)
                                    }}
                                    disabled={event.sold >= event.capacity}
                                >
                                    {event.sold >= event.capacity ? 'Sold Out' : 'Buy Ticket'}
                                </Button>
                            </DialogTrigger>
                            <DialogContent>
                                <DialogHeader>
                                    <DialogTitle>Buy Tickets for {selectedEvent?.title}</DialogTitle>
                                    <DialogDescription>
                                        Enter the number of tickets you want to purchase.
                                    </DialogDescription>
                                </DialogHeader>
                                <div className="grid gap-4 py-4">
                                    <div className="grid grid-cols-4 items-center gap-4">
                                        <Label htmlFor="quantity" className="text-right">
                                            Quantity
                                        </Label>
                                        <Input
                                            id="quantity"
                                            type="number"
                                            value={ticketsToBuy}
                                            onChange={(e) => setTicketsToBuy(parseInt(e.target.value) || 1)}
                                            className="col-span-3"
                                            min={1}
                                            max={Number(selectedEvent ? selectedEvent.capacity - selectedEvent.sold : 10)}
                                        />
                                    </div>
                                    <div className="text-right text-sm">
                                        Total: {selectedEvent && (Number(selectedEvent.fee) * ticketsToBuy) / 1_000_000} Algo
                                    </div>
                                </div>
                                <DialogFooter>
                                    <Button onClick={handleBuy} disabled={buying}>
                                        {buying ? 'Processing...' : 'Confirm Purchase'}
                                    </Button>
                                </DialogFooter>
                            </DialogContent>
                        </Dialog>
                    </CardFooter>
                </Card>
            ))}
            {events.length === 0 && (
                <div className="col-span-full text-center text-muted-foreground p-10">
                    No upcoming events.
                </div>
            )}
        </div>
    )
}
