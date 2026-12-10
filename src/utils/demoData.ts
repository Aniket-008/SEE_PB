import { format, setDate, subMonths } from 'date-fns';
import { Budget, Transaction } from '../types/finance';
import { categorizeTransaction } from './categorizer';
import { generateId } from './formatters';

function buildDateInMonth(monthsAgo: number, day: number): string {
  const targetMonth = subMonths(new Date(), monthsAgo);
  const today = new Date();
  const maxDay =
    monthsAgo === 0
      ? Math.max(1, today.getDate())
      : new Date(targetMonth.getFullYear(), targetMonth.getMonth() + 1, 0).getDate();
  const safeDay = Math.min(day, maxDay);
  return format(setDate(targetMonth, safeDay), 'yyyy-MM-dd');
}

export function createDemoTransactions(): Transaction[] {
  const nowIso = new Date().toISOString();

  const rawEntries: Array<{
    title: string;
    amount: number;
    monthsAgo: number;
    day: number;
    type: 'income' | 'expense';
    paymentMethod: Transaction['paymentMethod'];
    description: string;
  }> = [
    // Current month (monthsAgo = 0)
    {
      title: 'TechNova Internship Stipend',
      amount: 22000,
      monthsAgo: 0,
      day: 1,
      type: 'income',
      paymentMethod: 'Net Banking',
      description: 'Monthly internship stipend credited via NEFT',
    },
    {
      title: 'Freelance UI Bug Fix',
      amount: 4500,
      monthsAgo: 0,
      day: 4,
      type: 'income',
      paymentMethod: 'UPI',
      description: 'Client freelance payment via Google Pay',
    },
    {
      title: 'Zomato',
      amount: 485,
      monthsAgo: 0,
      day: 2,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Dinner biryani order via PhonePe UPI',
    },
    {
      title: 'Swiggy',
      amount: 340,
      monthsAgo: 0,
      day: 5,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Lunch bowl & cold coffee',
    },
    {
      title: 'Third Wave Coffee',
      amount: 390,
      monthsAgo: 0,
      day: 8,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Cafe coffee and croissant with classmates',
    },
    {
      title: 'Uber',
      amount: 420,
      monthsAgo: 0,
      day: 3,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Cab ride to railway station',
    },
    {
      title: 'Delhi Metro DMRC',
      amount: 600,
      monthsAgo: 0,
      day: 4,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Metro smart card top-up',
    },
    {
      title: 'Rapido',
      amount: 165,
      monthsAgo: 0,
      day: 7,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Quick bike taxi to college',
    },
    {
      title: 'Indian Oil Petrol',
      amount: 550,
      monthsAgo: 0,
      day: 9,
      type: 'expense',
      paymentMethod: 'Debit Card',
      description: 'Two-wheeler fuel refill',
    },
    {
      title: 'Amazon',
      amount: 1699,
      monthsAgo: 0,
      day: 3,
      type: 'expense',
      paymentMethod: 'Debit Card',
      description: 'Laptop stand and USB-C hub',
    },
    {
      title: 'Myntra',
      amount: 849,
      monthsAgo: 0,
      day: 6,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Cotton hoodie winter sale',
    },
    {
      title: 'Zepto',
      amount: 760,
      monthsAgo: 0,
      day: 2,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Milk, eggs, bread, and pantry groceries',
    },
    {
      title: 'Blinkit',
      amount: 620,
      monthsAgo: 0,
      day: 7,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Fruits, oats, and snacks grocery delivery',
    },
    {
      title: 'Netflix',
      amount: 199,
      monthsAgo: 0,
      day: 1,
      type: 'expense',
      paymentMethod: 'Debit Card',
      description: 'Monthly mobile & streaming subscription',
    },
    {
      title: 'Spotify',
      amount: 59,
      monthsAgo: 0,
      day: 2,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Student plan renewal',
    },
    {
      title: 'BookMyShow PVR',
      amount: 420,
      monthsAgo: 0,
      day: 6,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Weekend movie tickets',
    },
    {
      title: 'Airtel Broadband & Recharge',
      amount: 999,
      monthsAgo: 0,
      day: 4,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'WiFi fiber bill payment via Paytm',
    },
    {
      title: 'BESCOM Electricity',
      amount: 1120,
      monthsAgo: 0,
      day: 5,
      type: 'expense',
      paymentMethod: 'Net Banking',
      description: 'PG room electricity bill',
    },
    {
      title: 'Udemy TypeScript Course',
      amount: 549,
      monthsAgo: 0,
      day: 5,
      type: 'expense',
      paymentMethod: 'Debit Card',
      description: 'Online course and study material',
    },
    {
      title: 'Apollo Pharmacy',
      amount: 380,
      monthsAgo: 0,
      day: 8,
      type: 'expense',
      paymentMethod: 'Cash',
      description: 'Vitamin supplements and medical supplies',
    },

    // 1 month ago (monthsAgo = 1)
    {
      title: 'TechNova Internship Stipend',
      amount: 22000,
      monthsAgo: 1,
      day: 1,
      type: 'income',
      paymentMethod: 'Net Banking',
      description: 'Monthly internship stipend',
    },
    {
      title: 'Zomato',
      amount: 980,
      monthsAgo: 1,
      day: 12,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Weekend food orders',
    },
    {
      title: 'Flipkart',
      amount: 2150,
      monthsAgo: 1,
      day: 15,
      type: 'expense',
      paymentMethod: 'Credit Card',
      description: 'Wireless earbuds',
    },
    {
      title: 'Ola',
      amount: 950,
      monthsAgo: 1,
      day: 18,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'City cab rides',
    },
    {
      title: 'BigBasket',
      amount: 1650,
      monthsAgo: 1,
      day: 20,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Monthly groceries',
    },
    {
      title: 'IRCTC Train Ticket',
      amount: 1450,
      monthsAgo: 1,
      day: 24,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Home visit train booking',
    },
    {
      title: 'Jio Mobile Recharge',
      amount: 719,
      monthsAgo: 1,
      day: 8,
      type: 'expense',
      paymentMethod: 'UPI',
      description: '84-day prepaid recharge',
    },

    // 2 months ago (monthsAgo = 2)
    {
      title: 'TechNova Internship Stipend',
      amount: 20000,
      monthsAgo: 2,
      day: 1,
      type: 'income',
      paymentMethod: 'Net Banking',
      description: 'Monthly stipend credit',
    },
    {
      title: 'Swiggy',
      amount: 1420,
      monthsAgo: 2,
      day: 11,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Food orders during exam week',
    },
    {
      title: 'College Semester Books',
      amount: 1850,
      monthsAgo: 2,
      day: 6,
      type: 'expense',
      paymentMethod: 'Debit Card',
      description: 'Reference books and stationery',
    },
    {
      title: 'Amazon',
      amount: 2999,
      monthsAgo: 2,
      day: 19,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Running shoes',
    },
    {
      title: 'BESCOM Electricity',
      amount: 1080,
      monthsAgo: 2,
      day: 9,
      type: 'expense',
      paymentMethod: 'Net Banking',
      description: 'Monthly electricity bill',
    },

    // 3 months ago (monthsAgo = 3)
    {
      title: 'TechNova Internship Stipend',
      amount: 20000,
      monthsAgo: 3,
      day: 2,
      type: 'income',
      paymentMethod: 'Net Banking',
      description: 'Monthly stipend credit',
    },
    {
      title: 'RedBus & Zostel Trip',
      amount: 3400,
      monthsAgo: 3,
      day: 16,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Weekend hostel & bus travel',
    },
    {
      title: 'Zomato',
      amount: 1680,
      monthsAgo: 3,
      day: 22,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Dining & snacks',
    },
    {
      title: 'Zepto',
      amount: 1490,
      monthsAgo: 3,
      day: 10,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Monthly groceries',
    },

    // 4 months ago (monthsAgo = 4)
    {
      title: 'Family Monthly Allowance',
      amount: 15000,
      monthsAgo: 4,
      day: 3,
      type: 'income',
      paymentMethod: 'Net Banking',
      description: 'Monthly allowance from parents',
    },
    {
      title: 'College Tuition Fee',
      amount: 4500,
      monthsAgo: 4,
      day: 10,
      type: 'expense',
      paymentMethod: 'Net Banking',
      description: 'Lab & library semester fee',
    },
    {
      title: 'Uber & Metro',
      amount: 1250,
      monthsAgo: 4,
      day: 18,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Daily commute expenses',
    },
    {
      title: 'Swiggy',
      amount: 1350,
      monthsAgo: 4,
      day: 25,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Food delivery',
    },

    // 5 months ago (monthsAgo = 5)
    {
      title: 'Family Monthly Allowance',
      amount: 15000,
      monthsAgo: 5,
      day: 2,
      type: 'income',
      paymentMethod: 'Net Banking',
      description: 'Monthly allowance',
    },
    {
      title: 'Flipkart',
      amount: 3200,
      monthsAgo: 5,
      day: 14,
      type: 'expense',
      paymentMethod: 'Debit Card',
      description: 'Backpack and desk lamp',
    },
    {
      title: 'DMart Groceries',
      amount: 2100,
      monthsAgo: 5,
      day: 19,
      type: 'expense',
      paymentMethod: 'Debit Card',
      description: 'Monthly supermarket groceries',
    },
    {
      title: 'Netflix & Spotify',
      amount: 258,
      monthsAgo: 5,
      day: 5,
      type: 'expense',
      paymentMethod: 'UPI',
      description: 'Subscriptions',
    },
  ];

  return rawEntries.map((entry) => {
    const date = buildDateInMonth(entry.monthsAgo, entry.day);
    const { category } = categorizeTransaction(entry.title, entry.description, entry.type);
    return {
      id: generateId('demo'),
      title: entry.title,
      amount: entry.amount,
      date,
      type: entry.type,
      category,
      paymentMethod: entry.paymentMethod,
      description: entry.description,
      source: 'demo',
      categorizationMethod: 'automatic',
      createdAt: nowIso,
    };
  });
}

export function createDemoBudgets(monthKey: string): Budget[] {
  const items: Array<{ category: Budget['category']; limit: number }> = [
    { category: 'Overall', limit: 18000 },
    { category: 'Food & Dining', limit: 4000 },
    { category: 'Transportation', limit: 2000 },
    { category: 'Shopping', limit: 3000 },
    { category: 'Entertainment', limit: 1000 },
    { category: 'Groceries', limit: 2500 },
    { category: 'Bills & Utilities', limit: 3000 },
  ];

  return items.map((item) => ({
    id: generateId('bdg'),
    category: item.category,
    monthlyLimit: item.limit,
    month: monthKey,
  }));
}
