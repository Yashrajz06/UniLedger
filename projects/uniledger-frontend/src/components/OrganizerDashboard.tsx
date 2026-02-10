import { useState } from 'react'
import { useWallet } from '@txnlab/use-wallet-react'
import { AlgorandClient } from '@algorandfoundation/algokit-utils'
import { LedgerClient } from '../contracts/Ledger'
import { getAlgodConfigFromViteEnvironment } from '../utils/network/getAlgoClientConfigs'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { toast } from 'sonner'
import algosdk from 'algosdk'

const formSchema = z.object({
    title: z.string().min(2, { message: "Title must be at least 2 characters." }),
    date: z.string().refine((date) => new Date(date) > new Date(), { message: "Date must be in the future." }),
    capacity: z.coerce.number().min(1, { message: "Capacity must be at least 1." }),
    fee: z.coerce.number().min(0, { message: "Fee cannot be negative." }),
})

export default function OrganizerDashboard() {
    const { activeAddress, transactionSigner } = useWallet()
    const [loading, setLoading] = useState(false)
    const [appId] = useState<number>(Number(import.meta.env.VITE_APP_ID) || 0)

    const form = useForm<z.infer<typeof formSchema>>({
        resolver: zodResolver(formSchema) as any,
        defaultValues: {
            title: "",
            date: "",
            capacity: 100,
            fee: 0,
        },
    })

    const algodConfig = getAlgodConfigFromViteEnvironment()
    const algorand = AlgorandClient.fromConfig({ algodConfig })

    async function onSubmit(values: z.infer<typeof formSchema>) {
        if (!activeAddress || !transactionSigner) {
            toast.error("Please connect wallet")
            return
        }

        try {
            setLoading(true)
            algorand.setDefaultSigner(transactionSigner)
            const client = new LedgerClient({
                appId: BigInt(appId),
                algorand,
                defaultSender: activeAddress,
                defaultSigner: transactionSigner,
            })

            const dateTimestamp = BigInt(Math.floor(new Date(values.date).getTime() / 1000))
            const feeMicroAlgo = BigInt(Math.floor(values.fee * 1_000_000))

            await client.send.createEvent({
                args: {
                    title: values.title,
                    date: dateTimestamp,
                    capacity: BigInt(values.capacity),
                    fee: feeMicroAlgo
                }
            })

            toast.success("Event created successfully!")
            form.reset()
        } catch (error) {
            console.error("Error creating event:", error)
            toast.error("Failed to create event")
        } finally {
            setLoading(false)
        }
    }

    const handleWithdraw = async () => {
        if (!activeAddress || !transactionSigner) {
            toast.error("Please connect wallet")
            return
        }

        try {
            setLoading(true)
            algorand.setDefaultSigner(transactionSigner)
            const client = new LedgerClient({
                appId: BigInt(appId),
                algorand,
                defaultSender: activeAddress,
                defaultSigner: transactionSigner,
            })

            await client.send.withdrawFunds({ args: [] })
            toast.success("Funds withdrawn successfully!")
        } catch (error) {
            console.error("Error withdrawing funds:", error)
            toast.error("Failed to withdraw funds (Only Creator)")
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="max-w-2xl mx-auto space-y-8">
            <Card>
                <CardHeader>
                    <CardTitle>Create New Event</CardTitle>
                    <CardDescription>Launch a new event on UniLedger.</CardDescription>
                </CardHeader>
                <CardContent>
                    <Form {...form}>
                        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                            <FormField
                                control={form.control}
                                name="title"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Event Title</FormLabel>
                                        <FormControl>
                                            <Input placeholder="Tech Symposium 2024" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control as any}
                                name="date"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Date</FormLabel>
                                        <FormControl>
                                            <Input type="datetime-local" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <div className="grid grid-cols-2 gap-4">
                                <FormField
                                    control={form.control as any}
                                    name="capacity"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Capacity</FormLabel>
                                            <FormControl>
                                                <Input type="number" {...field} />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="fee"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Ticket Price (Algo)</FormLabel>
                                            <FormControl>
                                                <Input type="number" step="0.000001" {...field} />
                                            </FormControl>
                                            <FormDescription>0 for free events</FormDescription>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                            </div>
                            <Button type="submit" disabled={loading} className="w-full">
                                {loading ? "Creating..." : "Create Event"}
                            </Button>
                        </form>
                    </Form>
                </CardContent>
            </Card>

            <Card className="border-destructive/20 bg-destructive/5">
                <CardHeader>
                    <CardTitle className="text-destructive">Admin Zone</CardTitle>
                    <CardDescription>Actions for the contract creator.</CardDescription>
                </CardHeader>
                <CardContent>
                    <Button variant="destructive" onClick={handleWithdraw} disabled={loading} className="w-full">
                        Withdraw All Funds
                    </Button>
                </CardContent>
            </Card>
        </div>
    )
}
