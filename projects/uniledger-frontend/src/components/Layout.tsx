import { useState } from 'react'
import Navbar from './Navbar'
import ConnectWallet from './ConnectWallet'
import { Toaster } from '@/components/ui/sonner'

export default function Layout({ children }: { children: React.ReactNode }) {
    const [openWalletModal, setOpenWalletModal] = useState<boolean>(false)

    const toggleWalletModal = () => setOpenWalletModal(!openWalletModal)

    return (
        <div className="min-h-screen bg-background font-sans antialiased text-foreground">
            <Navbar onConnectWallet={toggleWalletModal} />
            <main className="container mx-auto p-4 pt-8">
                {children}
            </main>
            <ConnectWallet openModal={openWalletModal} closeModal={toggleWalletModal} />
            <Toaster />
        </div>
    )
}
