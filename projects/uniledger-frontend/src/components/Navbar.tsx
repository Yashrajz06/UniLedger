import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { useWallet } from '@txnlab/use-wallet-react'
import { ellipseAddress } from '../utils/ellipseAddress'

interface NavbarProps {
    onConnectWallet: () => void
}

export default function Navbar({ onConnectWallet }: NavbarProps) {
    const { activeAddress } = useWallet()

    return (
        <nav className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-50">
            <div className="container flex h-16 items-center justify-between">
                <Link to="/" className="flex items-center space-x-2">
                    <span className="text-2xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
                        UniLedger 🎟️
                    </span>
                </Link>

                <div className="hidden md:flex items-center space-x-6">
                    <Link to="/events" className="text-sm font-medium transition-colors hover:text-primary">Events</Link>
                    <Link to="/my-tickets" className="text-sm font-medium transition-colors hover:text-primary">My Tickets</Link>
                    <Link to="/organizer" className="text-sm font-medium transition-colors hover:text-primary">Organizer</Link>
                </div>

                <div className="flex items-center gap-4">
                    <Button variant={activeAddress ? "outline" : "default"} onClick={onConnectWallet}>
                        {activeAddress ? ellipseAddress(activeAddress) : "Connect Wallet"}
                    </Button>
                </div>
            </div>
        </nav>
    )
}
