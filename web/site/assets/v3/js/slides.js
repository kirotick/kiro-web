export const SLIDES = [
    {
        theme: 'bill', tab: 'Billing', word: 'BILL',
        lead: 'Bills done', tail: 'in three taps.',
        sub: 'Tap the dishes, tap how they paid, tap print. The queue keeps moving, even on a Saturday night.',
        status: 'Paid by UPI', chip: 'UPI paid',
        receiptTitle: 'Table 4 · Bill 1042',
        lines: [
            { name: 'Chicken Dum Biryani', qty: 2, pricePaise: 32000 },
            { name: 'Paneer Tikka', qty: 1, pricePaise: 26000 },
            { name: 'Sweet Lassi', qty: 3, pricePaise: 9000 },
        ],
    },
    {
        theme: 'kot', tab: 'Kitchen', word: 'KOT',
        lead: 'Kitchen tickets,', tail: 'zero shouting.',
        sub: 'Captains take the order at the table. The kitchen screen lights up and the KOT prints by itself.',
        status: 'KOT 14 sent', chip: 'KOT printed',
        receiptTitle: 'KOT 14 · Table 7',
        lines: [
            { name: 'Masala Dosa', qty: 2, pricePaise: 12000 },
            { name: 'Idli Vada', qty: 2, pricePaise: 9000 },
            { name: 'Filter Coffee', qty: 4, pricePaise: 4000 },
        ],
    },
    {
        theme: 'upi', tab: 'Payments', word: 'UPI',
        lead: 'Every rupee', tail: 'in the right column.',
        sub: 'UPI, cash, card and udhar on one bill. Split it any way the table wants. Day close adds itself up.',
        status: 'Split: UPI + cash', chip: 'Split paid',
        receiptTitle: 'Takeaway · Bill 1043',
        lines: [
            { name: 'Veg Thali', qty: 3, pricePaise: 18000 },
            { name: 'Butter Naan', qty: 6, pricePaise: 5000 },
            { name: 'Gulab Jamun', qty: 3, pricePaise: 6000 },
        ],
    },
    {
        theme: 'gst', tab: 'GST', word: 'GST',
        lead: 'GST,', tail: 'sorted before your CA calls.',
        sub: 'CGST and SGST worked out on every bill, in paise, never rounded twice. Reports ready to hand over.',
        status: 'GST 5% included', chip: 'GST added',
        receiptTitle: 'Dine-in · Bill 1044',
        lines: [
            { name: 'Mutton Haleem', qty: 2, pricePaise: 28000 },
            { name: 'Irani Chai', qty: 4, pricePaise: 3000 },
            { name: 'Osmania Biscuits', qty: 2, pricePaise: 6000 },
        ],
    },
];
