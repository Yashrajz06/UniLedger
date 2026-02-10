from algopy import ARC4Contract, BoxMap, String, UInt64, arc4, Account, gtxn, itxn, Global, Txn

class Event(arc4.Struct):
    title: arc4.String
    date: arc4.UInt64
    capacity: arc4.UInt64
    fee: arc4.UInt64
    sold: arc4.UInt64

class TicketKey(arc4.Struct):
    event_id: arc4.UInt64
    owner: arc4.Address

class Ledger(ARC4Contract):
    def __init__(self) -> None:
        self.events = BoxMap(UInt64, Event)
        self.events_counter = BoxMap(String, UInt64)
        self.tickets = BoxMap(TicketKey, UInt64)

    @arc4.abimethod(allow_actions=["NoOp"])
    def create_event(
        self, title: String, date: UInt64, capacity: UInt64, fee: UInt64
    ) -> UInt64:
        # Get the current event ID counter, defaulting to 0 if not set
        current_id = self.events_counter.get(String("counter"), default=UInt64(0))
        
        # Create the event
        new_event = Event(
            title=arc4.String(title),
            date=arc4.UInt64(date),
            capacity=arc4.UInt64(capacity),
            fee=arc4.UInt64(fee),
            sold=arc4.UInt64(0)
        )
        
        # Store the event
        self.events[current_id] = new_event.copy()
        
        # Increment and store the counter
        self.events_counter[String("counter")] = current_id + 1
        
        return current_id

    @arc4.abimethod(allow_actions=["NoOp"])
    def buy_ticket(self, event_id: UInt64, quantity: UInt64, payment: gtxn.PaymentTransaction) -> None:
        count = self.events_counter.get(String("counter"), default=UInt64(0))
        assert event_id < count, "Event does not exist"
        
        event = self.events[event_id].copy()
        
        # ARC4 to Native conversion
        sold_native = event.sold.native
        capacity_native = event.capacity.native
        fee_native = event.fee.native

        # Check capacity
        total_requested = sold_native + quantity
        assert total_requested <= capacity_native, "Event sold out or insufficient capacity"
        
        # Check payment
        required_amount = fee_native * quantity
        assert payment.amount >= required_amount, "Insufficient payment"
        assert payment.receiver == Global.current_application_address, "Payment receiver must be app address"
        
        # Update event sold count
        updated_event = Event(
            title=event.title,
            date=event.date,
            capacity=event.capacity,
            fee=event.fee,
            sold=arc4.UInt64(total_requested)
        )
        self.events[event_id] = updated_event.copy()
        
        # Record tickets
        key = TicketKey(event_id=arc4.UInt64(event_id), owner=arc4.Address(Txn.sender))
        current_tickets = self.tickets.get(key, default=UInt64(0))
        self.tickets[key] = current_tickets + quantity

    @arc4.abimethod(allow_actions=["NoOp"])
    def withdraw_funds(self) -> None:
        assert Txn.sender == Global.creator_address, "Only creator can withdraw"
        
        itxn.Payment(
            receiver=Global.creator_address,
            amount=0,
            close_remainder_to=Global.creator_address
        ).submit()
